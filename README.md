# dsh-ssh-hosts

SSH host management and native terminal tabs in the **DeepSeek Harness** right sidebar. Save hosts in an **SSH** panel and open one as a native terminal tab. The terminal's new-terminal menu stays local-shell-only: SSH hosts are launch-only targets, not shells. Passwords, private keys, ssh-agent, jump hosts, and read-only `~/.ssh/config` import are supported.

> **Status:** version 0.3.0. Install from npm, a tagged release, or a local checkout.

## Features

- **SSH panel** in the right sidebar: host list, empty state, add / edit / delete, and connection test.
- **Launch-only targets** — clicking a host row opens a native terminal tab. SSH launchers never appear in the new-terminal shell menu; the tab title is `SSH · <name>`.
- **Native terminal reuse** — DSH's xterm.js + PTY provides themes, font size, scrollback, resize, copy/paste, floating and fullscreen modes, and full-screen programs such as `vim`, `htop`, and `tmux`.
- **Authentication** — password, private key, or ssh-agent, with optional ProxyJump and extra `ssh` arguments.
- **Credential handling** — passwords are saved by default (or entered per session); a generated askpass helper answers prompts. Secrets stay on the Host.
- **Read-only import** — load hosts from `~/.ssh/config` without rewriting the file.
- **Host-side only** — all network and file operations run on the Host; the browser only renders and controls the UI.

## Requirements

| Requirement | Details |
| --- | --- |
| DeepSeek Harness | `>=0.2.0-0 <0.3.0` (declared as `engines.dsh`; verified on `0.2.3-alpha.2`) |
| Host tools | `ssh` and `ssh-keyscan` on the DSH host, with a POSIX shell |

## Installation

The package is published as [`dsh-ssh-hosts`](https://www.npmjs.com/package/dsh-ssh-hosts) on npm.

### Web UI

Open **Plugins**, choose **Add plugin**, enter `dsh-ssh-hosts`, and select **Install**. A newly installed bundle is enabled by default; confirm it under **Installed plugins**. The same field also accepts a git tag (`github:shekharreed/dsh-ssh-hosts#v0.2.1`) or a local checkout (`link:/path/to/dsh-ssh-hosts`).

### Agent

Ask the DSH agent to install the bundle; it calls the `plugin_manager` tool:

```json
{ "action": "install_bundle", "target": "dsh-ssh-hosts" }
```

Use a version, a git tag, or a local checkout by changing the target:

```json
{ "action": "install_bundle", "target": "dsh-ssh-hosts@0.2.1" }
{ "action": "install_bundle", "target": "github:shekharreed/dsh-ssh-hosts#v0.2.1" }
{ "action": "install_bundle", "target": "link:/path/to/dsh-ssh-hosts" }
```

### CLI

`dsh plugin` forwards to pnpm in the profile and installs the package only. Enable the bundle afterwards in **Plugins** (or with the `plugin_manager` action `set_bundle`).

```bash
dsh plugin --profile web add dsh-ssh-hosts
```

For a git tag or a local checkout:

```bash
dsh plugin --profile web add github:shekharreed/dsh-ssh-hosts#v0.2.1
dsh plugin --profile web add link:/path/to/dsh-ssh-hosts
```

Verify or remove the dependency:

```bash
dsh plugin --profile web why dsh-ssh-hosts
dsh plugin --profile web remove dsh-ssh-hosts
```

Host tools and HTTP routes reload when the profile recomposes. After editing `client.js`, refresh the Web page; Client HMR may pick it up automatically.


## Usage

1. Open the right sidebar and select **SSH** (the guide card is **SSH hosts**).
2. Select **Add host**, enter name, host, port, user, and authentication, then optionally run **Test connection** to verify reachability.
3. After saving, the host appears in the list; the terminal tab title is `SSH · <name>`.
4. Select the host row to open a terminal tab on the remote system.
5. Use **Import from ~/.ssh/config** to load existing aliases; the file is never modified.

## Configuration

The bundle accepts an optional config object:

| Key | Default | Description |
| --- | --- | --- |
| `dataDir` | `$DSH_HOME/ssh-terminal` | Directory for host records, secrets, and launchers. `DSH_HOME` defaults to `~/.dsh`. |
| `sshBinary` | `ssh` | `ssh` executable. |
| `sshKeyscanBinary` | `ssh-keyscan` | `ssh-keyscan` executable used by the connection test. |
| `sshConfigPath` | `~/.ssh/config` | Source file for the read-only import. |
| `connectTimeoutMs` | `8000` | Connect timeout used when building the terminal launcher. |
| `probeTimeoutMs` | `20000` | Timeout for the connection test. |

## Terminal integration

SSH terminals reuse DSH's built-in `terminal` tab type; the plugin adds no terminal UI. The Host registers each generated launcher as a **launch-only target**:

- On a DSH whose terminal controller exposes `launchCandidates`, launchers go there. The new-terminal shell menu discovers only `shellCandidates`, so SSH hosts never appear in it, while an explicit `shellPath` still resolves.
- On older DSH versions the launchers fall back to `shellCandidates`. A small client compatibility layer hides them from the shell menu and restores the remembered local shell (`dsh.terminal.shell`) after an SSH tab starts. It becomes a no-op once the Host seam is available.

The seam and its deletion condition are documented in [docs/DESIGN.md](docs/DESIGN.md).

## Data and security

Runtime data lives outside this repository:

```
$DSH_HOME/ssh-terminal/
├── hosts.json     # host records (no credentials)
├── secrets.json   # saved passwords / passphrases (mode 0600)
└── bin/           # generated launchers and askpass helper
```

- The repository contains no credentials; `secrets.json`, `hosts.json`, and `bin/` are git-ignored.
- Deleting a host removes its saved credentials and launch target; already-open terminals keep running.
- The browser never receives saved secrets — the Host answers prompts through the askpass helper.

## HTTP API

All routes are exact owner-only routes on DSH's authenticated `/api` carrier.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/ssh-terminal/hosts` | List saved hosts (browser-safe view) |
| `POST` | `/api/ssh-terminal/hosts/save` | Create or update a host |
| `POST` | `/api/ssh-terminal/hosts/delete` | Delete a host and its credentials |
| `POST` | `/api/ssh-terminal/hosts/test` | Probe a host |
| `GET` | `/api/ssh-terminal/ssh-config` | Read importable `~/.ssh/config` aliases |
| `POST` | `/api/ssh-terminal/hosts/import` | Import selected aliases |
| `POST` | `/api/ssh-terminal/launch` | Prepare a terminal launch descriptor |
| `GET` | `/api/ssh-terminal/health` | ssh availability, host count, launch mode and target count |

## Documentation

- [docs/DESIGN.md](docs/DESIGN.md) — product and interaction design.
- [docs/DETAIL.md](docs/DETAIL.md) — Plugin Manager detail page (English).
- [docs/DETAIL.zh.md](docs/DETAIL.zh.md) — Plugin Manager detail page (Chinese).

## Development

```bash
npm test        # node --test
npm run check   # node --check index.js client.js + node --test
```

Layout:

```
index.js                 Host apply: service + routes + launch targets
client.js                Web client module: SSH panel and terminal actions
src/host/service.js      Host/credential service, launcher and launch-target sync
src/host/launch-targets.js  Launch-only controller registration
src/host/store.js        Owner-only file store under $DSH_HOME/ssh-terminal
src/host/sshconfig.js    Read-only ~/.ssh/config reader
src/host/api.js          /api/ssh-terminal/* routes
locale/{en,zh}.json      Plugin metadata
docs/DETAIL.md           Plugin Manager detail page (English)
docs/DETAIL.zh.md        Plugin Manager detail page (Chinese)
docs/DESIGN.md           Product and interaction design
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup and test commands. Report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Copyright (c) 2026 dsh-ssh-hosts contributors.
