# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |

## Reporting a vulnerability

Report vulnerabilities privately to the maintainers instead of opening a public issue. Include the affected version, a minimal reproduction, and the impact you observed. You should receive a response within a few business days.

## Credential and terminal model

- Saved passwords and key passphrases live in `$DSH_HOME/ssh-terminal/secrets.json` with mode `0600` (directory `0700`). They are protected by file permissions only; any process that can read the DSH user's files can read them.
- The askpass helper is a local generated script. The browser never receives saved secrets.
- Terminal processes run with the permissions of the user running the DSH Host and are independent of the agent sandbox.
- Host keys use `StrictHostKeyChecking=accept-new` on first trust. Changing keys are rejected by `ssh`; remove the stale entry from `known_hosts` after verifying the change out of band.

## Exposure

If the DSH page is reachable from the public internet, anyone who can reach the page can open these terminals. Harden SSH first (key-only login, password authentication disabled, fail2ban, non-root) and restrict access to the DSH page before long-term use.

## Scope

Reports about DSH itself, the Web carrier, third-party plugins, or the SSH servers you connect to are out of scope for this repository.
