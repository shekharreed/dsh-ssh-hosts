/** Reachability, host-key and authentication probes for one SSH host. */

import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import net from 'node:net'
import { sshArgs } from './launcher.js'

/**
 * Run one child process with a hard timeout and bounded output.
 * @param {string} command - executable.
 * @param {string[]} args - argv.
 * @param {{ env?: NodeJS.ProcessEnv, timeoutMs: number }} options - spawn options.
 * @returns {Promise<{ code: number | null, signal: string | null, stdout: string, stderr: string, timedOut: boolean, error?: NodeJS.ErrnoException }>} outcome.
 */
export function run(command, args, { env, timeoutMs }) {
  return new Promise(resolve => {
    let child
    try {
      child = spawn(command, args, { env: env ?? process.env, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      resolve({ code: null, signal: null, stdout: '', stderr: '', timedOut: false, error /** @type {NodeJS.ErrnoException} */ })
      return
    }
    let stdout = ''
    let stderr = ''
    let timedOut = false
    const cap = 64 * 1024
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, timeoutMs)
    child.stdout?.on('data', chunk => {
      if (stdout.length < cap) stdout += chunk.toString()
    })
    child.stderr?.on('data', chunk => {
      if (stderr.length < cap) stderr += chunk.toString()
    })
    child.once('error', error => {
      clearTimeout(timer)
      resolve({ code: null, signal: null, stdout, stderr, timedOut, error })
    })
    child.once('close', (code, signal) => {
      clearTimeout(timer)
      resolve({ code, signal, stdout, stderr, timedOut })
    })
  })
}

/**
 * Probe one host: TCP, host key fingerprint, then authentication when possible.
 * @param {object} input - probe input.
 * @param {object} input.record - stored host.
 * @param {{ password?: string, passphrase?: string } | undefined} input.secret - saved credential.
 * @param {{ sshBinary: string, sshKeyscanBinary: string, connectTimeoutMs: number, probeTimeoutMs: number, askpass: { shim: string, dir: string, hostId: string } }} input.config - runtime configuration.
 * @returns {Promise<object>} probe result.
 */
export async function probeHost({ record, secret, config }) {
  const started = Date.now()
  const reachable = await tcpProbe(record.host, record.port, config.connectTimeoutMs)
  if (reachable.ok === false) return reachable
  const latencyMs = Date.now() - started
  const fingerprint = await fingerprintOf(record.host, record.port, config).catch(() => undefined)

  const hasPassword = typeof secret?.password === 'string' && secret.password.length > 0
  const hasPassphrase = typeof secret?.passphrase === 'string' && secret.passphrase.length > 0
  if (record.auth === 'password' && !hasPassword) {
    return { ok: true, latencyMs, fingerprint, authenticated: false, remote: undefined }
  }
  const env = { ...process.env }
  if (hasPassword || hasPassphrase) {
    env.DSH_SSH_TERM_HOST_ID = record.id
    env.DSH_SSH_TERM_DIR = config.askpass.dir
    env.SSH_ASKPASS = config.askpass.shim
    env.SSH_ASKPASS_REQUIRE = 'force'
    delete env.DISPLAY
  }
  const args = sshArgs(record, {
    command: 'id -un; uname -sr',
    nonInteractive: !hasPassword && !hasPassphrase,
    hasPassword,
  })
  const outcome = await run(config.sshBinary, args, { env, timeoutMs: config.probeTimeoutMs })
  if (outcome.error) return classifySpawnError(outcome.error, latencyMs)
  if (outcome.timedOut) return { ok: false, code: 'E_CONNECT_TIMEOUT', message: 'SSH connection timed out', latencyMs }
  if (outcome.code === 0) {
    const [user = '', ...rest] = outcome.stdout.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    return {
      ok: true,
      latencyMs,
      fingerprint,
      authenticated: true,
      remote: { user, system: rest.join(' ') },
    }
  }
  return classifySshFailure(outcome.stderr, latencyMs)
}

/**
 * Open and close one TCP connection.
 * @param {string} host - target host.
 * @param {number} port - target port.
 * @param {number} timeoutMs - connect timeout.
 * @returns {Promise<{ ok: true } | { ok: false, code: string, message: string }>} outcome.
 */
export function tcpProbe(host, port, timeoutMs) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host, port })
    let settled = false
    const finish = result => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(result)
    }
    const timer = setTimeout(() => {
      finish({ ok: false, code: 'E_CONNECT_TIMEOUT', message: `TCP connection to ${host}:${port} timed out` })
    }, timeoutMs)
    socket.once('connect', () => {
      clearTimeout(timer)
      finish({ ok: true })
    })
    socket.once('error', error => {
      clearTimeout(timer)
      finish(classifyNetError(error, host, port))
    })
  })
}

/**
 * Fetch the host key fingerprint with `ssh-keyscan`, without trusting it.
 * @param {string} host - target host.
 * @param {number} port - target port.
 * @param {{ sshKeyscanBinary: string }} config - runtime configuration.
 * @returns {Promise<string | undefined>} `SHA256:...` fingerprint.
 */
export async function fingerprintOf(host, port, config) {
  const outcome = await run(config.sshKeyscanBinary, ['-T', '5', '-p', String(port), host], { timeoutMs: 8000 })
  if (outcome.error || outcome.code !== 0) return undefined
  for (const line of outcome.stdout.split(/\r?\n/)) {
    if (line.length === 0 || line.startsWith('#')) continue
    const parts = line.trim().split(/\s+/)
    const blob = parts[2]
    if (blob === undefined) continue
    const digest = createHash('sha256').update(Buffer.from(blob, 'base64')).digest('base64').replace(/=+$/u, '')
    return `SHA256:${digest}`
  }
  return undefined
}

/**
 * @param {NodeJS.ErrnoException} error - spawn failure.
 * @param {number} latencyMs - elapsed time.
 * @returns {object} probe failure.
 */
function classifySpawnError(error, latencyMs) {
  if (error.code === 'ENOENT') {
    return { ok: false, code: 'E_SSH_MISSING', message: 'the ssh client is not installed on the host', latencyMs }
  }
  return { ok: false, code: 'E_UNKNOWN', message: error.message || 'ssh failed to start', latencyMs }
}

/**
 * @param {NodeJS.ErrnoException} error - socket failure.
 * @param {string} host - target host.
 * @param {number} port - target port.
 * @returns {object} probe failure.
 */
function classifyNetError(error, host, port) {
  switch (error.code) {
    case 'ECONNREFUSED':
      return { ok: false, code: 'E_REFUSED', message: `${host}:${port} refused the connection` }
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return { ok: false, code: 'E_DNS', message: `cannot resolve ${host}` }
    case 'ETIMEDOUT':
      return { ok: false, code: 'E_CONNECT_TIMEOUT', message: `TCP connection to ${host}:${port} timed out` }
    default:
      return { ok: false, code: 'E_UNREACHABLE', message: error.message || 'the host is unreachable' }
  }
}

/**
 * @param {string} stderr - ssh diagnostics.
 * @param {number} latencyMs - elapsed time.
 * @returns {object} probe failure.
 */
function classifySshFailure(stderr, latencyMs) {
  const detail = stderr.split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(-3).join(' · ')
  if (/Host key verification failed/i.test(stderr)) {
    return { ok: false, code: 'E_HOSTKEY', message: detail || 'host key verification failed', latencyMs }
  }
  if (/Permission denied|Authentication failed|Too many authentication failures/i.test(stderr)) {
    return { ok: false, code: 'E_AUTH_FAILED', message: detail || 'authentication failed', latencyMs }
  }
  if (/Connection timed out|Operation timed out/i.test(stderr)) {
    return { ok: false, code: 'E_CONNECT_TIMEOUT', message: detail || 'connection timed out', latencyMs }
  }
  if (/Connection refused/i.test(stderr)) {
    return { ok: false, code: 'E_REFUSED', message: detail || 'connection refused', latencyMs }
  }
  return { ok: false, code: 'E_UNKNOWN', message: detail || 'ssh exited without a result', latencyMs }
}
