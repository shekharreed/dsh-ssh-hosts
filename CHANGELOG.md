# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.0] - 2026-12-01

### Changed

- SSH hosts are **launch-only terminal targets**: they open from the SSH panel and no longer appear in the terminal's installed-shell menu. The new-terminal menu stays local-shell-only.
- The terminal's remembered shell (`dsh.terminal.shell`) now records only local shell choices; opening an SSH tab no longer changes what the next new terminal starts.
- `LaunchTargets` registers launchers in `launchCandidates` when the terminal controller exposes that list, and falls back to `shellCandidates` on older DSH versions. A client compatibility layer keeps both paths invisible to the shell menu; see `docs/DESIGN.md` §14.

### Removed

- `menuEntry` host field and the "Show in terminal menu" form toggle.
- `menuEntries` plugin configuration key.

### Fixed

- A host with `menuEntry: false` could not be opened from the SSH panel because its launcher was missing from the controller's candidate discovery. Launchability no longer depends on any menu flag.
- The add-host and import dialogs are now rendered as components instead of being called as plain functions during the page render. The previous call changed the page's hook order and blanked the right sidebar when a dialog opened; a render regression test covers it.

## [0.2.1] - 2026-12-01

### Changed

- Clarified the installation paths for the Web UI, the `plugin_manager` agent tool, and the `dsh plugin` CLI. No runtime changes.


## [0.2.0] - 2026-12-01

### Changed

- Renamed the package and repository from `dsh-ssh-terminal` to `dsh-ssh-hosts`. The npm name `dsh-ssh-terminal` is owned by an unrelated package, so installations must use the new name.
- The client module id and sidebar tab id changed to `dsh-ssh-hosts`; this is why the release is a breaking bump.
- Removed `private` from the package manifest so the bundle can be published to npm.

## [0.1.0] - 2026-12-01

### Added

- **SSH** panel in the right sidebar: host list, add / edit / delete, connection test, and a read-only `~/.ssh/config` import.
- One terminal installed-shell menu entry per saved host (`SSH · <name>`), opening a native terminal tab.
- Authentication with password, private key, or ssh-agent; optional ProxyJump and extra `ssh` arguments.
- Generated askpass helper and an owner-only credential store under `$DSH_HOME/ssh-terminal/` (mode `0600`).
- Exact owner-only `/api/ssh-terminal/*` routes on the DSH `/api` carrier.
- English and Chinese UI copy.

### Known limitations

- POSIX hosts only; the Windows launcher is not implemented.
- No file transfer, port forwarding, remote workspaces, or agent tools.
- Host-key verification uses `StrictHostKeyChecking=accept-new` in this version.
