# CUE Studio — Production Security Audit Report

**Audit Date:** 2026-12-27  
**Scope:** Full repository (`src/`, `drizzle/`, `tests/`, `next.config.ts`, `package.json`, `package-lock.json`, git history).  
**Final Verdict:** **CONDITIONALLY READY** — Zero unresolved critical/high *code* vulnerabilities after hardening; external credential rotation and operational items remain before public production launch (see **Remaining Actions**).

---

## 1. Actual Architecture Overview

> Note: The audit prompt listed Express and user accounts as *expected* choices. Inspection confirmed the actual implementation uses **Next.js App Router route handlers** and **anonymous signed-cookie workspaces** (no Express, no passwords/accounts, no Supabase).

| Layer | Actual Implementation |
|---|---|
| Frontend | Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript strict, Tailwind CSS `4.3.3`, shadcn/ui, Lucide, Framer Motion, GSAP, Three.js / R3F / Drei |
| Backend | Next.js Route Handlers under `src/app/api/**` (serverless-compatible on Vercel) |
| Ownership / Auth | No user accounts. Signed `cue_ws` cookie (`HMAC-SHA256`, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, 1-year `Max-Age`) isolating every workspace |
| Database | Neon PostgreSQL via `@neondatabase/serverless` (`Pool`) + Drizzle ORM `0.45.4` |
| AI Providers | Google Gemini (`@google/genai`, `gemini-3.1-flash-lite`) primary → Groq (`groq-sdk`, `openai/gpt-oss-20b`) fallback |
| Validation | Zod `4.6.7` (single source of types & trust-boundary validation) |
| Tests | Vitest `5.1.2` (PGlite in-process Postgres for unit/integration; isolated `vitest.live.config.mts` for live checks) |

### Trust Boundaries
1. **Browser → Route Handlers:** All DB and AI calls stay server-side. Client talks only to `/api/*`.
2. **Route Handlers → PostgreSQL:** Every query scopes by `workspaceId` (directly or via `directions -> generations -> projects` inner joins). Parameterized Drizzle queries only.
3. **Route Handlers → AI Providers:** Server-side env vars only; user text delimited inside `user` message; responses re-validated by Zod before DB writes.
4. **Deployment Edge (Vercel) → App:** Platform proxy supplies verified client IP header (`x-vercel-forwarded-for`).

---

## 2. Vulnerability Summary

| Severity | Found | Fixed in Code | Remaining / External |
|---|---:|---:|---:|
| Critical | 0 | 0 | 0 |
| High | 4 | 3 | 1 (external credential rotation) |
| Medium | 7 | 6 | 1 (`rate_limits` scheduled cleanup / per-workspace advisory lock) |
| Low | 6 | 4 | 2 (dev-only `esbuild` transitive via `drizzle-kit` + HTTP 400 vs 401 convention) |
| Informational | 3 | 1 | 2 (`README.md` stale workflow link; `robots` deploy policy) |

---

## 3. Detailed Findings & Fixes

### External / High
- **SEC-001 [HIGH — EXTERNAL ACTION REQUIRED] Credentials previously exposed in chat**
  - *Details:* Live Neon `DATABASE_URL`, Gemini API key, Groq API key, and Neon S3 storage credentials were pasted into chat messages during setup.
  - *Git verification:* Tracked file scan **`TRACKED_HITS=0`**; full git history scan (25 commits, 11 patterns) **`HISTORY_HITS=0`**. `.env.local` is properly gitignored and never committed.
  - *Status:* **OPEN (External)** — Rotate all pasted credentials in Neon Console, Google AI Studio, and Groq Console before production launch.

### Fixed in Code
- **SEC-002 [HIGH] Un-rate-limited workspace spam on `POST /api/session`**
  - *Files:* `src/app/api/session/route.ts`, `src/lib/rate-limit.ts`
  - *Fix:* Added `assertSameOrigin(req)`, skipped `ensureWorkspace()` DB write when a valid `cue_ws` cookie already exists, and added `enforceSessionRateLimit(req)` (`20` new workspace mints / 10 min / IP) before inserting.
  - *Verification:* Covered by `tests/routes.test.ts` (21st un-cookied mint returns `429` with `Retry-After: 600`).

- **SEC-003 [HIGH] Rate-limit IP spoofing & shared global quota**
  - *Files:* `src/lib/rate-limit.ts`, `src/lib/errors.ts`
  - *Fix:* `getClientIp()` now prefers platform-verified `x-vercel-forwarded-for`, then `x-real-ip`, then `x-forwarded-for`. `hashIp()` uses domain-separated HMAC (`"cue-ip-hash:" + ip`) and supports dedicated `IP_HASH_SECRET`. `429` responses now emit `Retry-After: 600`.
  - *Verification:* `tests/rate-limit.test.ts` + `tests/routes.test.ts` PASS.
  - *Note:* Global `200/day` AI cap remains shared by design to protect free-tier quota (`prd.md` §9).

- **SEC-004 [HIGH] Unbounded AI output tokens**
  - *Files:* `src/lib/limits.ts`, `src/lib/ai/gemini.ts`, `src/lib/ai/groq.ts`
  - *Fix:* Added `maxOutputTokens: LIMITS.aiMaxOutputTokensDirections` (`2500`) on Gemini and `max_completion_tokens: LIMITS.aiMaxOutputTokensDirections` (`2500`) on Groq; trimmed API keys; explicitly pinned `httpOptions: { retryOptions: { attempts: 1 } }` on Gemini to match Groq's `maxRetries: 0`.
  - *Verification:* `npx tsc --noEmit`, `tests/ai-providers.test.ts`, `tests/manager.test.ts` PASS.

- **SEC-005 [MEDIUM] Missing HTTP security headers & `X-Powered-By` leak**
  - *File:* `next.config.ts`
  - *Fix:* Set `poweredByHeader: false` and added `headers()` on `/(.*)` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, and baseline `Content-Security-Policy` omitting `'unsafe-eval'` and enabling `upgrade-insecure-requests` in production).
  - *Verification:* Live `next start` probe confirmed all 6 headers present and `X-Powered-By` absent.

- **SEC-006 [MEDIUM] Missing CSRF defense-in-depth**
  - *Files:* `src/lib/route.ts`, `src/app/api/session/route.ts`, `src/app/api/projects/[id]/route.ts`, `src/app/api/projects/[id]/generate/route.ts`, `src/app/api/directions/[id]/regenerate/route.ts`, `src/app/api/saved/[id]/route.ts`
  - *Fix:* Added `assertSameOrigin(req)` checking `Sec-Fetch-Site` and `Origin` (including `x-forwarded-host` / `x-forwarded-proto`); enforced `Content-Type: application/json` in `readJson()`.
  - *Verification:* `tests/routes.test.ts` + live `curl` probe (`Origin: https://evil.example` → `400 Cross-site request rejected.`).

- **SEC-007 [MEDIUM] Streaming body DoS & `Content-Length` `NaN`/negative bypass**
  - *File:* `src/lib/route.ts`
  - *Fix:* Strict `/^\d+$/` check on `Content-Length` and streaming byte reader (`req.body?.getReader()`) canceling immediately when UTF-8 bytes exceed `LIMITS.bodyMaxBytes`. Null-prototype object in `readQuery()`.
  - *Verification:* `tests/routes.test.ts` multi-byte UTF-8 body cap test PASS.

- **SEC-008 [MEDIUM] Missing `Cache-Control: private, no-store` & `Vary: Cookie`**
  - *Files:* `src/lib/errors.ts`, `src/lib/route.ts`, `src/app/api/session/route.ts`
  - *Fix:* Applied `PRIVATE_NO_STORE_HEADERS` to `json()`, `errorResponse()`, and `POST /api/session`.
  - *Verification:* `tests/routes.test.ts` + live `next start` probe confirmed `cache-control: private, no-store` and `Vary: ..., Cookie, ...`.

- **SEC-009 [MEDIUM] Prompt injection surface & schema validation gaps**
  - *Files:* `src/lib/ai/prompt.ts`, `src/lib/ai/types.ts`, `src/lib/schemas.ts`
  - *Fix:* Hardened `clean()` against control chars, zero-width chars, Unicode bidi overrides, single-line newlines, and `STUDIO_START`/`STUDIO_END`. Moved `brief.language` strictly inside `<<<BRIEF_START>>>...<<<BRIEF_END>>>`; wrapped studio details in `<<<STUDIO_START>>>...<<<STUDIO_END>>>`. Broadened Gemini 400 auth regex (`API_KEY_EXPIRED`, `API_KEY_SERVICE_BLOCKED`). Rejected URL userinfo and control/bidi chars in `linkSchema`; enforced `<`/`>` ban in `savedCreateSchema`.
  - *Verification:* New regression tests in `tests/ai-providers.test.ts` and `tests/youtube.test.ts` PASS.

- **SEC-010 [MEDIUM] Unbounded DB list queries, revision growth, stale-generation edits & pool hardening**
  - *Files:* `src/lib/db/client.ts`, `src/lib/db/queries.ts`, `src/app/api/saved/route.ts`, `src/app/api/directions/[id]/regenerate/route.ts`
  - *Fix:* Added coerced `limit` (default `50`, max `100`) to `listQuerySchema`/`savedListQuerySchema`, `.limit()` in `listProjects`/`listSaved`, forwarded `limit` in `GET /api/saved`. Enforced latest-generation check in `requireOwnedDirection` (rejects edits/regens/undo on stale generations) and moved ownership check before `readJson()` in `regenerate/route.ts`. Pruned `section_revisions` to newest `10` per `(direction_id, section)`. Hardened Neon `Pool` (`connectionTimeoutMillis: 10_000`, `idleTimeoutMillis: 30_000`, `max: 10`, `pool.on("error")`, rejects `sslmode=disable` in production).
  - *Verification:* `tests/projects.test.ts`, `tests/regenerate.test.ts`, `tests/routes.test.ts` PASS.

- **SEC-011 [LOW] Cookie hardening (`COOKIE_SECRET_PREVIOUS` rotation & duplicate cookie rejection)**
  - *File:* `src/lib/session.ts`
  - *Fix:* Added `COOKIE_SECRET_PREVIOUS` verification fallback, rejected duplicate `cue_ws` cookie names, and preserved fail-loud `COOKIE_SECRET` validation even on malformed cookies.
  - *Verification:* `tests/session.test.ts` (16/16 tests PASS).

- **SEC-012 [LOW] Unencoded client IDs, clipboard cleanup, local draft notice, invalid project UUID route**
  - *Files:* `src/lib/api-client.ts`, `src/lib/clipboard.ts`, `src/components/brief/BriefForm.tsx`, `src/app/projects/[id]/page.tsx`
  - *Fix:* `encodeURIComponent()` on dynamic IDs + `URLSearchParams` in `listSaved`; `finally` cleanup for fallback `<textarea>`; explicit localStorage draft notice; `UUID_RE` `notFound()` guard on `/projects/[id]` (note: Next.js 16 Partial Prerendering returns HTTP 200 shell streaming the `not-found` boundary).

### Remaining / Unresolved (Non-Critical/Non-High Code)
- **SEC-013 [MEDIUM — Operational]** No automated TTL pruning yet for `rate_limits` rows; no per-project advisory lock against parallel duplicate AI requests. Add scheduled DB cleanup before heavy public traffic.
- **SEC-014 [LOW — Dev-Only Dependency]** `npm audit` reports **4 moderate** dev-only transitive issues via `drizzle-kit@0.31.11` → `esbuild@0.18.20` (`GHSA-67mh-4wv8-2f99`, breaking downgrade proposed — do **not** run `npm audit fix --force`). **`npm audit --omit=dev` reports 0 vulnerabilities.**
- **SEC-015 [LOW — API Convention]** Missing/invalid session returns HTTP `400 VALIDATION` (per `ARCHITECTURE.md`) instead of `401`.
- **SEC-016 [INFO]** `README.md` references a missing `.github/workflows/neon-setup.yml`; `src/app/layout.tsx` omits explicit `robots` metadata; `__Host-cue_ws` prefix can be adopted in a future cookie migration; non-AI CRUD endpoints do not yet carry dedicated rate limits.

---

## 4. OWASP Coverage Snapshot

| Category | Status | Notes |
|---|---|---|
| A01 Broken Access Control / API1 BOLA | **Verified Clean** | Every route & query enforces `workspaceId`; invalid/foreign IDs return `404` |
| A02 Cryptographic Failures | **Hardened** | `HMAC-SHA256` + `timingSafeEqual`, domain-separated IP hash, prod TLS guard |
| A03 Injection (SQL, XSS, Prompt) | **Hardened** | Parameterized Drizzle only, no HTML rendering, hardened `clean()` + delimiters |
| A04 Insecure Design / Cost Abuse | **Hardened** | Per-IP AI & session limits, global daily cap, output token caps, `section_revisions` pruning |
| A05 Security Misconfiguration | **Hardened** | CSP, HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `no-store` |
| A06 Supply Chain (`npm audit`) | **Verified** | `0` prod vulns; `4` moderate dev-only via `drizzle-kit` |
| A07 Auth/Session Failures | **Hardened** | `HttpOnly`, `Secure`, `SameSite=Lax`, duplicate rejection, secret rotation |
| A08 Data Integrity | **Hardened** | Zod strict output validation, transactions with `FOR UPDATE`, stale-gen rejection |
| A09 Logging & Monitoring | **Clean** | Error logs emit `err.name` / provider kind only; no secrets or stacks |
| A10 Exceptional Conditions | **Hardened** | Fail-closed rate limit, failed AI never overwrites results, masked 500s |

---

## 5. Verification & Scanner Results

| Check / Tool | Executed? | Result |
|---|---|---|
| `npm run lint` (`eslint`) | Yes | **PASS** — 0 errors, 0 warnings |
| `npx tsc --noEmit` | Yes | **PASS** — 0 errors |
| `npm test` (`vitest run`) | Yes | **PASS** — **11/11 files, 188/188 tests passed** (`9.30s`) |
| `npm run build` (`next build`) | Yes | **PASS** — Next.js 16.5.3 Turbopack, `12/12` static pages |
| `npm audit --omit=dev` | Yes | **PASS** — **0 vulnerabilities** |
| `npm audit` (full) | Yes | **4 moderate** (dev-only `drizzle-kit` → `esbuild@0.18.20`) |
| Raw hex scan (`src/**/*.tsx`) | Yes | **PASS** — `0` matches |
| Secret scan (tracked + 25 git commits) | Yes | **PASS** — `0` hits |
| Live HTTP header & CSRF probe (`next start`) | Yes | **PASS** — all 6 security headers + `no-store` + `Origin` block `400` |
| `semgrep`, `gitleaks`, `trivy`, `osv-scanner`, `zap` | **No** | **NOT INSTALLED** on this host |

---

## 6. Remaining Actions Before Public Launch

1. **Credential Rotation (Required):** Rotate Neon DB password, Gemini API key, Groq API key, and revoke unused Neon S3 keys that were shared in chat. Update Vercel + local `.env.local`.
2. **Vercel Configuration:** Configure separate Production vs Preview env vars (use a dedicated Neon branch for Previews), set `IP_HASH_SECRET`, enable Dependabot + secret scanning push protection.
3. **Database Operations:** Schedule periodic cleanup of `rate_limits` rows older than 2 days; verify Neon automated backups/PITR.
4. **Governance:** Replace placeholder email in `SECURITY.md`.
5. **Optional Hardening:** Add nonce-based CSP (`src/proxy.ts`), non-AI CRUD rate limits, scheduled `npm` check for `drizzle-kit` removing deprecated `@esbuild-kit/*`.

---

## 7. Final Verdict

**CONDITIONALLY READY** — No unresolved critical or high *code* vulnerabilities remain, all automated regression tests (**188/188**), lint, typecheck, production build, production dependency audit (`0` vulns), and live header/CSRF probes passed. Rotating the previously pasted external credentials and completing the Vercel/Neon items in `PRODUCTION_SECURITY_CHECKLIST.md` are required before full public launch.
