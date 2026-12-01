/** `/api/ssh-terminal/*` routes on DSH's authenticated connection carrier. */

import { SshTerminalError } from './util.js'

const PREFIX = '/api/ssh-terminal'
const MAX_BODY_BYTES = 64 * 1024
const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
}

/**
 * Register every route the SSH page and launcher bridge use.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {import('./service.js').SshTerminalService} service - owning service.
 */
export function registerApi(ctx, service) {
  ctx.inject(['connection'], context => {
    const route = (name, path, methods, handler) => {
      context.effect(() => context.connection.fetch.register({
        path: PREFIX + path,
        methods,
        requestBody: 'buffered',
        fetch: request => mapped(request, () => handler(request)),
      }), `ssh-terminal: ${name}`)
    }

    route('list', '/hosts', ['GET'], async () => ({ hosts: await service.list() }))
    route('save', '/hosts/save', ['POST'], async request => {
      const body = await readJson(request)
      const host = await service.save(body.host, body.secret)
      return { host }
    })
    route('delete', '/hosts/delete', ['POST'], async request => {
      const body = await readJson(request)
      return service.remove(String(body.id ?? ''))
    })
    route('test', '/hosts/test', ['POST'], async request => {
      const body = await readJson(request)
      return { test: await service.test(body, body.secret) }
    })
    route('ssh-config', '/ssh-config', ['GET'], async () => ({ hosts: await service.sshConfig() }))
    route('import', '/hosts/import', ['POST'], async request => {
      const body = await readJson(request)
      return service.import(body.aliases)
    })
    route('launch', '/launch', ['POST'], async request => {
      const body = await readJson(request)
      return service.launch(String(body.id ?? ''))
    })
    route('health', '/health', ['GET'], async () => service.health())
  })
}

/**
 * Read a bounded JSON object body.
 * @param {Request} request - incoming request.
 * @returns {Promise<Record<string, unknown>>} parsed body.
 */
async function readJson(request) {
  const declared = Number(request.headers.get('content-length') ?? '0')
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    throw new SshTerminalError('E_BODY_TOO_LARGE', 'request body is too large', 413)
  }
  if (request.body === null) throw new SshTerminalError('E_INVALID_BODY', 'a JSON body is required')
  const chunks = []
  let total = 0
  for await (const chunk of request.body) {
    total += chunk.byteLength
    if (total > MAX_BODY_BYTES) throw new SshTerminalError('E_BODY_TOO_LARGE', 'request body is too large', 413)
    chunks.push(Buffer.from(chunk))
  }
  if (total === 0) throw new SshTerminalError('E_INVALID_BODY', 'a JSON body is required')
  let parsed
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new SshTerminalError('E_INVALID_BODY', 'request body must be valid JSON')
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new SshTerminalError('E_INVALID_BODY', 'request body must be a JSON object')
  }
  return parsed
}

/**
 * Render one handler outcome as JSON, keeping failures explicit.
 * @param {Request} request - incoming request.
 * @param {() => Promise<object>} handler - operation.
 * @returns {Promise<Response>} response.
 */
async function mapped(request, handler) {
  try {
    const value = await handler()
    return json(request, { ok: true, ...value })
  } catch (error) {
    const known = error instanceof SshTerminalError
    const status = known ? error.status : 500
    const code = known ? error.code : 'E_INTERNAL'
    const message = known ? error.message : (error instanceof Error ? error.message : 'unexpected failure')
    return json(request, { ok: false, error: { code, message } }, status)
  }
}

/**
 * @param {Request} request - incoming request.
 * @param {unknown} body - JSON value.
 * @param {number} [status] - HTTP status.
 * @returns {Response} JSON response.
 */
function json(request, body, status = 200) {
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(body), { status, headers: JSON_HEADERS })
}
