window.__ModuleLoader__.load({
  id: 'dsh-ssh-hosts',
  factory(require) {
    const React = require('react')
    const { useState, useEffect, useRef } = React
    const h = React.createElement
    const NS = 'sshTerminal'
    const PLUGIN_ID = 'dsh-ssh-hosts'

    const zh = {
      tabTitle: 'SSH',
      title: 'SSH 主机',
      add: '添加主机',
      addTitle: '添加主机',
      editTitle: '编辑主机',
      emptyTitle: '还没有 SSH 主机',
      emptyBody: '添加一台主机后，点击主机行即可在终端中连接。',
      guideDescription: '管理并连接已保存的服务器',
      import: '从 ~/.ssh/config 导入',
      importTitle: '导入 SSH 配置',
      importEmpty: '没有找到可导入的 Host，或 ~/.ssh/config 不存在。',
      importAction: '导入所选',
      refresh: '刷新',
      connect: '连接',
      edit: '编辑',
      delete: '删除',
      test: '测试连接',
      testing: '测试中…',
      save: '保存',
      saving: '保存中…',
      cancel: '取消',
      close: '关闭',
      name: '名称',
      namePlaceholder: '例如 洛杉矶生产',
      host: '主机',
      hostPlaceholder: 'IP 或域名',
      port: '端口',
      user: '用户名',
      auth: '认证',
      authPassword: '密码',
      authKey: '私钥',
      authAgent: 'SSH Agent',
      password: '密码',
      passphrase: '私钥口令',
      savePassword: '保存密码（默认开启）',
      savePassphrase: '保存口令',
      passwordKeep: '留空则保留已保存的密码',
      keyPath: '私钥路径',
      keyPathHint: '例如 ~/.ssh/id_ed25519',
      proxyJump: '跳板机',
      proxyJumpHint: '可选，例如 user@jump.example.com:22',
      extraArgs: '额外 ssh 参数',
      extraArgsHint: '可选，空格分隔；按 argv 直接传给 ssh',
      keepAlive: '保持连接',
      advanced: '高级',
      reachable: '可达',
      authSkipped: '端口可达，认证将在首次连接时验证',
      fingerprint: '主机指纹',
      remote: '远端',
      lastUsed: '上次使用',
      untested: '未测试',
      statusOk: '可达',
      statusFail: '连接失败',
      confirmDeleteTitle: '删除主机',
      confirmDeleteBody: '删除后已打开的终端不受影响，但该主机的密码与菜单项会被移除。',
      confirm: '删除',
      saved: '已保存',
      deleted: '已删除',
      imported: '已导入',
      nothingImported: '没有导入任何主机',
      sshMissing: 'Host 上找不到 ssh 客户端',
      never: '从未',
      openHint: '点击主机打开终端',
      testFailed: '测试失败',
      terminalMissing: '终端服务不可用',
      editPasswordHint: '已保存密码；留空保持不变',
      moreActions: '更多操作',
    }

    const en = {
      tabTitle: 'SSH',
      title: 'SSH hosts',
      add: 'Add host',
      addTitle: 'Add host',
      editTitle: 'Edit host',
      emptyTitle: 'No SSH hosts yet',
      emptyBody: 'Add a host, then click it here to open a terminal.',
      guideDescription: 'Manage and connect saved servers',
      import: 'Import from ~/.ssh/config',
      importTitle: 'Import SSH config',
      importEmpty: 'No importable Host entries, or ~/.ssh/config does not exist.',
      importAction: 'Import selected',
      refresh: 'Refresh',
      connect: 'Connect',
      edit: 'Edit',
      delete: 'Delete',
      test: 'Test connection',
      testing: 'Testing…',
      save: 'Save',
      saving: 'Saving…',
      cancel: 'Cancel',
      close: 'Close',
      name: 'Name',
      namePlaceholder: 'e.g. Production',
      host: 'Host',
      hostPlaceholder: 'IP or domain',
      port: 'Port',
      user: 'User',
      auth: 'Authentication',
      authPassword: 'Password',
      authKey: 'Private key',
      authAgent: 'SSH agent',
      password: 'Password',
      passphrase: 'Key passphrase',
      savePassword: 'Save password (on by default)',
      savePassphrase: 'Save passphrase',
      passwordKeep: 'Leave blank to keep the saved password',
      keyPath: 'Private key path',
      keyPathHint: 'e.g. ~/.ssh/id_ed25519',
      proxyJump: 'Jump host',
      proxyJumpHint: 'Optional, e.g. user@jump.example.com:22',
      extraArgs: 'Extra ssh arguments',
      extraArgsHint: 'Optional, space separated; passed to ssh as argv',
      keepAlive: 'Keep alive',
      advanced: 'Advanced',
      reachable: 'Reachable',
      authSkipped: 'Port is reachable; authentication is checked on first connect',
      fingerprint: 'Host key',
      remote: 'Remote',
      lastUsed: 'Last used',
      untested: 'Not tested',
      statusOk: 'Reachable',
      statusFail: 'Failed',
      confirmDeleteTitle: 'Delete host',
      confirmDeleteBody: 'Open terminals keep running, but the saved password and the menu entry are removed.',
      confirm: 'Delete',
      saved: 'Saved',
      deleted: 'Deleted',
      imported: 'Imported',
      nothingImported: 'Nothing was imported',
      sshMissing: 'The ssh client is not installed on the host',
      never: 'never',
      openHint: 'Click a host to open a terminal',
      testFailed: 'Test failed',
      terminalMissing: 'The terminal service is unavailable',
      editPasswordHint: 'A password is saved; leave blank to keep it',
      moreActions: 'More actions',
    }

    /** Server glyph shared by the guide card and the page header. */
    function ServerGlyph({ size = 22, className }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', className, fill: 'none', 'aria-hidden': true,
      },
      h('rect', { x: 3, y: 4, width: 18, height: 7, rx: 2, stroke: 'currentColor', strokeWidth: 1.8 }),
      h('rect', { x: 3, y: 13, width: 18, height: 7, rx: 2, stroke: 'currentColor', strokeWidth: 1.8 }),
      h('circle', { cx: 7, cy: 7.5, r: 1.1, fill: 'currentColor' }),
      h('circle', { cx: 7, cy: 16.5, r: 1.1, fill: 'currentColor' }),
      h('path', { d: 'M11 7.5h6M11 16.5h6', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }))
    }

    /** Terminal shell preference owned by the built-in terminal package. */
    const SHELL_PREFERENCE_KEY = 'dsh.terminal.shell'

    /**
     * Keep the new-terminal shell menu and its remembered preference local-only.
     *
     * Plan A registers SSH launchers as launch-only targets, so the shell menu
     * never receives them. A DSH release without that list still discovers them
     * as shells; this guard hides those paths from the menu and restores the
     * remembered local shell after an SSH tab has run. Both behaviors become
     * no-ops once the Host seam is available.
     *
     * @param {object} ctx - client context with right-sidebar and terminal services.
     * @param {(path: string, body?: object) => Promise<object>} request - SSH API call.
     * @returns {{ ready: () => Promise<boolean>, beforeOpen: () => void, afterOpen: (sessionId: string, before: Set<string>, shellPath: string) => void }}
     */
    function createShellGuard(ctx, request) {
      const terminals = ctx.get('webTerminals')
      const sidebar = ctx.get('sidebarRight')
      const watches = new Set()
      let prefix = ''
      let lastLocal = null

      function readPreference() {
        try {
          return localStorage.getItem(SHELL_PREFERENCE_KEY)
        } catch {
          return null
        }
      }

      function writePreference(value) {
        try {
          if (typeof value === 'string' && value.length > 0) localStorage.setItem(SHELL_PREFERENCE_KEY, value)
          else localStorage.removeItem(SHELL_PREFERENCE_KEY)
        } catch {
          // Private browsing or quota failure leaves the preference unchanged.
        }
      }

      function isLauncher(path) {
        return prefix.length > 0 && typeof path === 'string' && path.startsWith(prefix)
      }

      function asLocalShell(value) {
        return typeof value === 'string' && value.length > 0 && !isLauncher(value) ? value : null
      }

      function rememberCurrent() {
        if (prefix.length === 0) return lastLocal
        const current = asLocalShell(readPreference())
        if (current !== null) lastLocal = current
        return lastLocal
      }

      function restorePreference() {
        if (prefix.length === 0) return
        const current = readPreference()
        if (current !== null && !isLauncher(current)) {
          lastLocal = current
          return
        }
        writePreference(lastLocal)
      }

      function healPreference() {
        const current = readPreference()
        const local = asLocalShell(current)
        if (local !== null) lastLocal = local
        else if (current !== null) writePreference(null)
      }

      let prefixTask

      /** Resolve the launcher directory once; retry after a failed health call. */
      function ensurePrefix() {
        if (prefix.length > 0) return Promise.resolve(true)
        if (prefixTask !== undefined) return prefixTask
        prefixTask = request('/health').then(result => {
          if (typeof result.dataDir !== 'string' || result.dataDir.length === 0) return false
          prefix = result.dataDir.replace(/\/+$/u, '') + '/bin/'
          healPreference()
          return true
        }).catch(() => false).finally(() => { prefixTask = undefined })
        return prefixTask
      }

      if (terminals !== undefined && terminals !== null && typeof terminals.launchShells === 'function') {
        const original = terminals.launchShells
        const filtered = async (sessionId, signal) => {
          await ensurePrefix()
          const result = await original.call(terminals, sessionId, signal)
          if (result === null || typeof result !== 'object' || !Array.isArray(result.shells)) return result
          const shells = result.shells.filter(shell => shell !== null && typeof shell === 'object' && !isLauncher(shell.path))
          const selectedShell = shells.some(shell => shell.path === result.selectedShell) ? result.selectedShell : shells[0]?.path
          return { ...result, shells, selectedShell }
        }
        try {
          terminals.launchShells = filtered
          ctx.effect(() => () => {
            if (terminals.launchShells === filtered) terminals.launchShells = original
          }, 'ssh-terminal: shell menu filter')
        } catch {
          // A non-writable service keeps the menu as the Host reported it.
        }
      }

      ctx.effect(() => () => {
        for (const finish of [...watches]) finish()
      }, 'ssh-terminal: shell preference watches')

      void ensurePrefix()

      return {
        ready() {
          return ensurePrefix()
        },
        beforeOpen() {
          rememberCurrent()
        },
        afterOpen(sessionId, before, shellPath) {
          void ensurePrefix().then(ready => {
            if (!ready) return
            if (sidebar === undefined || sidebar === null || typeof sidebar.tabsIn !== 'function'
              || terminals === undefined || terminals === null || typeof terminals.view !== 'function') {
              restorePreference()
              return
            }
            let tab
            try {
              tab = sidebar.tabsIn(sessionId).find(candidate => candidate.kind === 'terminal' && !before.has(candidate.id))
            } catch {
              tab = undefined
            }
            if (tab === undefined) {
              restorePreference()
              return
            }
            let view
            try {
              view = terminals.view(sessionId, tab.id, tab.contentId, undefined, shellPath)
            } catch {
              restorePreference()
              return
            }
            let done = false
            let unsubscribe = () => {}
            const finish = () => {
              if (done) return
              done = true
              unsubscribe()
              watches.delete(finish)
              restorePreference()
            }
            unsubscribe = view.state.subscribe(() => {
              const phase = view.state.getSnapshot().phase
              if (phase !== 'idle' && phase !== 'loading') finish()
            })
            watches.add(finish)
            const phase = view.state.getSnapshot().phase
            if (phase !== 'idle' && phase !== 'loading') finish()
          })
        },
      }
    }

    /**
     * Browser-side API: JSON calls plus opening a terminal tab.
     * @param {object} ctx - client context.
     * @param {(key: string) => string} t - locale lookup.
     */
    function createClient(ctx, t) {
      async function request(path, body) {
        const response = await fetch('/api/ssh-terminal' + path, {
          method: body === undefined ? 'GET' : 'POST',
          credentials: 'same-origin',
          headers: body === undefined ? { accept: 'application/json' } : { accept: 'application/json', 'content-type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        })
        let data = null
        try {
          data = await response.json()
        } catch {
          data = null
        }
        if (!response.ok || data === null || data.ok !== true) {
          const message = data && data.error && typeof data.error.message === 'string'
            ? data.error.message
            : `request failed (${response.status})`
          const error = new Error(message)
          error.code = data && data.error ? data.error.code : undefined
          throw error
        }
        return data
      }
      const guard = createShellGuard(ctx, request)
      return {
        list: () => request('/hosts'),
        save: (host, secret) => request('/hosts/save', { host, secret }),
        remove: id => request('/hosts/delete', { id }),
        test: async (host, secret) => (await request('/hosts/test', { host, secret })).test,
        sshConfig: () => request('/ssh-config'),
        importHosts: aliases => request('/hosts/import', { aliases }),
        launch: id => request('/launch', { id }),
        health: () => request('/health'),
        async openTerminal(sessionId, shellPath) {
          if (!ctx.sidebarRight || typeof ctx.sidebarRight.openTabIn !== 'function') throw new Error(t('terminalMissing'))
          await guard.ready()
          const before = new Set()
          try {
            if (typeof ctx.sidebarRight.tabsIn === 'function') {
              for (const tab of ctx.sidebarRight.tabsIn(sessionId)) before.add(tab.id)
            }
          } catch {
            // An unadopted layout opens the tab below; the guard then falls back to restore.
          }
          guard.beforeOpen()
          ctx.sidebarRight.openTabIn(sessionId, 'terminal', { params: { shellPath } })
          guard.afterOpen(sessionId, before, shellPath)
        },
      }
    }

    const EMPTY_FORM = {
      name: '',
      host: '',
      port: '22',
      user: 'root',
      auth: 'password',
      keyPath: '',
      proxyJump: '',
      extraArgs: '',
      keepAlive: true,
    }

    /** @param {object | null} host - existing host when editing. */
    function formOf(host) {
      if (!host) return { ...EMPTY_FORM }
      return {
        name: host.name,
        host: host.host,
        port: String(host.port),
        user: host.user,
        auth: host.auth,
        keyPath: host.keyPath || '',
        proxyJump: host.proxyJump || '',
        extraArgs: Array.isArray(host.extraArgs) ? host.extraArgs.join(' ') : '',
        keepAlive: host.keepAlive !== false,
      }
    }

    function statusOf(host, t) {
      const tested = host.lastTest
      if (!tested) return { kind: 'idle', label: t('untested') }
      if (tested.ok) return { kind: 'ok', label: `${t('reachable')} · ${tested.latencyMs}ms` }
      return { kind: 'bad', label: tested.message || t('statusFail') }
    }

    function formatTime(value) {
      if (!value) return ''
      try {
        return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      } catch {
        return ''
      }
    }

    function HostsPage(props) {
      const { client, sessionId, t } = props
      const [phase, setPhase] = useState('loading')
      const [hosts, setHosts] = useState([])
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [editor, setEditor] = useState(null)
      const [importer, setImporter] = useState(null)
      const [confirming, setConfirming] = useState(null)
      const [busyId, setBusyId] = useState('')
      const [health, setHealth] = useState(null)

      async function reload() {
        try {
          const data = await client.list()
          setHosts(Array.isArray(data.hosts) ? data.hosts : [])
          setPhase('ready')
          setError('')
        } catch (failure) {
          setPhase('error')
          setError(failure.message)
        }
      }

      useEffect(() => {
        void reload()
        client.health().then(setHealth).catch(() => {})
      }, [])

      useEffect(() => {
        if (!notice) return undefined
        const timer = setTimeout(() => setNotice(''), 4000)
        return () => clearTimeout(timer)
      }, [notice])

      async function connect(host) {
        setBusyId(host.id)
        setError('')
        try {
          const launched = await client.launch(host.id)
          await client.openTerminal(sessionId, launched.shellPath)
          setNotice(`${t('connect')}: ${launched.label}`)
        } catch (failure) {
          setError(failure.message)
        } finally {
          setBusyId('')
        }
      }

      async function test(host) {
        setBusyId(host.id)
        setError('')
        try {
          const result = await client.test({ id: host.id }, {})
          if (result.ok) setNotice(`${t('reachable')} · ${result.latencyMs}ms`)
          else setError(result.message)
          await reload()
        } catch (failure) {
          setError(failure.message)
        } finally {
          setBusyId('')
        }
      }

      async function remove(host) {
        try {
          await client.remove(host.id)
          setConfirming(null)
          setNotice(t('deleted'))
          await reload()
        } catch (failure) {
          setError(failure.message)
        }
      }

      const sshMissing = health !== null && health.sshAvailable === false

      return h('div', { className: 'dsh-ssh-page' },
        h('style', null, CSS),
        h('div', { className: 'dsh-ssh-head' },
          h('div', { className: 'dsh-ssh-head-title' }, h(ServerGlyph, { size: 18 }), h('span', null, t('title'))),
          h('div', { className: 'dsh-ssh-head-actions' },
            h('button', { type: 'button', className: 'dsh-ssh-icon', title: t('refresh'), onClick: () => { void reload() } }, '⟳'),
            h('button', { type: 'button', className: 'dsh-ssh-primary', onClick: () => setEditor({ host: null }) }, '+ ' + t('add')))),
        sshMissing ? h('div', { className: 'dsh-ssh-banner error' }, t('sshMissing')) : null,
        error ? h('div', { className: 'dsh-ssh-banner error' }, error) : null,
        notice ? h('div', { className: 'dsh-ssh-banner ok' }, notice) : null,
        h('div', { className: 'dsh-ssh-body' },
          phase === 'loading' ? skeleton() : null,
          phase === 'error' ? h('div', { className: 'dsh-ssh-empty' },
            h('div', { className: 'dsh-ssh-empty-title' }, t('statusFail')),
            h('button', { type: 'button', className: 'dsh-ssh-secondary', onClick: () => { setPhase('loading'); void reload() } }, t('refresh'))) : null,
          phase === 'ready' && hosts.length === 0 ? h('div', { className: 'dsh-ssh-empty' },
            h(ServerGlyph, { size: 34 }),
            h('div', { className: 'dsh-ssh-empty-title' }, t('emptyTitle')),
            h('div', { className: 'dsh-ssh-empty-body' }, t('emptyBody')),
            h('div', { className: 'dsh-ssh-empty-actions' },
              h('button', { type: 'button', className: 'dsh-ssh-primary', onClick: () => setEditor({ host: null }) }, t('add')),
              h('button', { type: 'button', className: 'dsh-ssh-secondary', onClick: () => setImporter({ hosts: [], loading: true, selected: new Set(), error: '' }) }, t('import')))) : null,
          phase === 'ready' && hosts.length > 0 ? h('div', { className: 'dsh-ssh-list' },
            hosts.map(host => h(HostRow, {
              key: host.id, host, t, busy: busyId === host.id,
              onConnect: () => { void connect(host) },
              onEdit: () => setEditor({ host }),
              onTest: () => { void test(host) },
              onDelete: () => setConfirming(host),
            })),
            h('div', { className: 'dsh-ssh-footer' },
              h('button', { type: 'button', className: 'dsh-ssh-link', onClick: () => setImporter({ hosts: [], loading: true, selected: new Set(), error: '' }) }, t('import')))) : null),
        editor !== null ? h(EditorModal, {
          t, client, host: editor.host,
          onClose: () => setEditor(null),
          onSaved: async () => { setEditor(null); setNotice(t('saved')); await reload() },
        }) : null,
        importer !== null ? h(ImportModal, {
          t, client,
          onClose: () => setImporter(null),
          onImported: async (count) => {
            setImporter(null)
            setNotice(count > 0 ? `${t('imported')} ${count}` : t('nothingImported'))
            await reload()
          },
        }) : null,
        confirming !== null ? h(ConfirmDialog, {
          t, host: confirming,
          onCancel: () => setConfirming(null),
          onConfirm: () => { void remove(confirming) },
        }) : null)
    }

    function skeleton() {
      return h('div', { className: 'dsh-ssh-list' },
        [0, 1, 2].map(index => h('div', { key: index, className: 'dsh-ssh-skeleton' },
          h('div', { className: 'dsh-ssh-skeleton-line wide' }),
          h('div', { className: 'dsh-ssh-skeleton-line' }))))
    }

    function HostRow({ host, t, busy, onConnect, onEdit, onTest, onDelete }) {
      const status = statusOf(host, t)
      const meta = status.kind === 'idle'
        ? status.label
        : status.kind === 'ok' ? status.label : status.label
      return h('div', {
        className: 'dsh-ssh-row', role: 'button', tabIndex: 0,
        onClick: onConnect,
        onKeyDown: event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onConnect()
          }
        },
      },
      h('span', { className: 'dsh-ssh-dot ' + status.kind, 'aria-hidden': true }),
      h('div', { className: 'dsh-ssh-row-main' },
        h('div', { className: 'dsh-ssh-row-name' }, host.name),
        h('div', { className: 'dsh-ssh-row-sub' }, `${host.user}@${host.host}:${host.port}`),
        h('div', { className: 'dsh-ssh-row-meta' }, meta)),
      busy ? h('span', { className: 'dsh-ssh-spinner', 'aria-hidden': true }) : null,
      h('div', { className: 'dsh-ssh-row-actions', onClick: event => event.stopPropagation(), onKeyDown: event => event.stopPropagation() },
        h('button', { type: 'button', title: t('test'), 'aria-label': t('test'), onClick: onTest, disabled: busy }, '⌁'),
        h('button', { type: 'button', title: t('edit'), 'aria-label': t('edit'), onClick: onEdit }, '✎'),
        h('button', { type: 'button', title: t('delete'), 'aria-label': t('delete'), onClick: onDelete }, '🗑')))
    }

    function EditorModal({ t, client, host, onClose, onSaved }) {
      const [form, setForm] = useState(() => formOf(host))
      const [password, setPassword] = useState('')
      const [passphrase, setPassphrase] = useState('')
      const [savePassword, setSavePassword] = useState(host ? host.hasPassword !== false : true)
      const [savePassphrase, setSavePassphrase] = useState(host ? host.hasPassphrase !== false : true)
      const [testing, setTesting] = useState(false)
      const [result, setResult] = useState(null)
      const [error, setError] = useState('')
      const [saving, setSaving] = useState(false)
      const firstField = useRef(null)

      useEffect(() => {
        firstField.current?.focus?.()
        const onKey = event => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])

      function patch(field, value) {
        setForm(current => ({ ...current, [field]: value }))
      }

      function secretPayload(persist) {
        if (form.auth === 'password') {
          return {
            ...password.length > 0 && (persist ? savePassword : true) ? { password } : {},
            ...persist && !savePassword ? { clearPassword: true } : {},
            clearPassphrase: true,
          }
        }
        if (form.auth === 'key') {
          return {
            ...passphrase.length > 0 && (persist ? savePassphrase : true) ? { passphrase } : {},
            ...persist && !savePassphrase ? { clearPassphrase: true } : {},
            clearPassword: true,
          }
        }
        return { clearPassword: true, clearPassphrase: true }
      }

      function draft() {
        return {
          id: host ? host.id : undefined,
          name: form.name,
          host: form.host,
          port: Number(form.port),
          user: form.user,
          auth: form.auth,
          keyPath: form.keyPath,
          proxyJump: form.proxyJump,
          extraArgs: form.extraArgs,
          keepAlive: form.keepAlive,
        }
      }

      async function runTest() {
        setTesting(true)
        setResult(null)
        setError('')
        try {
          const outcome = await client.test({ host: draft() }, secretPayload(false))
          setResult(outcome)
          if (!outcome.ok) setError(outcome.message)
        } catch (failure) {
          setError(failure.message)
        } finally {
          setTesting(false)
        }
      }

      async function submit(event) {
        event.preventDefault()
        setSaving(true)
        setError('')
        try {
          await client.save(draft(), secretPayload(true))
          await onSaved()
        } catch (failure) {
          setError(failure.message)
        } finally {
          setSaving(false)
        }
      }

      const resultLine = result === null ? null
        : result.ok
          ? h('div', { className: 'dsh-ssh-test-result ok' },
            h('div', null, `✓ ${t('reachable')} · ${result.latencyMs}ms`),
            result.remote ? h('div', { className: 'dsh-ssh-test-detail' }, `${result.remote.user} · ${result.remote.system}`) : null,
            result.fingerprint ? h('div', { className: 'dsh-ssh-test-detail' }, `${t('fingerprint')}: ${result.fingerprint}`) : null,
            result.authenticated === false ? h('div', { className: 'dsh-ssh-test-detail' }, t('authSkipped')) : null)
          : h('div', { className: 'dsh-ssh-test-result bad' }, `✗ ${result.message}`)

      return h('div', { className: 'dsh-ssh-backdrop', onMouseDown: event => { if (event.target === event.currentTarget) onClose() } },
        h('form', { className: 'dsh-ssh-modal', role: 'dialog', 'aria-modal': 'true', onSubmit: submit },
          h('div', { className: 'dsh-ssh-modal-head' },
            h('span', null, host ? t('editTitle') : t('addTitle')),
            h('button', { type: 'button', className: 'dsh-ssh-icon', onClick: onClose, 'aria-label': t('close') }, '×')),
          h('div', { className: 'dsh-ssh-modal-body' },
            field(t('name'), h('input', {
              ref: firstField, className: 'dsh-ssh-input', value: form.name, required: true,
              placeholder: t('namePlaceholder'), onChange: event => patch('name', event.target.value),
            })),
            h('div', { className: 'dsh-ssh-grid' },
              field(t('host'), h('input', {
                className: 'dsh-ssh-input', value: form.host, required: true,
                placeholder: t('hostPlaceholder'), onChange: event => patch('host', event.target.value),
              })),
              field(t('port'), h('input', {
                className: 'dsh-ssh-input', value: form.port, inputMode: 'numeric',
                onChange: event => patch('port', event.target.value.replace(/[^0-9]/g, '')),
              }), 'dsh-ssh-port')),
            field(t('user'), h('input', {
              className: 'dsh-ssh-input', value: form.user, required: true,
              onChange: event => patch('user', event.target.value),
            })),
            field(t('auth'), h('select', {
              className: 'dsh-ssh-input', value: form.auth,
              onChange: event => patch('auth', event.target.value),
            },
            h('option', { value: 'password' }, t('authPassword')),
            h('option', { value: 'key' }, t('authKey')),
            h('option', { value: 'agent' }, t('authAgent')))),
            form.auth === 'password' ? field(t('password'), h('div', null,
              h('input', {
                className: 'dsh-ssh-input', type: 'password', value: password,
                placeholder: host && host.hasPassword ? '••••••••' : '',
                onChange: event => setPassword(event.target.value),
              }),
              h('label', { className: 'dsh-ssh-check' },
                h('input', { type: 'checkbox', checked: savePassword, onChange: event => setSavePassword(event.target.checked) }),
                h('span', null, t('savePassword'))),
              host && host.hasPassword ? h('div', { className: 'dsh-ssh-hint' }, t('editPasswordHint')) : null)) : null,
            form.auth === 'key' ? h('div', null,
              field(t('keyPath'), h('input', {
                className: 'dsh-ssh-input', value: form.keyPath, placeholder: t('keyPathHint'),
                onChange: event => patch('keyPath', event.target.value),
              })),
              field(t('passphrase'), h('div', null,
                h('input', {
                  className: 'dsh-ssh-input', type: 'password', value: passphrase,
                  placeholder: host && host.hasPassphrase ? '••••••••' : '',
                  onChange: event => setPassphrase(event.target.value),
                }),
                h('label', { className: 'dsh-ssh-check' },
                  h('input', { type: 'checkbox', checked: savePassphrase, onChange: event => setSavePassphrase(event.target.checked) }),
                  h('span', null, t('savePassphrase')))))) : null,
            h('details', { className: 'dsh-ssh-advanced' },
              h('summary', null, t('advanced')),
              field(t('proxyJump'), h('input', {
                className: 'dsh-ssh-input', value: form.proxyJump, placeholder: t('proxyJumpHint'),
                onChange: event => patch('proxyJump', event.target.value),
              })),
              field(t('extraArgs'), h('input', {
                className: 'dsh-ssh-input', value: form.extraArgs, placeholder: t('extraArgsHint'),
                onChange: event => patch('extraArgs', event.target.value),
              })),
              h('label', { className: 'dsh-ssh-check' },
                h('input', { type: 'checkbox', checked: form.keepAlive, onChange: event => patch('keepAlive', event.target.checked) }),
                h('span', null, t('keepAlive')))),
            resultLine,
            error ? h('div', { className: 'dsh-ssh-form-error' }, error) : null),
          h('div', { className: 'dsh-ssh-modal-foot' },
            h('button', { type: 'button', className: 'dsh-ssh-secondary', onClick: () => { void runTest() }, disabled: testing || saving }, testing ? t('testing') : t('test')),
            h('div', { className: 'dsh-ssh-spacer' }),
            h('button', { type: 'button', className: 'dsh-ssh-secondary', onClick: onClose, disabled: saving }, t('cancel')),
            h('button', { type: 'submit', className: 'dsh-ssh-primary', disabled: saving || testing }, saving ? t('saving') : t('save')))))
    }

    function ImportModal({ t, client, onClose, onImported }) {
      const [state, setState] = useState({ loading: true, hosts: [], selected: new Set(), error: '' })
      useEffect(() => {
        const onKey = event => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        client.sshConfig().then(data => {
          const hosts = Array.isArray(data.hosts) ? data.hosts : []
          setState({ loading: false, hosts, selected: new Set(hosts.map(host => host.alias)), error: '' })
        }).catch(failure => setState({ loading: false, hosts: [], selected: new Set(), error: failure.message }))
        return () => window.removeEventListener('keydown', onKey)
      }, [])

      function toggle(alias) {
        setState(current => {
          const selected = new Set(current.selected)
          if (selected.has(alias)) selected.delete(alias)
          else selected.add(alias)
          return { ...current, selected }
        })
      }

      async function submit() {
        try {
          const result = await client.importHosts([...state.selected])
          await onImported(result.imported ?? 0)
        } catch (failure) {
          setState(current => ({ ...current, error: failure.message }))
        }
      }

      return h('div', { className: 'dsh-ssh-backdrop', onMouseDown: event => { if (event.target === event.currentTarget) onClose() } },
        h('div', { className: 'dsh-ssh-modal', role: 'dialog', 'aria-modal': 'true' },
          h('div', { className: 'dsh-ssh-modal-head' },
            h('span', null, t('importTitle')),
            h('button', { type: 'button', className: 'dsh-ssh-icon', onClick: onClose, 'aria-label': t('close') }, '×')),
          h('div', { className: 'dsh-ssh-modal-body' },
            state.loading ? h('div', { className: 'dsh-ssh-hint' }, '…') : null,
            !state.loading && state.hosts.length === 0 ? h('div', { className: 'dsh-ssh-hint' }, state.error || t('importEmpty')) : null,
            state.hosts.map(host => h('label', { key: host.alias, className: 'dsh-ssh-import-row' },
              h('input', { type: 'checkbox', checked: state.selected.has(host.alias), onChange: () => toggle(host.alias) }),
              h('span', { className: 'dsh-ssh-import-name' }, host.alias),
              h('span', { className: 'dsh-ssh-import-meta' }, `${host.user || '?'}@${host.host}:${host.port}`))),
            state.error && state.hosts.length > 0 ? h('div', { className: 'dsh-ssh-form-error' }, state.error) : null),
          h('div', { className: 'dsh-ssh-modal-foot' },
            h('div', { className: 'dsh-ssh-spacer' }),
            h('button', { type: 'button', className: 'dsh-ssh-secondary', onClick: onClose }, t('cancel')),
            h('button', { type: 'button', className: 'dsh-ssh-primary', onClick: () => { void submit() }, disabled: state.selected.size === 0 }, t('importAction')))))
    }

    function ConfirmDialog({ t, host, onCancel, onConfirm }) {
      return h('div', { className: 'dsh-ssh-backdrop' },
        h('div', { className: 'dsh-ssh-modal small', role: 'dialog', 'aria-modal': 'true' },
          h('div', { className: 'dsh-ssh-modal-head' }, h('span', null, t('confirmDeleteTitle'))),
          h('div', { className: 'dsh-ssh-modal-body' },
            h('div', { className: 'dsh-ssh-confirm-name' }, host.name),
            h('div', { className: 'dsh-ssh-hint' }, t('confirmDeleteBody'))),
          h('div', { className: 'dsh-ssh-modal-foot' },
            h('div', { className: 'dsh-ssh-spacer' }),
            h('button', { type: 'button', className: 'dsh-ssh-secondary', onClick: onCancel }, t('cancel')),
            h('button', { type: 'button', className: 'dsh-ssh-danger', onClick: onConfirm }, t('confirm')))))
    }

    function field(label, control, extraClass) {
      return h('div', { className: 'dsh-ssh-field' + (extraClass ? ' ' + extraClass : '') },
        h('span', { className: 'dsh-ssh-label' }, label),
        control)
    }

    const CSS = `
.dsh-ssh-page{position:relative;display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.45}
.dsh-ssh-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:none}
.dsh-ssh-head-title{display:flex;align-items:center;gap:7px;font-weight:600;flex:1;min-width:0}
.dsh-ssh-head-title svg{color:var(--dsw-alias-brand-primary);flex:none}
.dsh-ssh-head-actions{display:flex;align-items:center;gap:6px}
.dsh-ssh-body{flex:1;min-height:0;overflow:auto;padding:8px}
.dsh-ssh-list{display:flex;flex-direction:column;gap:4px}
.dsh-ssh-row{display:flex;align-items:flex-start;gap:8px;padding:8px 9px;border-radius:8px;cursor:pointer;transition:background .12s ease}
.dsh-ssh-row:hover{background:var(--dsw-alias-bg-layer-1)}
.dsh-ssh-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dsh-ssh-dot{width:8px;height:8px;border-radius:50%;margin-top:5px;flex:none;background:var(--dsw-alias-state-idle-primary)}
.dsh-ssh-dot.ok{background:var(--dsw-alias-state-success-primary)}
.dsh-ssh-dot.bad{background:var(--dsw-alias-state-error-primary)}
.dsh-ssh-row-main{flex:1;min-width:0}
.dsh-ssh-row-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-ssh-row-sub{color:var(--dsw-alias-label-secondary);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-ssh-row-meta{color:var(--dsw-alias-label-secondary);font-size:11.5px;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-ssh-row-actions{display:flex;gap:2px;opacity:0;transition:opacity .12s ease}
.dsh-ssh-row:hover .dsh-ssh-row-actions,.dsh-ssh-row:focus-within .dsh-ssh-row-actions{opacity:1}
@media (hover:none){.dsh-ssh-row-actions{opacity:1}}
.dsh-ssh-row-actions button,.dsh-ssh-icon{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:13px;padding:0 4px}
.dsh-ssh-row-actions button:hover,.dsh-ssh-icon:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsh-ssh-spinner{width:12px;height:12px;margin-top:5px;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:dsh-ssh-spin .8s linear infinite;flex:none}
@keyframes dsh-ssh-spin{to{transform:rotate(360deg)}}
.dsh-ssh-banner{margin:6px 8px 0;padding:6px 9px;border-radius:6px;font-size:12px}
.dsh-ssh-banner.error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);color:var(--dsw-alias-state-error-primary)}
.dsh-ssh-banner.ok{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);color:var(--dsw-alias-state-success-primary)}
.dsh-ssh-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:8px;padding:28px 14px;color:var(--dsw-alias-label-secondary)}
.dsh-ssh-empty svg{color:var(--dsw-alias-brand-primary);opacity:.85}
.dsh-ssh-empty-title{font-weight:600;color:var(--dsw-alias-label-primary)}
.dsh-ssh-empty-body{font-size:12px;max-width:260px}
.dsh-ssh-empty-actions{display:flex;gap:6px;margin-top:4px}
.dsh-ssh-footer{padding:8px 4px 4px;display:flex;justify-content:center}
.dsh-ssh-link{border:0;background:transparent;color:var(--dsw-alias-brand-primary);cursor:pointer;font-size:12px;padding:4px 6px;border-radius:6px}
.dsh-ssh-link:hover{background:var(--dsw-alias-bg-layer-1)}
.dsh-ssh-primary,.dsh-ssh-secondary,.dsh-ssh-danger{border:1px solid transparent;border-radius:7px;padding:5px 11px;font-size:12px;cursor:pointer;white-space:nowrap}
.dsh-ssh-primary{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:600}
.dsh-ssh-primary:hover{filter:brightness(1.05)}
.dsh-ssh-secondary{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary)}
.dsh-ssh-secondary:hover{background:var(--dsw-alias-bg-layer-2)}
.dsh-ssh-danger{background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base);font-weight:600}
.dsh-ssh-primary:disabled,.dsh-ssh-secondary:disabled,.dsh-ssh-danger:disabled{opacity:.55;cursor:default}
.dsh-ssh-primary:focus-visible,.dsh-ssh-secondary:focus-visible,.dsh-ssh-danger:focus-visible,.dsh-ssh-link:focus-visible,.dsh-ssh-row-actions button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-ssh-backdrop{position:absolute;inset:0;z-index:20;display:flex;align-items:flex-start;justify-content:center;background:color-mix(in srgb,#000 38%,transparent);padding:18px 10px;overflow:auto}
.dsh-ssh-modal{width:100%;max-width:460px;max-height:calc(100% - 12px);display:flex;flex-direction:column;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 12px 40px color-mix(in srgb,#000 30%,transparent)}
.dsh-ssh-modal.small{max-width:340px}
.dsh-ssh-modal-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);font-weight:600;flex:none}
.dsh-ssh-modal-body{padding:10px 12px;overflow:auto;display:flex;flex-direction:column;gap:9px}
.dsh-ssh-modal-foot{display:flex;align-items:center;gap:6px;padding:9px 12px;border-top:1px solid var(--dsw-alias-border-l1);flex:none}
.dsh-ssh-spacer{flex:1}
.dsh-ssh-field{display:flex;flex-direction:column;gap:4px}
.dsh-ssh-grid{display:grid;grid-template-columns:1fr 88px;gap:8px}
.dsh-ssh-label{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsh-ssh-input{width:100%;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:7px;padding:6px 8px;font-size:12.5px;outline:none}
.dsh-ssh-input:focus{border-color:var(--dsw-alias-brand-primary)}
.dsh-ssh-check{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer;margin-top:3px}
.dsh-ssh-check input{accent-color:var(--dsw-alias-brand-primary)}
.dsh-ssh-hint{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dsh-ssh-advanced{border-top:1px dashed var(--dsw-alias-border-l1);padding-top:7px;display:flex;flex-direction:column;gap:8px}
.dsh-ssh-advanced summary{cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:12px}
.dsh-ssh-test-result{border-radius:7px;padding:7px 9px;font-size:12px;display:flex;flex-direction:column;gap:2px}
.dsh-ssh-test-result.ok{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);color:var(--dsw-alias-state-success-primary)}
.dsh-ssh-test-result.bad{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);color:var(--dsw-alias-state-error-primary)}
.dsh-ssh-test-detail{font-size:11.5px;color:var(--dsw-alias-label-secondary);word-break:break-all}
.dsh-ssh-form-error{font-size:12px;color:var(--dsw-alias-state-error-primary)}
.dsh-ssh-import-row{display:flex;align-items:center;gap:8px;padding:5px 4px;border-radius:6px;cursor:pointer}
.dsh-ssh-import-row:hover{background:var(--dsw-alias-bg-layer-1)}
.dsh-ssh-import-row input{accent-color:var(--dsw-alias-brand-primary)}
.dsh-ssh-import-name{font-weight:600;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-ssh-import-meta{color:var(--dsw-alias-label-secondary);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%}
.dsh-ssh-confirm-name{font-weight:600}
.dsh-ssh-skeleton{display:flex;flex-direction:column;gap:6px;padding:9px}
.dsh-ssh-skeleton-line{height:10px;width:55%;border-radius:4px;background:var(--dsw-alias-bg-layer-2);animation:dsh-ssh-pulse 1.2s ease-in-out infinite}
.dsh-ssh-skeleton-line.wide{width:75%}
@keyframes dsh-ssh-pulse{50%{opacity:.5}}
`

    function apply(ctx) {
      const stored = { zh, en }
      ctx.effect(() => ctx.locale.register(NS, stored), 'ssh-terminal: locale')
      const t = ctx.locale.bind(NS)
      const client = createClient(ctx, t)
      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: PLUGIN_ID,
        kind: 'ssh',
        title: () => t('tabTitle'),
        guide: [{
          id: 'hosts',
          order: 45,
          title: () => t('title'),
          description: () => t('guideDescription'),
          icon: ServerGlyph,
        }],
      }), 'ssh-terminal: tab type')
      ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: PLUGIN_ID,
        locale: NS,
        inject: sessionId => ({ client, sessionId, t }),
      }, HostsPage)), 'ssh-terminal: page')
    }

    return {
      inject: ['sidebarRight', 'sidebarRightTabs', 'slots', 'locale', 'webTerminals'],
      apply,
    }
  },
})
