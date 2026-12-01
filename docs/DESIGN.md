# SSH Terminal Plugin · Product and Interaction Design

> Status: implemented in 0.3.0 as Plan A (launch-only targets); see §14.
> Date: 2026-11-30
> Plugin working name: `dsh-ssh-hosts` (sidebar page name `SSH`)
> Target DSH: 0.2.2-rc.2 (right-sidebar terminal already built in)

---

## 0. One-Liner and Entry Points

Put "configuring SSH hosts" and "opening a remote terminal" into the right sidebar: **manage and connect in one place (the SSH page), and what opens is a native terminal**. The new-terminal shell menu stays local-shell-only.

Two entry points, ordered by frequency of use:

| Entry | Location | Purpose |
|---|---|---|
| Main entry | New `SSH` page in the right sidebar | Manage hosts, test, import, connect |
| Discovery entry | The `SSH 主机` ("SSH Hosts") card in the right sidebar guide | Tells the user after first install that this capability exists |

No standalone page, no new window, no leaving DSH, and no SSH entry in the terminal shell menu.

---

## 1. Product Positioning

### 1.1 Problem

- The DSH right-sidebar terminal only starts a local shell; connecting to a VPS requires opening a local terminal first and typing `ssh …`, repeating the password, port, and jump host every time.
- Once there are many machines, commands, ports, and usernames are scattered across memory, notes, and `~/.ssh/config`, and there is no unified "servers" view.
- The existing solution (`dsh-remote`) centers on "remote workspaces" and installs a whole image/SFTP/toolchain stack, which is too heavy when all you want is one remote terminal.

### 1.2 Users

- Owns 1–20 VPS / cloud hosts and regularly logs in to check services, change configuration, and run commands.
- Already works in DSH and does not want to switch to another terminal app for a single login.
- Accepts password or key authentication; can edit sshd configuration by themselves.

### 1.3 Goals

1. Any SSH host (nothing hardcoded), supporting passwords, private keys, ssh-agent, and jump hosts.
2. Add once, then enter a remote shell from the SSH page with one click; vim / htop / tmux / colors / window size all work.
3. Creating, editing, and deleting hosts, testing, and importing `~/.ssh/config` all happen inside DSH, **with no restart required**.
4. Passwords are saved by default (a 0600 file on the local machine); you can also choose not to save them and type them in the terminal each time.
5. Failures have a clear cause (DNS, port, authentication, fingerprint, terminal quota) and can be retried.

### 1.4 Non-Goals (explicitly out of scope for v1)

- Remote workspaces / SFTP sync / file browsing (that is `dsh-remote`'s domain).
- Port forwarding and a visual multi-hop proxy editor (only the raw `ProxyJump` string and extra ssh arguments are accepted).
- Agent tools (`ssh_exec` and the like) — to be re-evaluated in v3.
- Split-pane terminals, automatic reconnect after a disconnect, session recording, in-terminal file transfer.
- Modifying the DSH terminal component itself.

### 1.5 Design Principles

1. **Manage in one place, connect in one place**: the SSH page handles both configuration and daily use.
2. **Native reuse**: terminal UI, theme, font size, scrolling, resize, and reconnect all use DSH's built-in capabilities; no duplicate xterm is built.
3. **Progressive disclosure**: manual add needs only 4 fields (name / host / port / user + authentication); advanced items are collapsed.
4. **Secure by default**: by default the password is typed in the terminal only once; `保存密码` ("Save password") is an explicit checkbox; keys are preferred.
5. **Explainable failures**: every error carries a cause and a next step, so the user never has to guess.

---

## 2. Information Architecture

```
Right Sidebar
├─ SSH page (tab type ssh, one per Session)
│  ├─ Top toolbar: title / search / add / refresh
│  ├─ Recent connections (≤3, optional)
│  ├─ Host list (row = one host)
│  └─ Empty state: add / import from ~/.ssh/config
├─ Terminal tab (type terminal, DSH native)
│  └─ Opened with { shellPath: <this plugin's launcher> }, titled SSH · <host>
└─ guide (when the right sidebar is empty)
   ├─ SSH Hosts card (this plugin)
   └─ New terminal card (native; shell menu lists local shells only)
```

### 2.1 SSH Page

- One page per Session (`multiple: false`); host data is shared globally at the Host level.
- Narrow-column first: row height 48px with two lines of text; actions collapse into the `⋯` menu at the end of the row.
- Search appears only when there are more than 6 hosts.
- No automatic polling; when the page is entered, run one lightweight TCP probe against hosts that have never been tested (concurrency 2, timeout 8s).
- The loading state uses a 2–3 line skeleton to avoid blank flicker; failures show a retryable error bar.
- Rows support the keyboard: `Tab` to focus, `Enter` to connect, and the `⋯` menu is keyboard-operable.

### 2.2 Terminal Integration

- SSH hosts are **launch-only targets**, never shell-menu choices. The Host registers each launcher in the controller's hidden target list (`launchCandidates`); the new-terminal menu discovers only `shellCandidates`.
- The tab title comes from the launcher file name (`SSH · <主机名>`), which is also what the native terminal shows.
- The remembered shell preference (`dsh.terminal.shell`) records only local shell choices. Opening an SSH tab never changes it.
- A DSH without `launchCandidates` still resolves the launcher through `shellCandidates`; the Client compatibility layer hides it from the menu and restores the preference. It is deleted when the Host seam is available everywhere (§14).

---

## 3. Interface

### 3.1 Empty State

```
┌ SSH ─────────────────────────────────────────────────────────────┐
│                                                                  │
│                         [ server icon ]                          │
│                         No SSH hosts yet                         │
│ After adding a host, click it to connect in a terminal           │
│                                                                  │
│                          [＋ Add host]                           │
│                   [Import from ~/.ssh/config]                    │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

### 3.2 List

```
┌ SSH ─────────────────────  ＋   ⟳ ──┐
│ 🔍 Search hosts…                    │
│ ┌─────────────────────────────────┐ │
│ │ ● Los Angeles Production     ⋯  │ │
│ │  root@203.0.113.10:64234      │ │
│ │  Reachable 12ms · used 10:32    │ │
│ ├─────────────────────────────────┤ │
│ │ ○ Tokyo Test                 ⋯  │ │
│ │  deploy@10.0.0.8:22             │ │
│ │  Untested                       │ │
│ └─────────────────────────────────┘ │
│  ＋ Add host                        │
└─────────────────────────────────────┘
```

- Status dot: green = reachable on the last test, gray = untested, red = failed.
- Row click = connect; `⋯` = edit / test / copy ssh command / delete.
- Delete shows a confirmation: `删除后已打开的终端不受影响` ("deleting does not affect terminals that are already open").

### 3.3 Add / Edit Host (modal, width about 440)

```
┌ Add host ───────────────────────────────────────────────┐
│ Name     [Los Angeles Production]                       │
│ Host     [203.0.113.10]                               │
│ Port     [64234]                                        │
│ Username [root]                                         │
│                                                         │
│ Authentication  ( Password ) ( Private key ) ( Agent )  │
│ Password [••••••••••]  [x] Save password                │
│                                                         │
│ ▸ Advanced                                              │
│     Jump host [user@jump:22]                            │
│     Extra arguments []                                  │
│    [x] Keepalive (ServerAlive)                          │
│                                                         │
│ ✓ Reachable 12ms · root@… · Ubuntu 5.15                 │
│ ────────────────────────────────────────────────────────│
│ [Test connection]                      [Cancel] [Save]  │
└─────────────────────────────────────────────────────────┘
```

Details:

- Switching the authentication method shows only the relevant fields; next to the password field there is a hint: `不保存时，每次在终端输入` ("if not saved, you will be prompted in the terminal each time").
- The test button validates locally first, then runs the Host test; the result is shown inline and does not interrupt the form.
- The fingerprint is shown on the second line of the test result (displayed read-only after the first save).
- After saving: close the modal, insert and highlight the host in the list, and update the launch targets (no page refresh needed).

### 3.4 Test Results

```
✓ Reachable · 12ms
  root@203.0.113.10 · Ubuntu 5.15.0-30-generic
  SHA256:AbCd… (recorded)
```

```
✗ Connection timed out (8s)
  Check the port and security group; the host may be blocking the current egress IP
```

```
✗ Authentication failed
  Permission denied (password). Verify the password or switch to a private key
```

### 3.5 Terminal Tab

```
[ SSH · Los Angeles Production ]  [ bash ]  …
root@remote:~# htop
```

- The title comes from the launcher file name; double-click to rename.
- Exactly the same as a local terminal: theme, font size, scrolling, resize, copy/paste, floating/fullscreen.
- The process runs on the Host; refreshing the browser reconnects to the same ssh automatically; it disappears after a Host restart.
- After ssh exits, the tab stays and shows the exit code; click the host on the SSH page to reopen it.

---

## 4. Core Flows

### 4.1 First Use

1. Install the plugin → the `SSH 主机` ("SSH Hosts") card appears in the right sidebar guide, and the `SSH` page can be opened from the tab bar.
2. Open the SSH page → empty state.
3. Click `添加主机` ("Add host") → fill in the 4 fields → (optionally) test → save.
4. The host appears in the list; its tab title will be `SSH · 洛杉矶生产` ("SSH · Los Angeles Production").
5. Click the host row → the terminal tab opens → first host fingerprint confirmation (accept-new, silent) → password prompt → remote shell.
6. From the second time on: click the host row and the terminal opens directly.

> Experience when the password is not stored: enter the password once per new tab; optionally enable `连接复用` ("connection reuse") so later tabs need no input (see 7.6.3).

### 4.2 Adding and Testing

- Form validation on the client side: the name is non-empty and unique, the host is non-empty, the port is 1–65535, and the private key path exists (validated on the Host).
- Test = on the Host side:
  1. TCP connect (`net.connect`, 8s timeout) → latency.
  2. `ssh-keyscan` to fetch the host fingerprint (no verification, display/record only).
  3. Authentication test: for keys/Agent use `BatchMode=yes`; for a saved password use askpass; otherwise only report `端口可达，认证待首次连接验证` ("port reachable; authentication to be verified on the first connection").
  4. Remote `id -un; uname -sr` (when authentication succeeds) → show the username and OS.

### 4.3 Connecting

1. The client requests `launch(hostId)` from the Host: ensure the launcher exists and return `{ launcherPath, title }`.
2. The client calls `ctx.sidebarRight.openTabIn(sessionId, 'terminal', { params: { shellPath } })`.
3. The DSH terminal controller verifies that shellPath is in the discovery list, and the PTY starts the launcher.
4. The launcher `exec ssh …`; ssh's stdio is the PTY.
5. The terminal tab appears, titled with the launcher basename.

Failure branches:

| Case | Behavior |
|---|---|
| Terminal quota full (default 8) | Inline prompt on the SSH page: `终端已达上限，请先关闭其他终端` ("terminal limit reached; close other terminals first") |
| launcher missing / not executable | Opening fails, and the page prompts a retry (the Host regenerates it) |
| `ssh` missing | Banner at the top of the page: `未找到 ssh 客户端` ("ssh client not found") |
| ssh authentication failure | The terminal shows ssh's raw error and the tab exits; the SSH page keeps the host |
| Host fingerprint changed | ssh refuses inside the terminal and suggests cleaning known_hosts |

### 4.4 Edit / Delete / Import

- Edit: the same form; after saving, rewrite the launcher + update the candidate; terminals that are already open are unaffected.
- Delete: after confirmation, delete the host record, launcher, and credential record; remove the candidate.
- Import:
  - Read `~/.ssh/config` and extract only `Host` aliases (skip entries containing `*`/`?`/`!`).
  - For each alias, run `ssh -G <alias>` to fetch the **effective values** (`Include`, `Match`, and defaults are handled automatically), mapping `hostname/user/port/identityfile/proxyjump`.
  - Multi-select import; deduplicate by `host+port+user`, and mark existing ones `已添加` ("already added").
  - Import only reads the file and does not modify `~/.ssh/config`; nothing is written back (snapshot semantics).
- No menu visibility toggle: the SSH page is the only connection entry, so every host stays launchable regardless of any display preference.

### 4.5 Launch Target Lifecycle

```
Plugin load → read hosts.json → generate launcher → register in config.launchCandidates
              (older DSH: shellCandidates fallback + client menu filter)
Host save → rewrite launcher → update if present / append if absent
Host delete → remove target
Plugin uninstall → remove all targets (keep hosts.json and credentials)
```

The target list is independent of any user-facing menu state: there is no per-host
visibility flag, so hiding a host from a menu can never make it unlaunchable.

---

## 5. States, Errors, and Boundaries

### 5.1 State Matrix

| State | SSH page | Terminal |
|---|---|---|
| Never tested | Gray dot + `未测试` ("untested") | — |
| Testing | Inline spinner | — |
| Reachable | Green dot + latency + last time | — |
| Authentication failed | Red dot + cause | — |
| Unreachable | Red dot + cause | — |
| Terminal open | `已打开` ("open") shown at the end of the row | Normal shell |
| ssh exits | Last time updated | Exit code shown; can be reopened |
| Page refresh | Data persists | Reconnects to the same ssh automatically |
| Host restart | Data persists | The tab becomes invalid and must be reopened |

### 5.2 Error Codes (for display on the client)

`E_HOST_INVALID` `E_DUPLICATE_NAME` `E_SECRET_UNWRITABLE` `E_SSH_MISSING` `E_LAUNCHER_WRITE` `E_CONNECT_TIMEOUT` `E_AUTH_FAILED` `E_HOSTKEY` `E_MAX_TERMINALS` `E_STORE_CORRUPT`

Principle: error messages carry a "cause + suggested action" and never expose password or key contents.

### 5.3 Boundaries

- Terminals belong to a Session: switching sessions does not show another session's SSH terminal.
- The per-Session terminal limit defaults to 8 (DSH configuration).
- No idle-reclamation risk: while the tab is open, the window holding it keeps the process alive; it ends only when the tab is closed.
- Browser refresh / switching windows: re-attach, without reconnecting ssh.
- Multiple windows: the most recently connected window takes over input (native DSH behavior).

---

## 6. Security Model

### 6.1 Access Boundary

- The SSH page and the `/api/ssh-terminal/*` routes go through DSH's authentication channel (same origin + session cookie), in the same security domain as the DSH page.
- **Risk statement**: if the DSH page is exposed to the public internet, anyone who gets the page can open a root terminal. Before long-term use, complete `vps/ssh-hardening.md` (keys, password login disabled, fail2ban, non-root).
- Terminal processes run as the Host's runtime user (the Host runtime user) and are unrelated to the Agent sandbox.

### 6.2 Credentials

- **Passwords are saved by default**: the `保存密码` ("Save password") checkbox in the form is checked by default; leaving it empty writes nothing.
- Passwords / private key passphrases are stored in `$DSH_HOME/ssh-terminal/secrets.json` (directory 0700, file 0600) and managed by the plugin itself.
- The interface only shows "saved / not saved" and never echoes them; deleting a host deletes the corresponding record.
- Once saved, the launcher sets `SSH_ASKPASS=<helper>`, `SSH_ASKPASS_REQUIRE=force`, `DSH_SSH_TERM_HOST_ID=<id>`, and `NumberOfPasswordPrompts=1`; ssh calls the local helper directly.
- The helper is `bin/askpass.cjs`, generated by the plugin: it distinguishes password / passphrase by the prompt, reads `secrets.json`, and outputs only the value for the corresponding host. **No HTTP bridge, no token, no network port**.
- When the `保存密码` ("Save password") checkbox is cleared (or the field emptied), the host's record is deleted, the launcher no longer sets askpass, and ssh prompts for input in the PTY.
- `ctx.credentials` is not used: askpass is a separate process and cannot read the Host's Context; a 0600 file has the same protection boundary as DSH's credential files, and the design has one fewer layer of attack surface (the original approach is the rejected item in 7.10).

### 6.3 Host Keys

- v1: `StrictHostKeyChecking=accept-new`, recorded automatically to `~/.ssh/known_hosts` on first use; the test result shows the fingerprint for manual verification.
- On a change, ssh refuses and prints a message; the documentation suggests `ssh-keygen -R`.
- v2: persist the fingerprint obtained from testing in the host record, and have the launcher use a plugin-maintained known_hosts (strict verification).

### 6.4 Command Construction

- The launcher is generated by the Host from a template; all fields are joined as an argv array and never interpreted by a shell.
- `额外参数` ("Extra arguments") are split on whitespace into argv, rejecting newlines and NUL; advanced users bear the risk of `ProxyCommand` themselves.
- The file name (launcher) is sanitized by whitelist: `/` and control characters removed, length capped at 120, and a sequence number appended on name collisions.

---

## 7. Technical Design

### 7.1 Architecture

```
Browser (Client plugin)                        Host (plugin)
┌────────────────────────────┐   fetch /api    ┌────────────────────────────────┐
│ SSH page (tab type ssh)    │ ──────────────▶ │ Routes: hosts / test / import  │
│  · List / Form / Test      │                 │  · HostStore (JSON 0600)       │
│  · openTabIn('terminal')   │                 │  · LauncherFactory             │
│ Terminal tab (DSH native)  │                 │  · LaunchTargets (hidden)      │
│  · xterm.js / PTY stream   │                 │  · ProbeService                │
└────────────────────────────┘                 │  · ctx.credentials             │
                                               └────────────────┬───────────────┘
                                                                │ spawn PTY
                                                           launcher → ssh
```

### 7.2 File Layout

```
dsh-ssh-hosts/
├─ package.json           dsh.bundle.patch + dsh.client
├─ cordis.patch.yml       insert: ssh-terminal line
├─ index.js               Host: routes, services, tools (v3)
├─ client.js              Client: tab/guide/slot registration
├─ icon.svg
├─ locale/{zh,en}.json
├─ docs/DETAIL.md
├─ src/host/{store,launcher,launch-targets,probe,sshconfig,api}.js
├─ src/client/{page,form,modal,rows}.js
└─ test/*.test.js

Runtime files (Host):
$DSH_HOME/ssh-terminal/
├─ hosts.json             0600, host metadata
├─ bin/<label>            launcher, 0755
├─ bin/askpass-helper     node script, 0755
└─ askpass.json           0600, {url, token}
```

> Local installation uses `plugin_manager install_bundle` (a linked directory); the profile is not hand-written.

### 7.3 Host Modules

**HostStore**: reads and writes `hosts.json` with atomic writes (temporary file + rename) and schema validation; when the file is corrupt, the original is preserved and `E_STORE_CORRUPT` is reported.

**LauncherFactory**: generates a script per host (see 7.6.1). After generation it applies `chmod 755`; the file name is the terminal tab title.

**LaunchTargets**:
- `ctx.get('terminalController')` → `config.launchCandidates` when present, else `config.shellCandidates`.
- Appends absolute paths; on uninstall/delete it removes them via splice; if no candidate array is exposed, it calls `logger.warn` and degrades (the page still works, but terminals cannot launch).
- Note: `discoverShells` always appends `-i` to candidates, so the launcher must ignore `"$@"`.

**ProbeService**:
- TCP: `net.connect({host, port})`, 8s timeout, records the elapsed time.
- Fingerprint: `ssh-keyscan -p port host`, takes `SHA256:…` from the first line.
- Authentication: `ssh -o BatchMode=yes -o ConnectTimeout=8 host 'id -un; uname -sr'`; password hosts use the askpass helper's environment.
- Tests do not write to known_hosts (v1).

**ImportService**: parses the `Host` blocks of `~/.ssh/config` (supporting `HostName/User/Port/IdentityFile/ProxyJump`), and skips entries containing `*`/`?`/`!`.

**Routes** (`ctx.connection.fetch.register`, prefix `/api/ssh-terminal/`, JSON, body ≤ 64 KiB):

| Method | Path | Purpose |
|---|---|---|
| GET | `/hosts` | List (no secrets) |
| POST | `/hosts/save` | Create/update (a secret may be included; secrets are write-only) |
| POST | `/hosts/delete` | Delete (including the credential record, launcher, and candidate) |
| POST | `/hosts/test` | Test (a saved id or temporary form values) |
| GET | `/ssh-config` | Parse preview |
| POST | `/hosts/import` | Bulk import |
| POST | `/launch` | Ensure the launcher exists and return its path |
| POST | `/secret` | For askpass, Bearer token, returns the password of a single host |
| GET | `/health` | Whether ssh exists and the directory is writable |

### 7.4 Client Modules

- Register the tab type:
  ```ts
  ctx.sidebarRightTabs.register({ id: 'dsh-ssh-hosts', kind: 'ssh', multiple: false, title: () => t('title'),
    guide: [{ id: 'ssh-hosts', order: 30, title: () => t('guide.title'), description: () => t('guide.description'), icon }] })
  ```
- Register the body / title / guide entry into `sidebar.right.pane.tab`, `sidebar.right.pane.tab.title`, and `sidebar.right.tab.guide.entry`.
- Page component:
  - On mount, `GET /api/ssh-terminal/hosts`; local derived state.
  - Row click → `POST /launch` → `ctx.sidebarRight.openTabIn(props.sessionId, 'terminal', { params: { shellPath } })`.
  - Form submit → `POST /hosts/save` → refetch the list.
  - Delete / import likewise.
- Styling: only `--dsw-alias-*` theme tokens; controls replicate the Modal/Button/Input structure of `dsh-client-ui-primitives` (no import; implemented per DSH practice).
- Copy: locale `zh/en`, bound via `ctx.locale`.

### 7.5 Data Model

```ts
interface HostRecord {
  id: string                  // random slug
  name: string                // display name, unique
  host: string
  port: number                // 1–65535
  user: string
  auth: 'password' | 'key' | 'agent'
  keyPath?: string            // auth=key
  proxyJump?: string
  extraArgs?: string[]
  keepAlive: boolean          // default true
  saveSecret: boolean         // default false
  createdAt: number
  lastUsedAt?: number
  lastTest?: { at: number; ok: boolean; latencyMs?: number; error?: string; fingerprint?: string; remote?: string }
}

interface HostView extends Omit<HostRecord, 'saveSecret'> {
  hasSecret: boolean          // exposes existence only
}
```

### 7.6 Generated Artifacts

#### 7.6.1 launcher

```sh
#!/bin/sh
# Generated by dsh-ssh-hosts. Arguments are deliberately ignored:
# the terminal controller appends "-i" to every shell candidate.
exec '/usr/bin/ssh' \
  -p 64234 \
  -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
  -o StrictHostKeyChecking=accept-new \
  -o ConnectTimeout=10 \
  'root@203.0.113.10'
```

When a password is saved, the following is appended:

```sh
export SSH_ASKPASS='$DSH_HOME/ssh-terminal/bin/askpass-helper'
export SSH_ASKPASS_REQUIRE=force
export DSH_SSH_HOST_ID='h-1a2b3c'
export DSH_SSH_TERM_DIR='$DSH_HOME/ssh-terminal'
exec '/usr/bin/ssh' -o NumberOfPasswordPrompts=1 …
```

#### 7.6.2 askpass Helper

- `bin/askpass`: a thin `#!/bin/sh` wrapper that execs the absolute-path node plus `askpass.cjs` (the node path is fixed at generation time and does not depend on PATH).
- `bin/askpass.cjs`: reads `$DSH_HOME/ssh-terminal/secrets.json` and looks up the record by `DSH_SSH_TERM_HOST_ID`; if the prompt contains `passphrase` it returns the passphrase, otherwise the password.
- On failure it exits silently with a non-zero status, and ssh reports `Permission denied`; there is no retry (`NumberOfPasswordPrompts=1`).
- File permissions: directory 0700, `secrets.json` / helper 0600 or 0700; nothing is written to logs, argv, or environment variables.

#### 7.6.3 Connection Reuse (Optional)

- Off by default via `reuse: false`.
- When enabled, the launcher appends `-o ControlMaster=auto -o ControlPath=$DSH_HOME/ssh-terminal/cm/%C -o ControlPersist=10m`.
- The first tab prompts for the password and later tabs reuse the master; uninstalling the plugin cleans up the socket.
- Trade-off: the connection stays up for 10 minutes after the tab is closed (unlike the DSH intuition that "closing a tab kills the process"), so it is off by default.

### 7.7 Verified APIs (this machine, 0.2.2-rc.2)

| Capability | Fact | Source |
|---|---|---|
| Terminal tab type | `dsh-client-ui-sidebar-terminal` is already active in the live client | `cordis_inspect_query` client Slots |
| Opening a terminal with a specified shell | `SidebarRightTabParamsMap['terminal'] = { terminalId } \| { shellPath }` | terminal `src/client/face.ts` |
| Opening a tab from a plugin | `ctx.sidebarRight.openTabIn(sessionId, kind, { params })` | sidebar-right `src/client/service.ts` |
| Terminal title | `info.title = shell.name` (candidate → basename) | terminal-controller `src/index.ts:444` |
| Candidate arguments | `discoverShells` always passes `-i` to candidates | terminal-controller `src/shells.ts` |
| Launch-only targets | `terminalController.config.launchCandidates` (Plan A seam); falls back to the live `shellCandidates` array on older DSH | terminal-controller source; §14 |
| Host routes | `ctx.connection.fetch.register({ path, methods, requestBody, fetch })` | `@local/task-board` `src/host/api.js` |
| Credentials (deprecated) | `ctx.credentials` records were evaluated; a separate askpass process cannot read the Host Context, so the plugin manages its own 0600 file instead | `@deepseek-ai/dsh-credentials` README |
| Terminal limit | 8 per Session by default | terminal-controller Config |

### 7.8 Multiple Tabs and Title Semantics

- The terminal tab type is registered with `multiple: true`: each host click creates a new tab (no dedupe), and the same host can be opened several times.
- Each tab's title = the selected item's `shell.name` = the launcher file name; the **file name is therefore the product copy**, in the uniform format `SSH · <名称>` ("SSH · <name>").
- The SSH page is the only entry: a saved host is launchable immediately, with no menu refresh and no visibility flag. Closing the tab makes DSH terminate the ssh process; the `已打开` ("opened") marker on the SSH page is only a hint and does not own the process.

### 7.9 Implementation Contracts (Module Level)

```ts
// Host
interface HostStore {
  list(): HostRecord[]
  get(id: string): HostRecord | undefined
  save(record: HostRecord, secret?: { password?: string; passphrase?: string }): Promise<void>
  remove(id: string): Promise<void>
  lastTest(id: string, result: ProbeResult): Promise<void>
}

interface LauncherFactory {
  ensure(record: HostRecord, opts: { askpass?: boolean }): Promise<{ path: string; label: string }>
  remove(id: string): Promise<void>
  cleanupOrphans(records: HostRecord[]): Promise<void>
}

interface LaunchTargets {
  attach(controller: object): void
  setAll(paths: string[]): void
  clear(): void
  state(): { attached: boolean; mode: 'launch-candidates' | 'shell-candidates'; size: number }
}

interface ProbeService {
  test(record: HostRecord, secret?: Secret): Promise<ProbeResult>
}

type ProbeResult =
  | { ok: true; latencyMs: number; fingerprint?: string; remote?: string }
  | { ok: false; code: 'timeout' | 'refused' | 'dns' | 'auth' | 'hostkey' | 'unknown'; message: string; latencyMs?: number }
```

```ts
// Client (plain JS + JSDoc, following DSH Client plugin conventions)
interface SSHTerminalClient {
  listHosts(): Promise<HostView[]>
  saveHost(input: HostInput): Promise<HostView>
  deleteHost(id: string): Promise<void>
  testHost(input: HostInput): Promise<ProbeResult>
  importSshConfig(): Promise<SSHConfigHost[]>
  importHosts(ids: string[]): Promise<{ imported: number; skipped: number }>
  launch(id: string): Promise<{ shellPath: string; title: string }>
}
```

Conventions:

- The Host side does not trust client input: name/host/port/user/arguments are all re-validated; secrets are write-only.
- All writes are serialized (one HostStore queue); on failure the old file is preserved.
- Platform: v1 supports POSIX only (Linux/macOS); Windows `.cmd` launchers are deferred (the DSH desktop app does not necessarily have OpenSSH).
- Failures always return `{ ok: false, code, message }`; raw exceptions are never thrown to the browser.

### 7.10 Rejected Approaches

| Option | Reason for rejection |
|---|---|
| Only editing `cordis.patch.yml` to add launchers | It connects, but cannot be "configured": every added host means editing the config, which is error-prone and needs a restart |
| Enabling `dsh-remote` | Feature overload, centered on remote workspaces; a pure-terminal scenario becomes roundabout |
| Client proxies generated by Typert Remote | Requires build-time code generation in DSH, unavailable to third-party plugins |
| iframe web terminal (ttyd etc.) | Violates DSH UI practice: no access to theme/font size/session, plus one more service |
| Modifying the terminal component to add a `重连` ("reconnect") button | Part of DSH itself, beyond the plugin boundary; replaced by reconnecting from the SSH page |
| `ctx.credentials` records + loopback secret bridge | askpass is a separate process and cannot read the Host Context; the bridge adds another port/token surface. Changed to a plugin-managed 0600 file: same protection boundary, smaller attack surface |
| Cramming all 20 hosts into the shell menu | Rejected: SSH hosts are launch-only targets, so the menu stays local-shell-only |
| Directly deleting launchers from `shellCandidates` | Breaks `userLaunch`, which rejects a `shellPath` missing from discovery; the seam or the compatibility layer is required |

---

## 8. Phases

### M1 Core Usability (about 2 days)

- Host: storage, launcher, candidate registration, routes (list/save/delete/launch/test), ssh existence check.
- Client: SSH page (list/empty state/connect), add form (basic fields), delete, i18n skeleton.
- Acceptance: add a host manually → click its row → a remote shell opens.

### M2 Full Management (about 2 days)

- Editing, connection testing (TCP/fingerprint/authentication), importing `~/.ssh/config`, search, recent use, copying the ssh command.
- Password saving + the askpass bridge, credential records, error codes and copy.
- Acceptance: the full form flow, no prompt on the second connection after the password is saved, correct imports.

### M3 Polish (about 1–2 days)

- Status dot/last test, narrow-column and dark-theme checks, empty-state illustration, plugin detail page, icon.
- Verification of rollback on plugin uninstall (candidate removal, launcher cleanup).
- The full acceptance checklist passes.

### M4 Optional

- Agent tools `ssh_hosts` / `ssh_exec` (approval-gated).
- Connection reuse, fingerprint pinning, multi-window concurrency hints, audit log.

---

## 9. Acceptance Checklist

1. After installation, a `SSH 主机` ("SSH Hosts") card appears in the guide; opening the SSH page shows the empty state.
2. Add a host (password authentication) → it appears in the list; the new-terminal shell menu shows no SSH entry.
3. Click a host → a new terminal tab → the remote shell is usable; `vim`/`htop` work normally, resize works normally.
4. A second host opened in parallel, the two tabs independent.
5. Edit the name → the list and the next tab title update; already-open terminals are unaffected.
6. Delete a host → it is removed from the list and from the launch targets; already-open terminals keep running.
7. Test connection: the copy for the three outcomes reachable/timeout/authentication failure is correct, and latency and fingerprint are displayed.
8. Import `~/.ssh/config`: Host/User/Port/Key are parsed, duplicates are marked `已添加` ("already added").
9. After the password is saved, the second connection no longer prompts; the password never appears in GET responses, the page, or logs.
10. Refresh the page: terminals reconnect automatically; SSH page data is not lost.
11. Uninstall the plugin: the launch target list returns to its original state; the shell menu was never changed; data is still there after reinstalling.
12. Narrow column (≤380px) and dark theme: no overflow, no contrast problems.
13. No errors in the browser console; the plugin detail page shows a description of the actual functionality.

---

## 10. Risks and Open Questions

| Risk | Impact | Mitigation |
|---|---|---|
| Launcher file name is the tab title | Chinese characters/spaces/duplicate names | Sanitize + uniquify; the file name is the tab title, documented |
| Source of the askpass bridge's loopback address | Password saving unusable | Read it from a runtime service in M2; hardcoding is forbidden |
| No `重连` button inside the terminal tab | Fragmented experience | Reconnect from the SSH page; the tab keeps the exit code |
| DSH upgrades change slots/parameters | Page or terminal launch fails | Pin the peer range; follow up with upgrade guidance |
| root + a public-facing page | Severe security risk | No password stored by default; the documentation strongly advises hardening first |
| Multiple windows opening the same host at once | Two independent ssh connections, confusing input takeover | Documented; optional reuse in v2 |
| `hosts.json` corrupt | List lost | Atomic writes + `.bak` backup + error message |

Open questions:

1. ~~Default for password saving~~: settled as **save by default** (user requirement), can be turned off with a checkbox.
2. ~~Should "the menu shows only the most recent N hosts" be allowed?~~ Settled: SSH hosts are not menu entries; the SSH page is the only connection entry.
3. Should `~/.ssh/config` be the single source of truth (like dsh-remote)? The current design imports a snapshot and does not write back.
4. Whether the Agent tools belong to this product (a v3 decision).

---

## 11. Relationship to dsh-remote

- `dsh-remote` solves "turn the remote into a workspace": mirroring, SFTP, 21 tools, a remote DSH interface.
- This plugin solves "turn the remote into a terminal": light, little configuration, small failure surface.
- The two can coexist: this plugin's hosts and `dsh-remote`'s machines do not affect each other; the same `~/.ssh/config` can be imported by each.
- If the user later needs remote file/workspace capabilities, upgrade to `dsh-remote` and the terminal experience is unchanged.

---

## 12. Interaction Overview (One Pager)

```
Install → guide "SSH Hosts" → SSH page
                       ├─ Add host (4 fields + auth) → Test → Save
                       ├─ Import ~/.ssh/config
                       └─ Click host ──────────┐
                                               ▼
                              Terminal tab (native xterm/PTY)
                                   │ ssh to host
                                   ▼
                              remote shell (vim/htop/tmux)
SSH page · host row ──▶ native terminal tab (title: SSH · hostname)
```


---

## 13. Implementation Record (2026-12-01)

> Historical record of 0.1.0; the entry model in §2.2 and §14 supersedes its terminal-menu shortcut.

- The plugin is implemented and installed: `dsh-ssh-hosts` 0.1.0 (installed as a linked local directory, bundle enabled, `application: applied`).
- Code location: `dsh-ssh-hosts/` (Host routes/storage/launcher/menu/probe + Client SSH page).
- Data directory: `$DSH_HOME/ssh-terminal/`
  - `hosts.json` 0600, `secrets.json` 0600, `bin/<label>` 0755, `bin/askpass*` 0700, `state.json` 0600 (diagnostic snapshot).
- Test host: `vps-example` (`203.0.113.10:64234`, root, password saved).
- Verified:
  1. Unit tests 8/8 pass (model, storage, launcher, menu, `ssh -G` parsing).
  2. Menu candidates are injected into the running terminal controller: `menu.attached=true` in `state.json`, and `candidates` contains `.../bin/SSH · vps-example`.
  3. An end-to-end connection was completed in a real PTY (`script`) with the generated launcher: the password was answered automatically by askpass, the remote reported `root` and `Linux 5.15.0-30-generic`, `htop/vim/tmux` were available, `TERM=xterm-256color`, and it exited normally.
  4. The client slot `dsh-ssh-hosts` is registered as active in the live page.
- Pending user confirmation: opening the `SSH 主机` page in the right sidebar and clicking `vps-example` to open a terminal tab (browser rendering cannot be verified directly by the Agent).
- Known limitations: v1 is POSIX only; no file transfer/port forwarding/Agent tools; passwords are stored in a local 0600 file.

---

## 14. Plan A: launch-only terminal targets (2026-12-01)

### 14.1 Decision

SSH hosts are connections, not shells. The plugin therefore keeps the new-terminal
shell menu local-shell-only and makes the SSH page the single connection entry.
The terminal surface is unchanged: every SSH tab is still a native `terminal` tab
rendered by DSH's `TerminalBody`, opened with an explicit `shellPath`.

### 14.2 Host seam (required DSH change)

The terminal controller must distinguish menu choices from launchable executables:

1. Add `launchCandidates: string[]` (default `[]`) to the terminal controller Config.
2. `@Remote shells()` (the new-terminal menu) discovers only `shellCandidates`.
3. `userLaunch` resolves `request.shellPath` against `shellCandidates` plus
   `launchCandidates`; `agentShell` keeps using `shellCandidates`.
4. `TerminalView.refresh()` calls `rememberShell` only when `this.shellPath` is
   undefined (a menu or default choice). An explicit `shellPath` never rewrites
   `dsh.terminal.shell`.

The plugin detects the seam at runtime: `LaunchTargets` registers into
`config.launchCandidates` when the array exists, and falls back to
`config.shellCandidates` otherwise. `GET /api/ssh-terminal/health` reports the
active mode as `launchMode`.

### 14.3 Client compatibility layer (temporary)

On a DSH without `launchCandidates`, the Client half keeps the target behavior:

- It wraps `webTerminals.launchShells` and removes paths under the plugin's
  `dataDir + '/bin/'` from the returned shell list.
- It heals a `dsh.terminal.shell` value that points at a launcher on load, and
  restores the last local shell after an SSH tab's terminal model leaves the
  loading phase.

The layer is idempotent and becomes a no-op once the controller stops offering
launchers as shells.

### 14.4 Invariants

- The shell menu never contains `SSH · *`.
- The plain new-terminal action always starts a local shell.
- Every saved host is launchable from the SSH page, independent of any display
  flag (the old `menuEntry: false` made a host unlaunchable; that flag is gone).
- Uninstalling the plugin removes only its own launch targets; the shell menu and
  already-open terminals are unaffected.

### 14.5 Deletion condition

When the pinned DSH baseline exposes `launchCandidates`, delete the Client
compatibility layer (`createShellGuard` in `client.js`), drop the `shell-candidates`
fallback from `LaunchTargets`, and keep only the hidden-list path. The plugin then
contains no menu filtering or preference repair.
