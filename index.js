/**
 * Host half of dsh-ssh-terminal: SSH host records, generated launchers, the
 * terminal shell-menu contribution, and `/api/ssh-terminal/*` routes.
 */

import { registerApi } from './src/host/api.js'
import { SshTerminalService } from './src/host/service.js'

export const name = 'dsh-ssh-terminal'

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {Record<string, unknown>} config - plugin configuration.
 */
export function apply(ctx, config = {}) {
  const service = new SshTerminalService(ctx, config)
  registerApi(ctx, service)
  ctx.effect(() => () => service.dispose(), 'ssh-terminal: dispose')
  ctx.inject(['terminalController'], context => {
    service.attachController(context.get('terminalController'))
  })
}
