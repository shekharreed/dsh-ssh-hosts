import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const clientSource = readFileSync(path.join(here, '..', 'client.js'), 'utf8')
const PREFERENCES = new Map()

/** Minimal React surface: the module only defines components at load time. */
const React = {
  useState: () => [],
  useEffect: () => {},
  useRef: () => ({ current: null }),
  createElement: () => null,
}

/** Evaluate the browser client module and return its plugin object. */
function loadPlugin() {
  let factory
  const window = { __ModuleLoader__: { load: registration => { factory = registration.factory } } }
  new Function('window', clientSource)(window)
  return factory(name => {
    if (name === 'react') return React
    throw new Error(`unexpected client dependency: ${name}`)
  })
}

/** @returns a client Context stub that runs effects immediately. */
function createContext(services) {
  const disposers = []
  return {
    disposers,
    effect(effect) {
      const dispose = effect()
      if (typeof dispose === 'function') disposers.push(dispose)
      return dispose
    },
    get(name) {
      return services[name]
    },
    locale: { register: () => () => {}, bind: () => key => key },
    slots: {
      registrations: [],
      inject: (_name, callback) => { callback() },
      register(options, component) {
        this.registrations.push({ options, component })
        return () => {}
      },
    },
    sidebarRightTabs: { register: () => () => {} },
    sidebarRight: services.sidebarRight,
  }
}

function installBrowser(shellPreference) {
  globalThis.localStorage = {
    getItem: key => PREFERENCES.has(key) ? PREFERENCES.get(key) : null,
    setItem: (key, value) => { PREFERENCES.set(key, String(value)) },
    removeItem: key => { PREFERENCES.delete(key) },
  }
  if (shellPreference === undefined) PREFERENCES.delete('dsh.terminal.shell')
  else PREFERENCES.set('dsh.terminal.shell', shellPreference)
  globalThis.fetch = async url => ({
    ok: true,
    status: 200,
    json: async () => url.endsWith('/health')
      ? { ok: true, dataDir: '/data/ssh-terminal', sshAvailable: true }
      : { ok: true },
  })
}

async function settle() {
  await new Promise(resolve => setTimeout(resolve, 0))
  await new Promise(resolve => setTimeout(resolve, 0))
}

test('the shell menu hides plugin launchers and keeps real shells', async () => {
  installBrowser(undefined)
  const originalShells = {
    async launchShells() {
      return {
        shells: [
          { path: '/bin/bash', name: 'bash', args: ['-i'] },
          { path: '/data/ssh-terminal/bin/SSH · lisa', name: 'SSH · lisa', args: ['-i'] },
        ],
        selectedShell: '/data/ssh-terminal/bin/SSH · lisa',
      }
    },
  }
  const context = createContext({
    webTerminals: originalShells,
    sidebarRight: { openTabIn() {}, tabsIn: () => [] },
  })
  try {
    loadPlugin().apply(context)
    await settle()
    const result = await originalShells.launchShells('session-1', new AbortController().signal)
    assert.deepEqual(result.shells.map(shell => shell.path), ['/bin/bash'])
    assert.equal(result.selectedShell, '/bin/bash')
  } finally {
    for (const dispose of context.disposers.reverse()) dispose()
    globalThis.fetch = undefined
    globalThis.localStorage = undefined
  }
  assert.equal(typeof originalShells.launchShells, 'function')
})

test('a launcher already remembered as the shell preference is healed on load', async () => {
  installBrowser('/data/ssh-terminal/bin/SSH · lisa')
  const context = createContext({
    webTerminals: { launchShells: async () => ({ shells: [], selectedShell: undefined }) },
    sidebarRight: { openTabIn() {}, tabsIn: () => [] },
  })
  try {
    loadPlugin().apply(context)
    await settle()
    assert.equal(PREFERENCES.get('dsh.terminal.shell'), undefined)
  } finally {
    for (const dispose of context.disposers.reverse()) dispose()
    globalThis.fetch = undefined
    globalThis.localStorage = undefined
  }
})

test('opening an SSH tab restores the remembered local shell', async () => {
  installBrowser('/bin/zsh')
  let openListener
  let phase = 'loading'
  const view = {
    state: {
      getSnapshot: () => ({ phase }),
      subscribe(listener) {
        openListener = listener
        return () => { openListener = undefined }
      },
    },
  }
  const tabs = []
  const terminals = {
    async launchShells() { return { shells: [], selectedShell: undefined } },
    view: () => view,
  }
  const sidebarRight = {
    tabsIn: () => tabs,
    openTabIn() {
      tabs.push({ id: 'tab-2', kind: 'terminal', contentId: 'content-2' })
    },
  }
  const context = createContext({ webTerminals: terminals, sidebarRight })
  try {
    loadPlugin().apply(context)
    await settle()
    const page = context.slots.registrations.find(entry => entry.options.name === 'sidebar.right.pane.tab')
    assert.ok(page !== undefined)
    page.options.inject('session-1').client.openTerminal('session-1', '/data/ssh-terminal/bin/SSH · lisa')
    await settle()
    assert.equal(typeof openListener, 'function')
    // DSH remembers an explicit shellPath while creating the terminal.
    PREFERENCES.set('dsh.terminal.shell', '/data/ssh-terminal/bin/SSH · lisa')
    phase = 'creating'
    openListener()
    assert.equal(PREFERENCES.get('dsh.terminal.shell'), '/bin/zsh')
  } finally {
    for (const dispose of context.disposers.reverse()) dispose()
    globalThis.fetch = undefined
    globalThis.localStorage = undefined
  }
})
