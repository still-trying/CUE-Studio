# AI Security Architecture

## Provider Architecture

CUE Studio calls AI providers **exclusively from server-side code** (`src/lib/ai/**` via `src/lib/generation.ts`). Neither API keys nor provider SDKs are ever bundled into or imported by client components.

| Role | Provider | Default Model | SDK | Output Cap | Retries | Timeout |
|---|---|---|---|---|---|---|
| Primary | Google Gemini | `gemini-3.1-flash-lite` | `@google/genai` | `2500` tokens (`LIMITS.aiMaxOutputTokensDirections`) | `attempts: 1` (explicit) | `20s` |
| Fallback | Groq | `openai/gpt-oss-20b` | `groq-sdk` | `2500` tokens (`LIMITS.aiMaxOutputTokensDirections`) | `maxRetries: 0` (explicit) | `20s` |

Route handlers (`POST /api/projects/[id]/generate` and `POST /api/directions/[id]/regenerate`) set `maxDuration = 60`.

## Fallback & Retry Classification (`src/lib/ai/manager.ts`, `src/lib/ai/types.ts`)

`runWithFallback()` tries Gemini first, then falls back to Groq **only** on eligible failure classes:

| Error Kind | Fallback to Groq? | Trigger |
|---|---|---|
| `rate_limit` | Yes | HTTP `429` |
| `unavailable` | Yes | HTTP `5xx`, connection/network errors |
| `timeout` | Yes | `20s` `AbortController` / `Promise.race` timeout |
| `auth` | Yes | HTTP `401`/`403`, or Gemini HTTP `400` matching `API_KEY_INVALID`, `API key not valid`, `API_KEY_EXPIRED`, `API_KEY_SERVICE_BLOCKED` |
| `invalid_output` | Yes | Empty text, malformed JSON, or Zod schema validation failure |
| `bad_request` | **No** | Genuine HTTP `400`/`422` schema or request errors |

- If both providers fail, `AI_UNAVAILABLE` (`503`) is returned and **no existing DB results are overwritten**.
- Provider logs emit only the provider name and error kind (never API keys, raw prompts, or model output bodies).
- Both SDKs trim whitespace from API keys before constructing clients.

## Prompt Injection Defenses (`src/lib/ai/prompt.ts`)

1. **System/user separation:** All instructions reside in `system`; all user-controlled text resides in `user`.
2. **Strict delimiting:**
   - Brief fields (including `brief.language`) stay strictly inside `<<<BRIEF_START>>>...<<<BRIEF_END>>>`. The instruction references `"the language specified in the brief above"` rather than interpolating user text into an instruction sentence.
   - Studio profile fields (`studioName`, `defaultTone`) are wrapped inside `<<<STUDIO_START>>>...<<<STUDIO_END>>>`.
   - Current editable section text during regeneration is wrapped inside `<<<CURRENT_START>>>...<<<CURRENT_END>>>`.
3. **Input sanitization (`clean()`):**
   - Strips ASCII control characters (preserving `\n` only for multi-line `synopsis` and `current`), zero-width characters (`\u200B-\u200D`, `\uFEFF`), and Unicode bidi overrides (`\u202A-\u202E`, `\u2066-\u2069`, `\u200E-\u200F`).
   - Collapses `\r?\n` to spaces in single-line fields.
   - Repeatedly strips `/<{2,}|>{2,}/g` and `/(BRIEF|CURRENT|STUDIO)_(START|END)/gi` until stable so nested or case-variant delimiters cannot escape data blocks.
4. **Privilege separation:** The model has **no tools**, no DB access, no shell access, and cannot trigger privileged actions. Every generated object is validated server-side before saving.

## Output Validation & Safe Rendering

- Both providers enforce JSON Schema structured output (`directionsJsonSchema`, with `strict: true` and `additionalProperties: false` for Groq).
- **Defense-in-depth:** Responses are always re-validated with Zod (`directionsSchema` / section schema) before persisting:
  - Titles: max 100 chars, no `<` or `>`.
  - Descriptions: max 5000 chars (final composed description with links), no `<` or `>`.
  - Hashtags: 5–12 per direction (final merged list capped at 15).
- Saved items (`savedCreateSchema`) enforce the same `<`/`>` ban on descriptions and titles.
- Studio links (`linkSchema`) require `https://`, reject embedded userinfo (`username`/`password`), and ban control/bidi/newline characters in labels.
- **No HTML rendering:** All AI output is rendered strictly as plain text in React JSX (zero `dangerouslySetInnerHTML`, `innerHTML`, or markdown HTML injection).

## Rate Limiting & Cost Protection

- Ownership (`projects.workspace_id` / latest generation check) runs **before** spending quota.
- Quota increments **atomically in PostgreSQL** (`INSERT ... ON CONFLICT DO UPDATE ... RETURNING count`) **before** calling any AI provider (fail-closed on DB error).
- Limits (`src/lib/limits.ts`):
  - `10` AI requests per 10 minutes per IP (`x-vercel-forwarded-for` → `x-real-ip` → first `x-forwarded-for`, domain-separated HMAC hash).
  - `200` AI requests per UTC day globally.
  - `20` new workspace session mints per 10 minutes per IP (`POST /api/session`).
- `429 RATE_LIMITED` responses return `Retry-After: 600`.
- `section_revisions` is pruned to the newest `10` rows per `(direction_id, section)`.

## Known Limitations

- Prompt engineering reduces — but cannot mathematically eliminate — prompt injection influencing *style* or *content* inside generated suggestions. All output is explicitly labelled as suggestions for creator review.
- `@google/genai` documents that `abortSignal` cancels client waiting only; server-side Gemini processing may still bill for timed-out requests. Output token caps (`maxOutputTokens: 2500`) bound worst-case billing.
- No per-project in-flight advisory lock yet on duplicate concurrent AI calls (each call is still bounded by the per-IP `10/10m` and global `200/day` quotas).
- Generated descriptions are instructed not to include invented URLs, but plain-text URL patterns are not yet stripped automatically.
- `rate_limits` pruning requires an external scheduled job (see `PRODUCTION_SECURITY_CHECKLIST.md`).
