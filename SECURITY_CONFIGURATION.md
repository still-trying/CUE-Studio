# Security Configuration

This document lists **environment variable names and configuration rules only**. Never commit or paste actual credential values into repository files, logs, issues, or chat messages.

## Required Server Environment Variables

All secrets are **server-only**. Never prefix any secret with `NEXT_PUBLIC_`.

| Variable | Required | Purpose | Notes |
|---|---|---|---|
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string | Must use TLS (`sslmode=require`). Production guard in `src/lib/db/client.ts` rejects `sslmode=disable`. |
| `COOKIE_SECRET` | Yes | HMAC-SHA256 signing key for `cue_ws` | Minimum 32 characters; generate with 32 random bytes (`crypto.randomBytes(32).toString("base64url")`). |
| `COOKIE_SECRET_PREVIOUS` | No | Previous signing key for zero-downtime rotation | Minimum 32 characters; accepted for verification only in `src/lib/session.ts`. Remove after rotation window. |
| `IP_HASH_SECRET` | No | Dedicated HMAC key for rate-limit IP hashing | Minimum 32 characters; falls back to `COOKIE_SECRET` with domain separation (`"cue-ip-hash:" + ip`). |
| `APP_GEMINI_API_KEY` | Yes (primary AI) | Google Gemini API key | Server-side only (`src/lib/ai/manager.ts`). |
| `GEMINI_MODEL` | No | Gemini model override | Defaults to `gemini-3.1-flash-lite` (see `.env.example`). |
| `GROQ_API_KEY` | Yes (fallback AI) | Groq API key | Server-side only (`src/lib/ai/manager.ts`). |
| `GROQ_MODEL` | No | Groq model override | Defaults to `openai/gpt-oss-20b` (see `.env.example`). |

## Local Development

1. Copy `.env.example` to `.env.local` (`.env*` is gitignored, keeping `!.env.example`).
2. Populate values locally — ensure the file has **no UTF-8 BOM** (Node's `process.loadEnvFile(".env.local")` parses keys verbatim).
3. Apply migrations with `npm run db:migrate` (never `drizzle-kit push` against shared databases).
4. Generate `COOKIE_SECRET` locally:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

## Vercel Deployment Configuration

- Store all variables above in Vercel **Project Settings → Environment Variables**.
- Scope **Production** and **Preview** separately (use separate Neon branches and separate or quota-limited AI keys for Preview deployments so preview URLs cannot touch production data).
- Mark secret variables as sensitive in Vercel.
- Ensure `NODE_ENV=production` (default on Vercel) so:
  - `Content-Security-Policy` omits `'unsafe-eval'` and enables `upgrade-insecure-requests`.
  - `src/lib/db/client.ts` enforces TLS (refuses `sslmode=disable`).
- `next.config.ts` sets `poweredByHeader: false` and applies HTTP security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy`) on `/(.*)`.

## Credential Rotation Procedures

### Neon PostgreSQL (`DATABASE_URL`)
1. Rotate the database role password in Neon Console → Roles.
2. Update `DATABASE_URL` in Vercel (and local `.env.local`).
3. Redeploy so new serverless instances open fresh pools.
4. Confirm health via `POST /api/session` and `npm run test:live`.

### Google Gemini (`APP_GEMINI_API_KEY`) & Groq (`GROQ_API_KEY`)
1. Create a new key in Google AI Studio / Groq Console with minimal scope and billing/quota caps.
2. Update the key in Vercel (and `.env.local`) and redeploy.
3. Revoke the old key immediately after verifying generation succeeds.

### Session Cookie Signing Secret (`COOKIE_SECRET`)
1. Set `COOKIE_SECRET_PREVIOUS` to the current `COOKIE_SECRET`.
2. Set `COOKIE_SECRET` to a newly generated 32+ byte random secret.
3. Deploy — existing cookies signed with the previous secret remain valid while new cookies use the new secret.
4. Once comfortable (or immediately if compromising a leaked secret — skip step 1 to invalidate all sessions), remove `COOKIE_SECRET_PREVIOUS` and redeploy.

### IP Hash Secret (`IP_HASH_SECRET`)
1. Set a new 32+ byte random value in `IP_HASH_SECRET` and redeploy.
2. Existing 10-minute rate-limit windows reset once; normal limits resume immediately.
