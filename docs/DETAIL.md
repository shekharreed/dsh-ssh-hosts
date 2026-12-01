# SSH terminals

Manage SSH hosts from the DeepSeek Harness right sidebar and connect to them in native terminal tabs.

## Features

- **SSH** page in the right sidebar: host list, empty-state guide, add / edit / delete, and connection test.
- Each saved host appears as one entry in the terminal's installed-shell menu (can be disabled); selecting it opens a remote terminal.
- The terminal reuses DSH's built-in xterm.js + PTY: themes, font size, scrollback, resize, copy/paste, floating and fullscreen modes all work; full-screen programs such as vim, htop, and tmux run normally.
- Authentication: password, private key, ssh-agent; optional jump host (ProxyJump) and extra ssh arguments.
- Passwords are saved by default (or not saved and entered per session) under `$DSH_HOME/ssh-terminal/secrets.json` (mode 0600); after startup an askpass helper answers prompts automatically.
- Import from `~/.ssh/config` is read-only and never rewrites the original file.
- All network and file operations run on the Host; the browser only renders and controls the UI.

## Usage

1. Open the right sidebar and click the **SSH hosts** guide card (or the dropdown next to the `terminal.new` command).
2. Click **Add host**, fill in name, host, port, and user, then choose the authentication method; **Test connection** verifies before saving.
3. After saving, the host appears in the list and as `SSH · <name>` in the terminal shell menu.
4. Click the host row (or the menu entry) to open a terminal tab and operate the remote system.
5. Reopening the right sidebar, refreshing the page, or switching windows reconnects the terminal to the still-running ssh process; closing the tab ends that connection.

## Limitations and security

- Supports POSIX hosts only (Linux / macOS); the Windows launcher is not implemented.
- Terminal processes run with the permissions of the user running the DSH Host, independent of the agent sandbox.
- Host keys use `StrictHostKeyChecking=accept-new` on first trust; the fingerprint is shown in the test result. ssh refuses the connection if the key changes.
- Saved passwords are protected only by local file permissions (0600); any process that can read that user's files can read them. To avoid writing them to disk, clear "Save password" when adding the host.
- This plugin does not provide file transfer, port forwarding, remote workspaces, or agent tools.
- If the DSH page is exposed to the public internet, anyone who can reach the page can open these terminals; harden SSH first (key-only login, password auth disabled, fail2ban, non-root) before long-term use.
