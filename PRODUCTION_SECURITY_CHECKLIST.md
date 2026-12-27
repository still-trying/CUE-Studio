# Production Security Checklist

## Pre-Deployment

### Secrets & Environment
- [ ] **Rotate all credentials previously shared outside secret stores** (Neon `DATABASE_URL`, `APP_GEMINI_API_KEY`, `GROQ_API_KEY`, any unused Neon S3 keys).
- [ ] Confirm `.env.local` and any `.env*` files (other than `.env.example`) are NOT committed or tracked.
- [ ] Configure separate **Production** and **Preview** environment variables in Vercel (separate Neon branch for previews).
- [ ] Set a strong random `COOKIE_SECRET` (>= 32 bytes base64url) and optional `IP_HASH_SECRET`.
- [ ] Confirm no secret is prefixed with `NEXT_PUBLIC_`.

### Database (Neon PostgreSQL + Drizzle)
- [ ] Confirm `DATABASE_URL` enforces `sslmode=require`.
- [ ] Run migrations via `npm run db:migrate` against the target branch.
- [ ] Confirm Neon automated backups / point-in-time restore window is enabled for production.
- [ ] Schedule periodic pruning of `rate_limits` rows older than 2 days (e.g., Vercel Cron or Neon scheduled job).
- [ ] Verify least-privilege DB role for app runtime if separating migration vs runtime roles.

### AI Providers (Gemini & Groq)
- [ ] Set spending/quota alerts in Google AI Studio and Groq Console.
- [ ] Confirm `APP_GEMINI_API_KEY` and `GROQ_API_KEY` are valid and server-only.
- [ ] Verify fallback behavior by temporarily setting an invalid Gemini key on a **Preview** deployment and confirming Groq succeeds.

### Application & Headers
- [ ] Confirm `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` all pass on the release commit.
- [ ] Confirm `npm audit --omit=dev` reports 0 vulnerabilities.
- [ ] Verify `next.config.ts` security headers are present in production responses (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy`; no `X-Powered-By`).
- [ ] Verify private API responses return `Cache-Control: private, no-store` and `Vary: Cookie`.
- [ ] Verify `POST /api/session` rate-limits repeated un-cookied requests (`429` with `Retry-After`).

### Governance & Disclosure
- [ ] Replace the placeholder security contact in `SECURITY.md` and enable GitHub Private Vulnerability Reporting.
- [ ] Decide intentionally on search indexing (`robots` metadata) before public launch.
- [ ] Enable GitHub Dependabot alerts and secret scanning push protection on the repository.
- [ ] Remove any stale QA workspace rows from Neon if desired.

## Post-Deployment Verification

- [ ] Open the production HTTPS URL in a private browser window on mobile data (no Wi-Fi DNS issues).
- [ ] Confirm `cue_ws` cookie is set with `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`.
- [ ] Confirm creating a project, generating 3 directions, editing, regenerating one section, undoing, saving, and deleting work end-to-end with 0 console errors.
- [ ] Confirm `429` triggers after 10 AI calls in 10 minutes from one IP (or verify in automated test suite so prod quota is not burned).
- [ ] Confirm cross-workspace ID manipulation returns `404 NOT_FOUND`.
- [ ] Inspect Vercel function logs to verify no secrets, prompts, or stack traces are logged.
