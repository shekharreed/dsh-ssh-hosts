/** Host record validation and the browser-safe projection. */

import { SshTerminalError, bool, newHostId, splitArgs, text } from './util.js'

const AUTH_KINDS = new Set(['password', 'key', 'agent'])
const HOST_PATTERN = /^[A-Za-z0-9.:_[\]-]+$/
const USER_PATTERN = /^[A-Za-z0-9._-]+$/
const JUMP_PATTERN = /^[A-Za-z0-9._@:[\]-]+$/

/**
 * Normalize one submitted host into a stored record, rejecting illegal values.
 * @param {unknown} input - submitted object.
 * @param {{ records: object[], existing?: object }} context - current records and the record being edited.
 * @returns {object} normalized record.
 */
export function validateHostInput(input, { records, existing }) {
  if (typeof input !== 'object' || input === null) throw invalid('host body is required')
  const raw = /** @type {Record<string, unknown>} */ (input)
  const name = text(raw.name)
  if (name.length === 0) throw invalid('name is required')
  if (name.length > 60) throw invalid('name must be at most 60 characters')
  const duplicate = records.find(record => record.id !== existing?.id && record.name.toLowerCase() === name.toLowerCase())
  if (duplicate !== undefined) throw invalid(`a host named "${name}" already exists`)

  const host = text(raw.host)
  if (host.length === 0) throw invalid('host is required')
  if (!HOST_PATTERN.test(host)) throw invalid('host may contain letters, digits, dots, colons, underscores, brackets and dashes')

  const port = Number(raw.port ?? 22)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw invalid('port must be an integer between 1 and 65535')

  const user = text(raw.user)
  if (!USER_PATTERN.test(user)) throw invalid('user may contain letters, digits, dots, underscores and dashes')

  const auth = text(raw.auth) || 'password'
  if (!AUTH_KINDS.has(auth)) throw invalid('auth must be password, key or agent')

  const keyPath = text(raw.keyPath)
  if (auth === 'key' && keyPath.length === 0) throw invalid('a private key path is required for key authentication')

  const proxyJump = text(raw.proxyJump)
  if (proxyJump.length > 0 && !JUMP_PATTERN.test(proxyJump)) throw invalid('proxy jump may contain user@host:port only')

  const rawArgs = raw.extraArgs
  let extraArgs = []
  if (Array.isArray(rawArgs)) {
    extraArgs = rawArgs.map(value => String(value)).filter(value => value.length > 0)
  } else if (typeof rawArgs === 'string' && rawArgs.trim().length > 0) {
    extraArgs = splitArgs(rawArgs)
  }
  for (const argument of extraArgs) {
    if (/[\u0000\n\r]/.test(argument)) throw invalid('extra arguments must not contain line breaks')
  }

  return {
    id: existing?.id ?? newHostId(),
    name,
    host,
    port,
    user,
    auth,
    keyPath: auth === 'key' ? keyPath : '',
    proxyJump,
    extraArgs,
    menuEntry: bool(raw.menuEntry, existing?.menuEntry ?? true),
    keepAlive: bool(raw.keepAlive, existing?.keepAlive ?? true),
    createdAt: existing?.createdAt ?? Date.now(),
    ...existing?.lastUsedAt === undefined ? {} : { lastUsedAt: existing.lastUsedAt },
    ...existing?.lastTest === undefined ? {} : { lastTest: existing.lastTest },
  }
}

/**
 * Project a stored record for the browser without any secret value.
 * @param {object} record - stored host.
 * @param {{ password?: string, passphrase?: string } | undefined} secret - stored credential.
 * @returns {object} browser-safe host.
 */
export function toHostView(record, secret) {
  return {
    id: record.id,
    name: record.name,
    host: record.host,
    port: record.port,
    user: record.user,
    auth: record.auth,
    keyPath: record.keyPath ?? '',
    proxyJump: record.proxyJump ?? '',
    extraArgs: record.extraArgs ?? [],
    menuEntry: record.menuEntry !== false,
    keepAlive: record.keepAlive !== false,
    createdAt: record.createdAt,
    ...record.lastUsedAt === undefined ? {} : { lastUsedAt: record.lastUsedAt },
    ...record.lastTest === undefined ? {} : { lastTest: record.lastTest },
    hasPassword: typeof secret?.password === 'string' && secret.password.length > 0,
    hasPassphrase: typeof secret?.passphrase === 'string' && secret.passphrase.length > 0,
  }
}

/** @param {string} message - reason. @returns {SshTerminalError} an invalid-input error. */
function invalid(message) {
  return new SshTerminalError('E_HOST_INVALID', message, 400)
}
