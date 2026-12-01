# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
