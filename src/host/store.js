/** Durable host metadata and credentials under `$DSH_HOME/ssh-terminal`. */

import { mkdir, readFile, rename, writeFile, chmod } from 'node:fs/promises'
import path from 'node:path'
import { randomBytes } from 'node:crypto'

const HOSTS_VERSION = 1
const SECRETS_VERSION = 1

/** File-backed store for host records and their credentials. */
export class HostStore {
  /**
   * @param {string} dir - plugin data directory.
   * @param {{ warn?: (message: string) => void }} [options] - diagnostic sink.
   */
  constructor(dir, options = {}) {
    this.dir = dir
    this.warn = options.warn ?? (() => {})
    this.hostsFile = path.join(dir, 'hosts.json')
    this.secretsFile = path.join(dir, 'secrets.json')
    this.binDir = path.join(dir, 'bin')
  }

  /** Create the data directories with owner-only permissions. */
  async ensure() {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    await mkdir(this.binDir, { recursive: true, mode: 0o700 })
  }

  /** @returns {Promise<object[]>} stored host records, oldest first. */
  async readHosts() {
    const document = await this.#read(this.hostsFile, 'hosts')
    if (document === undefined) return []
    if (!Array.isArray(document.hosts)) {
      this.warn(`ignoring malformed ${this.hostsFile}`)
      return []
    }
    return document.hosts.filter(record => typeof record === 'object' && record !== null && typeof record.id === 'string')
  }

  /** @returns {Promise<Record<string, object>>} host id to credential record. */
  async readSecrets() {
    const document = await this.#read(this.secretsFile, 'secrets')
    if (document === undefined || typeof document.secrets !== 'object' || document.secrets === null) return {}
    const out = {}
    for (const [id, secret] of Object.entries(document.secrets)) {
      if (typeof secret !== 'object' || secret === null) continue
      const record = {}
      if (typeof secret.password === 'string' && secret.password.length > 0) record.password = secret.password
      if (typeof secret.passphrase === 'string' && secret.passphrase.length > 0) record.passphrase = secret.passphrase
      if (Object.keys(record).length > 0) out[id] = record
    }
    return out
  }

  /** @param {object[]} hosts - complete host list to persist. */
  async writeHosts(hosts) {
    await this.#write(this.hostsFile, { version: HOSTS_VERSION, hosts }, 0o600)
  }

  /** @param {Record<string, object>} secrets - complete credential map to persist. */
  async writeSecrets(secrets) {
    await this.#write(this.secretsFile, { version: SECRETS_VERSION, secrets }, 0o600)
  }

  /**
   * Read one JSON document; back up and ignore a corrupt file instead of wedging the plugin.
   * @param {string} file - absolute path.
   * @param {string} label - document kind for diagnostics.
   * @returns {Promise<any | undefined>} parsed document, or undefined when absent.
   */
  async #read(file, label) {
    let text
    try {
      text = await readFile(file, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') return undefined
      throw error
    }
    try {
      const parsed = JSON.parse(text)
      if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object')
      return parsed
    } catch {
      const backup = `${file}.corrupt-${Date.now()}`
      await rename(file, backup).catch(() => {})
      this.warn(`${label} document was corrupt; moved to ${backup}`)
      return undefined
    }
  }

  /**
   * Atomically replace one JSON document with owner-only permissions.
   * @param {string} file - absolute path.
   * @param {unknown} value - JSON-serializable content.
   * @param {number} mode - file mode.
   */
  async #write(file, value, mode) {
    const temporary = `${file}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`
    await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', { mode })
    await chmod(temporary, mode)
    await rename(temporary, file)
  }
}
