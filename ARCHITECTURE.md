# Architecture

## 1. Stack
| Layer | Choice |
|---|---|
| App | Next.js (App Router), React, TypeScript strict |
| Styling | Tailwind CSS, shadcn/ui, Lucide |
| Motion | Motion (formerly Framer Motion), used sparingly |
| Validation | Zod |
| Database | Neon PostgreSQL, Drizzle ORM |
| AI | Gemini (`@google/genai`) primary, Groq (`groq-sdk`) fallback |
| Tests | Vitest, plus manual device testing |
| Hosting | Vercel |

Use the current stable versions at setup and commit the lockfile. Follow each library's current docs rather than remembered APIs.

**Change from the first plan:** Express is replaced by Next.js route handlers. It keeps React and TypeScript with one codebase and one deploy.

## 2. Flow
```
Browser ──> Route handler ──> session + rate limit + Zod
                                   │
                     ┌─────────────┴─────────────┐
                 Drizzle/Neon              AI manager
                                          Gemini ──> Groq
```
The browser never calls an AI provider or the database directly.

## 3. Folders
```
src/
  app/
    page.tsx                 Create
    projects/page.tsx        List
    projects/[id]/page.tsx   Results workspace
    saved/page.tsx
    profile/page.tsx
    api/                     Route handlers only
  components/                ui/ layout/ brief/ results/ preview/
  lib/
    schemas.ts               Zod schemas and shared types
    limits.ts                All numeric limits
    youtube.ts               Final description and hashtags
    session.ts
    rate-limit.ts
    errors.ts
    ai/                      types.ts prompt.ts gemini.ts groq.ts manager.ts
    db/                      client.ts schema.ts queries.ts
tests/
```

## 4. Shared types
```ts
type ProjectType = 'music' | 'film'
type DirectionKind = 'emotional' | 'cinematic' | 'curiosity'
type Section = 'titles' | 'description' | 'hashtags'
type Provider = 'gemini' | 'groq'

interface Brief {
  type: ProjectType; title: string; synopsis: string; language: string
  creator?: string; genre?: string; mood?: string; tone?: string; audience?: string
}
interface Direction {
  kind: DirectionKind; titles: string[]; description: string; hashtags: string[]
}
```

## 5. API
| Method | Route | Purpose |
|---|---|---|
| POST | `/api/session` | Create the workspace cookie if missing |
| GET, PUT | `/api/profile` | Studio profile |
| GET, POST | `/api/projects` | List, create |
| GET, PATCH, DELETE | `/api/projects/[id]` | Read, update, delete |
| POST | `/api/projects/[id]/generate` | Generate three directions |
| PATCH | `/api/directions/[id]` | Save edits |
| POST | `/api/directions/[id]/regenerate` | Body: `{ section }` |
| POST | `/api/directions/[id]/undo` | Body: `{ section }` |
| GET, POST | `/api/saved` | Saved items |
| DELETE | `/api/saved/[id]` | Remove one |

Errors: `{ error: { code, message } }`

| Code | Status |
|---|---|
| `VALIDATION` | 400 |
| `NOT_FOUND` (also another workspace's record) | 404 |
| `RATE_LIMITED` | 429 |
| `AI_UNAVAILABLE` | 503 |
| `INTERNAL` | 500 |

## 6. Ownership without accounts
- `/api/session` sets `cue_ws`: a signed, `httpOnly`, `Secure`, `SameSite=Lax` cookie holding a workspace UUID.
- The app calls it once before any other request.
- Every query filters by workspace, including through parent records.
- Clearing cookies loses access to that data. Say so on the Studio Profile page.

## 7. AI layer
```ts
interface AIProvider {
  name: Provider
  model: string
  generateJson(p: { system: string; user: string }, jsonSchema: object, signal: AbortSignal): Promise<unknown>
}
type ErrorKind = 'rate_limit'|'unavailable'|'timeout'|'auth'|'invalid_output'|'bad_request'
```
`runWithFallback(providers, prompt, zodSchema, jsonSchema)` returns `{ data, provider, model }`.

- Each provider gets 20 seconds. Set the route's `maxDuration` to 60.
- Try Groq after `rate_limit`, `unavailable`, `timeout`, `auth` or `invalid_output`.
- Do not fall back after `bad_request`.
- Log `auth` errors clearly. **Change from the first plan:** a bad Gemini key should not take down the demo.
- If both fail, return `AI_UNAVAILABLE`. Write nothing over existing results.
- Always validate with Zod, even when the provider enforces a schema.
- For Groq strict mode, every property is `required` and objects set `additionalProperties: false`.
- Keep user text in the user message, clearly delimited. The system prompt says to treat it as data.

## 8. Security
- Keys live in server environment variables only. `.env*` is git-ignored; `.env.example` holds names.
- Rate limits: 10 AI requests per 10 minutes per IP, and 200 per day in total. Store a hash of the IP.
- Validate every request body. Cap body size.
- Render AI text as plain text. Never use `dangerouslySetInnerHTML`.
- Profile links must start with `https://`.

## 9. Environment
```
DATABASE_URL=
COOKIE_SECRET=
APP_GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
```
`APP_GEMINI_API_KEY` is named with the `APP_` prefix on purpose: in Make's sandbox, `GEMINI_API_KEY` is the platform's own credential, so the app never reads that name.

Check both model IDs and your free-tier limits in the provider consoles before building. Models get retired.
