# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `main` (current v1 release) | Yes |
| Older commits | No |

## Reporting a Vulnerability

If you discover a security vulnerability in CUE Studio, please report it privately rather than opening a public GitHub issue.

- **Security contact:** `security@example.com` *(placeholder — replace with the maintainer's real security email or enable GitHub Private Vulnerability Reporting before public launch).*
- **Preferred channel:** GitHub Repository → Security → **Report a vulnerability** (once enabled).

Please include:
1. A concise description of the issue and its impact.
2. Steps or a minimal request sequence to reproduce (do not test against other users' workspaces or exhaust live AI quotas).
3. Affected file paths or endpoints, if known.

## Response Expectations

- **Initial acknowledgment:** within 72 hours (target).
- **Triage & severity assessment:** within 7 days.
- **Coordinated disclosure:** please allow reasonable time for a fix and credential rotation (if applicable) before public disclosure.

## Out of Scope

- Automated high-volume denial-of-service or AI quota exhaustion tests against deployed environments.
- Vulnerabilities requiring physical access to an unlocked user device holding valid browser cookies or `localStorage` drafts.
- Theoretical attacks against upstream providers (Google Gemini, Groq, Neon, Vercel) — report those directly to the respective vendor.
