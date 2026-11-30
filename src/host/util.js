/** Small helpers shared by the Host half. */

import { randomBytes } from 'node:crypto'

/** One failure that the HTTP surface can render without leaking internals. */
export class SshTerminalError extends Error {
  /**
   * @param {string} code - stable machine code.
   * @param {string} message - human readable reason.
   * @param {number} [status] - HTTP status to answer with.
   */
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'SshTerminalError'
    this.code = code
    this.status = status
  }
}

/** @returns {string} a fresh opaque host identity. */
export function newHostId() {
  return 'h-' + randomBytes(5).toString('hex')
}

/**
 * Quote one argv token for a POSIX shell script.
 * @param {string} value - raw token.
 * @returns {string} single-quoted token.
 */
export function shellQuote(value) {
  return "'" + String(value).replace(/'/g, "'\\''") + "'"
}

/**
 * Split a user-entered argument string into argv tokens, honouring quotes.
 * @param {string} text - raw input.
 * @returns {string[]} tokens.
 */
export function splitArgs(text) {
  const out = []
  const re = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(\S+)/g
  let match
  while ((match = re.exec(String(text))) !== null) {
    const raw = match[1] ?? match[2] ?? match[3] ?? ''
    out.push(raw.replace(/\\(.)/g, '$1'))
  }
  return out
}

/**
 * Stable menu label and launcher file name for one host.
 * @param {string} name - user-visible host name.
 * @returns {string} `SSH · <name>` with unsafe characters removed.
 */
export function sanitizeLabel(name) {
  const cleaned = String(name)
    .replace(/[\u0000-\u001f\u007f/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  return 'SSH · ' + (cleaned || 'host')
}

/**
 * Convert an unknown JSON value into a trimmed string.
 * @param {unknown} value - raw value.
 * @returns {string} trimmed string or ''.
 */
export function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Read a boolean field with a fallback.
 * @param {unknown} value - raw value.
 * @param {boolean} fallback - value when the field is absent.
 * @returns {boolean} resolved boolean.
 */
export function bool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback
}

/** @param {number} ms - delay. @returns {Promise<void>} resolves after the delay. */
export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
