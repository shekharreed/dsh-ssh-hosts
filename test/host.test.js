import assert from 'node:assert/strict'
import { mkdtemp, readFile, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { LauncherFactory, sshArgs } from '../src/host/launcher.js'
import { LaunchTargets } from '../src/host/launch-targets.js'
import { toHostView, validateHostInput } from '../src/host/model.js'
import { SshTerminalService } from '../src/host/service.js'
import { parseSshG } from '../src/host/sshconfig.js'
import { HostStore } from '../src/host/store.js'

const RECORD = {
  id: 'h-0000000001',
  name: 'vps-lisa',
  host: '216.167.31.126',
  port: 64234,
  user: 'root',
  auth: 'password',
  keyPath: '',
  proxyJump: '',
  extraArgs: [],
  keepAlive: true,
  createdAt: 1,
}

test('model rejects illegal input and keeps legal input', () => {
  assert.throws(() => validateHostInput({ name: 'x', host: '', user: 'root' }, { records: [] }), /host is required/u)
  assert.throws(() => validateHostInput({ name: 'x', host: 'h', user: 'root', port: 70000 }, { records: [] }), /port/u)
  assert.throws(() => validateHostInput({ name: 'x', host: 'h', user: 'root', auth: 'key' }, { records: [] }), /private key/u)
  assert.throws(() => validateHostInput({ name: 'vps-lisa', host: 'h', user: 'root' }, { records: [RECORD] }), /already exists/u)
  const record = validateHostInput({ name: ' new ', host: 'example.com', port: '2222', user: 'deploy' }, { records: [] })
  assert.equal(record.name, 'new')
  assert.equal(record.port, 2222)
  assert.equal(record.menuEntry, undefined)
})

test('browser projection never exposes the secret', () => {
  const view = toHostView(RECORD, { password: 'super-secret' })
  assert.equal(view.hasPassword, true)
  assert.equal(view.password, undefined)
  assert.equal(JSON.stringify(view).includes('super-secret'), false)
})

test('store round-trips hosts and secrets and backs up corrupt files', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ssh-term-store-'))
  const store = new HostStore(dir, { warn: () => {} })
  await store.ensure()
  await store.writeHosts([RECORD])
  await store.writeSecrets({ [RECORD.id]: { password: 'secret' } })
  const hosts = await store.readHosts()
  const secrets = await store.readSecrets()
  assert.equal(hosts.length, 1)
  assert.equal(secrets[RECORD.id].password, 'secret')
  await writeFile(path.join(dir, 'hosts.json'), '{broken', 'utf8')
  const recovered = await store.readHosts()
  assert.deepEqual(recovered, [])
})

test('launcher ignores terminal arguments and wires askpass when a secret exists', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ssh-term-launcher-'))
  const factory = new LauncherFactory({ dir, sshBinary: 'ssh', nodePath: process.execPath })
  await factory.writeAskpassHelper()
  const artifact = await factory.ensure(RECORD, { hasPassword: true, hasPassphrase: false })
  const text = await readFile(artifact.path, 'utf8')
  assert.match(text, /^#!\/bin\/sh/u)
  assert.match(text, /exec 'ssh'/u)
  assert.match(text, /DSH_SSH_TERM_HOST_ID='h-0000000001'/u)
  assert.match(text, /SSH_ASKPASS=.*askpass/u)
  assert.match(text, /SSH_ASKPASS_REQUIRE=force/u)
  assert.match(text, /'64234'/u)
  assert.equal(text.includes('"$@"'), false)
  assert.equal((await stat(artifact.path)).mode & 0o777, 0o755)
  assert.equal((await stat(factory.askpassPath)).mode & 0o777, 0o700)
  await factory.cleanupOrphans([RECORD])
  assert.equal((await stat(factory.askpassPath)).isFile(), true)
})

test('launcher without a secret does not force askpass', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ssh-term-launcher-plain-'))
  const factory = new LauncherFactory({ dir, sshBinary: 'ssh', nodePath: process.execPath })
  await factory.writeAskpassHelper()
  const artifact = await factory.ensure(RECORD, { hasPassword: false, hasPassphrase: false })
  const text = await readFile(artifact.path, 'utf8')
  assert.equal(text.includes('SSH_ASKPASS'), false)
  assert.match(text, /'64234'/u)
})

test('ssh arguments carry the jump host and extra args as argv', () => {
  const args = sshArgs({ ...RECORD, proxyJump: 'jump@example.com', extraArgs: ['-o', 'ForwardAgent=yes'] })
  assert.deepEqual(args.slice(0, 4), ['-p', '64234', '-o', 'ConnectTimeout=10'])
  assert.ok(args.includes('-J'))
  assert.ok(args.includes('jump@example.com'))
  assert.ok(args.includes('ForwardAgent=yes'))
  assert.equal(args[args.length - 1], 'root@216.167.31.126')
})

test('launch targets use the hidden list when the controller supports it', () => {
  const controller = { config: { shellCandidates: ['/bin/bash'], launchCandidates: [] } }
  const targets = new LaunchTargets()
  targets.attach(controller)
  targets.setAll(['/tmp/ssh-lisa'])
  assert.deepEqual(controller.config.launchCandidates, ['/tmp/ssh-lisa'])
  assert.deepEqual(controller.config.shellCandidates, ['/bin/bash'])
  assert.equal(targets.state().mode, 'launch-candidates')
  targets.setAll([])
  assert.deepEqual(controller.config.launchCandidates, [])
})

test('launch targets fall back to shell candidates on an older controller', () => {
  const controller = { config: { shellCandidates: ['/bin/bash'] } }
  const targets = new LaunchTargets()
  targets.attach(controller)
  targets.setAll(['/tmp/ssh-lisa'])
  assert.deepEqual(controller.config.shellCandidates, ['/bin/bash', '/tmp/ssh-lisa'])
  assert.equal(targets.state().mode, 'shell-candidates')
  targets.setAll([])
  assert.deepEqual(controller.config.shellCandidates, ['/bin/bash'])
  targets.setAll(['/tmp/ssh-lisa'])
  targets.clear()
  assert.deepEqual(controller.config.shellCandidates, ['/bin/bash'])
})

test('a saved host is launchable without a menu visibility flag', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ssh-term-service-'))
  const service = new SshTerminalService({ logger: { warn: () => {} } }, { dataDir: dir })
  const controller = { config: { shellCandidates: ['/bin/bash'], launchCandidates: [] } }
  service.attachController(controller)
  try {
    const host = await service.save({ name: 'lisa', host: 'example.com', port: 22, user: 'root', auth: 'agent' }, {})
    assert.equal(host.menuEntry, undefined)
    const launched = await service.launch(host.id)
    assert.ok(controller.config.launchCandidates.includes(launched.shellPath))
    assert.deepEqual(controller.config.shellCandidates, ['/bin/bash'])
    const health = await service.health()
    assert.equal(health.launchMode, 'launch-candidates')
    assert.equal(health.launchTargets, 1)
    await service.remove(host.id)
    assert.deepEqual(controller.config.launchCandidates, [])
  } finally {
    service.dispose()
  }
})

test('ssh -G output parses into field lists', () => {
  const fields = parseSshG('hostname 10.0.0.1\nuser deploy\nport 2222\nidentityfile ~/.ssh/id_ed25519\nproxyjump none\n')
  assert.deepEqual(fields.hostname, ['10.0.0.1'])
  assert.deepEqual(fields.user, ['deploy'])
  assert.deepEqual(fields.port, ['2222'])
  assert.deepEqual(fields.identityfile, ['~/.ssh/id_ed25519'])
  assert.deepEqual(fields.proxyjump, ['none'])
})
