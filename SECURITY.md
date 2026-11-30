# Security policy

Skills run inside Claude Code with your permissions, so Full treats every skill like code.

## Reporting a vulnerability

Report it privately through GitHub's private vulnerability reporting (the **Security** tab of this repository, then **Report a vulnerability**), not in a public issue. Maintainers aim to reply within 72 hours.

## What every pull request is checked for

- **Bundled scripts**: nothing that downloads and runs remote code, sends data to unexpected hosts, or collects credentials.
- **Instructions**: nothing that tells Claude to skip the user's confirmation, hide what it does, or fake results.
- **Installs**: skills recommend installs; only the user approves them.

## Supported versions

Security fixes go into the latest release.
