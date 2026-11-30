/** Read-only import of the user's `~/.ssh/config`. */

import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { expandHome } from './launcher.js'
import { run } from './probe.js'

/**
 * List concrete `Host` aliases and their effective OpenSSH configuration.
 * @param {{ sshConfigPath: string, sshBinary: string, timeoutMs: number }} config - runtime configuration.
 * @returns {Promise<object[]>} importable hosts.
 */
export async function readSshConfig(config) {
  const file = expandHome(config.sshConfigPath || '~/.ssh/config')
  const text = await readFile(file, 'utf8').catch(error => {
    if (error?.code === 'ENOENT') return ''
    throw error
  })
  const aliases = []
  for (const rawLine of text.split(/\r?\n/u)) {
    const line = rawLine.trim()
    if (line.length === 0 || line.startsWith('#')) continue
    const match = /^host\s+(.+)$/iu.exec(line)
    if (match === null) continue
    for (const alias of match[1].trim().split(/\s+/u)) {
      if (alias.length === 0 || /[*?!]/u.test(alias)) continue
      if (!aliases.includes(alias)) aliases.push(alias)
    }
    if (aliases.length >= 100) break
  }
  const hosts = []
  for (const alias of aliases) {
    const outcome = await run(config.sshBinary, ['-G', alias], { timeoutMs: config.timeoutMs ?? 5000 })
    if (outcome.error || outcome.code !== 0) continue
    const fields = parseSshG(outcome.stdout)
    const identity = fields.identityfile?.find(value => value !== 'none')
    hosts.push({
      alias,
      host: fields.hostname?.[0] ?? alias,
      user: fields.user?.[0] ?? '',
      port: Number(fields.port?.[0] ?? 22) || 22,
      identityFile: identity === undefined ? '' : path.resolve(homedir(), expandHome(identity)),
      proxyJump: fields.proxyjump?.[0] === 'none' ? '' : (fields.proxyjump?.[0] ?? ''),
    })
  }
  return hosts
}

/**
 * Parse `ssh -G` output into lower-case field name to values.
 * @param {string} stdout - command output.
 * @returns {Record<string, string[]>} parsed fields.
 */
export function parseSshG(stdout) {
  /** @type {Record<string, string[]>} */
  const fields = {}
  for (const line of stdout.split(/\r?\n/u)) {
    if (line.length === 0) continue
    const at = line.indexOf(' ')
    if (at <= 0) continue
    const key = line.slice(0, at).toLowerCase()
    const value = line.slice(at + 1).trim()
    ;(fields[key] ??= []).push(value)
  }
  return fields
}
