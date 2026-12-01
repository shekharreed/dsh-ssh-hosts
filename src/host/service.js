/** Host-side orchestration: records, credentials, launchers, menu and probes. */

import { chmod, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { LauncherFactory } from './launcher.js'
import { MenuRegistry } from './menu.js'
import { toHostView, validateHostInput } from './model.js'
import { probeHost } from './probe.js'
import { readSshConfig } from './sshconfig.js'
import { HostStore } from './store.js'
import { SshTerminalError, text } from './util.js'

const DEFAULTS = {
  sshBinary: 'ssh',
  sshKeyscanBinary: 'ssh-keyscan',
  sshConfigPath: '~/.ssh/config',
  connectTimeoutMs: 8000,
  probeTimeoutMs: 20000,
  menuEntries: true,
}

/** One plugin instance: owns the store, launchers and the terminal menu contribution. */
export class SshTerminalService {
  /**
   * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
   * @param {Record<string, unknown>} config - validated plugin config.
   */
  constructor(ctx, config = {}) {
    this.ctx = ctx
    this.config = normalizeConfig(config)
    this.dir = this.config.dataDir
    this.store = new HostStore(this.dir, { warn: message => this.warn(message) })
    this.launcher = new LauncherFactory({
      dir: this.dir,
      sshBinary: this.config.sshBinary,
      nodePath: process.execPath,
    })
    this.menu = new MenuRegistry({ warn: message => this.warn(message) })
    /** @type {object[]} */
    this.records = []
    /** @type {Record<string, { password?: string, passphrase?: string }>} */
    this.secrets = {}
    this.ready = this.start()
    this.ready.catch(() => {})
    this.tail = Promise.resolve()
  }

  /** @returns {Promise<void>} loads the store and publishes initial launchers. */
  async start() {
    await this.store.ensure()
    this.records = await this.store.readHosts()
    this.secrets = await this.store.readSecrets()
    await this.launcher.writeAskpassHelper()
    await this.syncLaunchers()
    this.syncMenu()
  }

  /** @param {object} controller - live terminal controller service. */
  attachController(controller) {
    this.menu.attach(controller)
  }

  /** Remove this plugin's contributions from the terminal menu. */
  dispose() {
    this.menu.clear()
  }

  /** @returns {Promise<object[]>} browser-safe host list. */
  async list() {
    await this.ready
    return this.records
      .map(record => toHostView(record, this.secrets[record.id]))
      .sort((left, right) => left.name.localeCompare(right.name))
  }

  /**
   * Create or update one host, optionally replacing or clearing its credentials.
   * @param {unknown} input - submitted host.
   * @param {object} secretInput - new or cleared credential fields.
   * @returns {Promise<object>} browser-safe saved host.
   */
  async save(input, secretInput = {}) {
    return this.#serial(async () => {
      await this.ready
      const raw = typeof input === 'object' && input !== null ? /** @type {Record<string, unknown>} */ (input) : {}
      const requestedId = text(raw.id)
      const existing = requestedId.length > 0 ? this.records.find(record => record.id === requestedId) : undefined
      if (requestedId.length > 0 && existing === undefined) {
        throw new SshTerminalError('E_NOT_FOUND', 'the host does not exist', 404)
      }
      const record = validateHostInput(raw, { records: this.records, existing })
      const secret = { ...this.secrets[record.id] }
      const applied = applySecret(secret, secretInput)
      if (applied.password === undefined) delete secret.password
      if (applied.passphrase === undefined) delete secret.passphrase

      const nextRecords = existing === undefined
        ? [...this.records, record]
        : this.records.map(candidate => candidate.id === record.id ? record : candidate)
      const nextSecrets = { ...this.secrets }
      if (Object.keys(secret).length > 0) nextSecrets[record.id] = secret
      else delete nextSecrets[record.id]

      await this.store.writeHosts(nextRecords)
      await this.store.writeSecrets(nextSecrets)
      this.records = nextRecords
      this.secrets = nextSecrets
      await this.syncLaunchers()
      this.syncMenu()
      return toHostView(record, secret)
    })
  }

  /**
   * Delete one host and its generated artifacts.
   * @param {string} id - host id.
   * @returns {Promise<{ id: string }>} deleted identity.
   */
  async remove(id) {
    return this.#serial(async () => {
      await this.ready
      const record = this.records.find(candidate => candidate.id === id)
      if (record === undefined) throw new SshTerminalError('E_NOT_FOUND', 'the host does not exist', 404)
      const nextRecords = this.records.filter(candidate => candidate.id !== id)
      const nextSecrets = { ...this.secrets }
      delete nextSecrets[id]
      await this.launcher.remove(record)
      await this.store.writeHosts(nextRecords)
      await this.store.writeSecrets(nextSecrets)
      this.records = nextRecords
      this.secrets = nextSecrets
      await this.syncLaunchers()
      this.syncMenu()
      return { id }
    })
  }

  /**
   * Probe one saved host or an unsaved form draft.
   * @param {object} input - probe request.
   * @param {object} [secretInput] - draft credential overrides.
   * @returns {Promise<object>} probe result.
   */
  async test(input, secretInput = {}) {
    await this.ready
    const id = text(input?.id)
    const stored = id.length > 0 ? this.records.find(record => record.id === id) : undefined
    const draft = typeof input?.host === 'object' ? input.host : undefined
    let record
    if (draft !== undefined) {
      record = validateHostInput(draft, { records: this.records, existing: stored })
    } else if (stored !== undefined) {
      record = stored
    } else {
      record = validateHostInput(input, { records: [] })
    }
    const savedSecret = stored === undefined ? {} : this.secrets[stored.id] ?? {}
    const secret = { ...savedSecret }
    const applied = applySecret(secret, secretInput)
    if (applied.password === undefined) delete secret.password
    if (applied.passphrase === undefined) delete secret.passphrase
    const result = await this.#probe(record, secret)
    if (stored !== undefined) {
      const next = { ...stored, lastTest: summarize(result) }
      this.records = this.records.map(candidate => candidate.id === stored.id ? next : candidate)
      await this.store.writeHosts(this.records)
    }
    return result
  }

  /**
   * Ensure the launcher exists and return the shell path for a terminal tab.
   * @param {string} id - host id.
   * @returns {Promise<{ shellPath: string, label: string, title: string, host: object }>} launch descriptor.
   */
  async launch(id) {
    return this.#serial(async () => {
      await this.ready
      const record = this.records.find(candidate => candidate.id === id)
      if (record === undefined) throw new SshTerminalError('E_NOT_FOUND', 'the host does not exist', 404)
      const secret = this.secrets[id] ?? {}
      const artifact = await this.launcher.ensure(record, {
        hasPassword: typeof secret.password === 'string' && secret.password.length > 0,
        hasPassphrase: typeof secret.passphrase === 'string' && secret.passphrase.length > 0,
      })
      const next = { ...record, lastUsedAt: Date.now() }
      this.records = this.records.map(candidate => candidate.id === id ? next : candidate)
      await this.store.writeHosts(this.records)
      this.syncMenu()
      return { shellPath: artifact.path, label: artifact.label, title: artifact.label, host: toHostView(next, secret) }
    })
  }

  /** @returns {Promise<object[]>} importable hosts from `~/.ssh/config`. */
  async sshConfig() {
    await this.ready
    return readSshConfig({
      sshConfigPath: this.config.sshConfigPath,
      sshBinary: this.config.sshBinary,
      timeoutMs: 5000,
    })
  }

  /**
   * Import selected `~/.ssh/config` aliases as new hosts.
   * @param {string[]} aliases - selected aliases.
   * @returns {Promise<{ imported: number, skipped: number }>} import outcome.
   */
  async import(aliases) {
    return this.#serial(async () => {
      await this.ready
      const selected = new Set((Array.isArray(aliases) ? aliases : []).map(value => String(value)))
      if (selected.size === 0) return { imported: 0, skipped: 0 }
      const available = await readSshConfig({
        sshConfigPath: this.config.sshConfigPath,
        sshBinary: this.config.sshBinary,
        timeoutMs: 5000,
      })
      let imported = 0
      let skipped = 0
      let nextRecords = [...this.records]
      for (const candidate of available) {
        if (!selected.has(candidate.alias)) continue
        if (nextRecords.some(record => record.name.toLowerCase() === candidate.alias.toLowerCase())) {
          skipped += 1
          continue
        }
        let record
        try {
          record = validateHostInput({
            name: candidate.alias,
            host: candidate.host,
            port: candidate.port,
            user: candidate.user || 'root',
            auth: candidate.identityFile ? 'key' : 'agent',
            keyPath: candidate.identityFile,
            proxyJump: candidate.proxyJump,
            menuEntry: true,
            keepAlive: true,
          }, { records: nextRecords })
        } catch {
          skipped += 1
          continue
        }
        nextRecords = [...nextRecords, record]
        imported += 1
      }
      if (imported > 0) {
        await this.store.writeHosts(nextRecords)
        this.records = nextRecords
        await this.syncLaunchers()
        this.syncMenu()
      }
      return { imported, skipped }
    })
  }

  /** @returns {Promise<object>} diagnostics for the page banner and tests. */
  async health() {
    await this.ready
    const ssh = await this.#binaryAvailable(this.config.sshBinary)
    return {
      ok: true,
      dataDir: this.dir,
      sshBinary: this.config.sshBinary,
      sshAvailable: ssh,
      hosts: this.records.length,
      menu: this.menu.state(),
    }
  }

  /**
   * @param {object} record - stored host.
   * @param {object} secret - credential for this probe.
   * @returns {Promise<object>} probe result.
   */
  async #probe(record, secret) {
    return probeHost({
      record,
      secret,
      config: {
        sshBinary: this.config.sshBinary,
        sshKeyscanBinary: this.config.sshKeyscanBinary,
        connectTimeoutMs: this.config.connectTimeoutMs,
        probeTimeoutMs: this.config.probeTimeoutMs,
        askpass: { shim: this.launcher.askpassPath, dir: this.dir, hostId: record.id },
      },
    })
  }

  /** Regenerate launchers for every record and drop stale files. */
  async syncLaunchers() {
    for (const record of this.records) {
      const secret = this.secrets[record.id] ?? {}
      try {
        await this.launcher.ensure(record, {
          hasPassword: typeof secret.password === 'string' && secret.password.length > 0,
          hasPassphrase: typeof secret.passphrase === 'string' && secret.passphrase.length > 0,
        })
      } catch (error) {
        this.warn(`cannot write the launcher for ${record.name}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    await this.launcher.cleanupOrphans(this.records)
  }

  /** Publish the current launcher set to the terminal menu. */
  syncMenu() {
    if (!this.config.menuEntries) {
      this.menu.setAll([])
    } else {
      this.menu.setAll(this.records.filter(record => record.menuEntry !== false).map(record => this.launcher.pathFor(record)))
    }
    void this.#writeState()
  }

  /** Write a small diagnostic snapshot next to the store; it never contains credentials. */
  async #writeState() {
    const file = path.join(this.dir, 'state.json')
    const controller = this.menu.state()
    const body = {
      updatedAt: Date.now(),
      hosts: this.records.map(record => ({ id: record.id, name: record.name, menuEntry: record.menuEntry !== false })),
      menu: controller,
      candidates: Array.isArray(this.menu.controller?.config?.shellCandidates)
        ? [...this.menu.controller.config.shellCandidates]
        : [],
    }
    try {
      await writeFile(file, JSON.stringify(body, null, 2) + '\n', { mode: 0o600 })
      await chmod(file, 0o600)
    } catch {
      // Diagnostics must never break the feature.
    }
  }

  /**
   * @param {string} binary - executable name or path.
   * @returns {Promise<boolean>} whether it resolves on PATH.
   */
  async #binaryAvailable(binary) {
    const { access, constants } = await import('node:fs/promises')
    if (binary.includes('/')) {
      return access(binary, constants.X_OK).then(() => true, () => false)
    }
    for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
      if (dir.length === 0) continue
      if (await access(path.join(dir, binary), constants.X_OK).then(() => true, () => false)) return true
    }
    return false
  }

  /**
   * Serialize store mutations so two saves cannot interleave.
   * @param {() => Promise<any>} operation - mutation.
   * @returns {Promise<any>} its result.
   */
  #serial(operation) {
    const run = this.tail.then(operation, operation)
    this.tail = run.then(() => {}, () => {})
    return run
  }

  /** @param {string} message - diagnostic. */
  warn(message) {
    try {
      this.ctx?.logger?.warn?.(`dsh-ssh-terminal: ${message}`)
    } catch {
      // A logger failure must not change the outcome.
    }
  }
}

/**
 * Merge submitted credential fields onto a secret record.
 * @param {{ password?: string, passphrase?: string }} secret - mutable secret.
 * @param {object} input - submitted fields.
 * @returns {{ password: string | undefined, passphrase: string | undefined }} applied values, or undefined to remove.
 */
function applySecret(secret, input) {
  const source = typeof input === 'object' && input !== null ? input : {}
  const password = typeof source.password === 'string' ? source.password : undefined
  const passphrase = typeof source.passphrase === 'string' ? source.passphrase : undefined
  if (password !== undefined && password.length > 0) secret.password = password
  else if (source.clearPassword === true) delete secret.password
  if (passphrase !== undefined && passphrase.length > 0) secret.passphrase = passphrase
  else if (source.clearPassphrase === true) delete secret.passphrase
  return { password: secret.password, passphrase: secret.passphrase }
}

/**
 * @param {object} result - probe result.
 * @returns {object} compact record saved on the host.
 */
function summarize(result) {
  return result.ok
    ? {
        at: Date.now(),
        ok: true,
        latencyMs: result.latencyMs,
        ...result.fingerprint === undefined ? {} : { fingerprint: result.fingerprint },
        ...result.remote === undefined ? {} : { remote: result.remote },
        authenticated: result.authenticated === true,
      }
    : { at: Date.now(), ok: false, code: result.code, message: result.message }
}

/**
 * @param {Record<string, unknown>} config - raw plugin config.
 * @returns {Record<string, any>} normalized runtime configuration.
 */
function normalizeConfig(config) {
  const source = typeof config === 'object' && config !== null ? config : {}
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return {
    sshBinary: text(source.sshBinary) || DEFAULTS.sshBinary,
    sshKeyscanBinary: text(source.sshKeyscanBinary) || DEFAULTS.sshKeyscanBinary,
    sshConfigPath: text(source.sshConfigPath) || DEFAULTS.sshConfigPath,
    connectTimeoutMs: positive(source.connectTimeoutMs, DEFAULTS.connectTimeoutMs),
    probeTimeoutMs: positive(source.probeTimeoutMs, DEFAULTS.probeTimeoutMs),
    menuEntries: source.menuEntries !== false,
    dataDir: text(source.dataDir) || path.join(home, 'ssh-terminal'),
  }
}

/**
 * @param {unknown} value - candidate number.
 * @param {number} fallback - default.
 * @returns {number} a positive integer.
 */
function positive(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : fallback
}
