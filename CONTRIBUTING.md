# Contributing

## Requirements

- Node.js 24.
- DeepSeek Harness 0.2.x (see `engines.dsh` in `package.json`).
- `ssh` and `ssh-keyscan` on the development host, with a POSIX shell.

## Development

```bash
npm test        # node --test
npm run check   # node --check index.js client.js + node --test
```

There is no build step and no runtime dependency: the package is plain ESM JavaScript.

## Installing the bundle locally

```bash
plugin_manager install_bundle: <this checkout>
```

The `web` profile installs this package as a `link:` dependency.

## Pull requests

- Keep each pull request focused on one problem.
- Run `npm run check` before opening a pull request.
- Update `README.md`, `CHANGELOG.md`, and the relevant document under `docs/` when behavior changes.
- Never commit host records or credentials. Runtime data lives in `$DSH_HOME/ssh-terminal/` and is git-ignored.
- Code comments and documentation are English. Runtime string literals (UI copy for the Chinese locale) stay unchanged because they are part of the product contract.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.

## Reporting issues

Include the DSH version, Node.js version, host OS, steps to reproduce, and the expected versus actual behavior. Redact hostnames, usernames, keys, and passwords from logs and screenshots.
