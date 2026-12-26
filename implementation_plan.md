# CUE Studio Implementation Plan

> Work one task at a time, in order. Tick a box only after checking it.

**Goal:** A deployed tool that turns a song or film brief into an editable YouTube release kit.
**Architecture:** Next.js route handlers in front of Neon and two AI providers.
**Spec:** `prd.md`, `ARCHITECTURE.md`, `FLOWS.md`, `DESIGN.md`, `schema.md`

## Global constraints
- TypeScript strict. Types and limits come from `lib/schemas.ts` and `lib/limits.ts`.
- Keys stay on the server. Every query is scoped to a workspace.
- Works at 360 px. Text on accent is `#111116`.
- Every task ends with `npm test`, `npm run build` and a commit.

## Review focus
1. AI returns a title over 100 characters or with `<`: reject, then fall back.
2. Brief contains "ignore your instructions": treated as brief text.
3. Hindi text and emoji: counted and clamped without broken characters.
4. User edits while a regeneration runs: other sections keep the edits.
5. Another workspace's ID in a URL or request: `NOT_FOUND`.

## Phase 0: Walking skeleton
### Task 0: Deploy an empty app
- [ ] Confirm the company's deadline and submission format
- [x] Create the Next.js app with Tailwind, shadcn/ui and Vitest
- [x] Add `.gitignore` (with `.env*`) and `.env.example` (with `!.env.example` in `.gitignore`)
- [ ] Push to GitHub, deploy to Vercel, open the live link on a phone

## Phase 1: Design
### Task 1: Flow and wireframes
- [ ] Sketch Create and Results, desktop and mobile
- [ ] Ask one or two people to talk through the sketch; note what confused them

### Task 2: Figma
- [ ] Build the tokens, components and screens listed in `DESIGN.md` section 10
- [ ] Check contrast and link the prototype in the README

## Phase 2: Core logic
### Task 3: Schemas and YouTube formatting
**Files:** `lib/schemas.ts`, `lib/limits.ts`, `lib/youtube.ts`, `tests/youtube.test.ts`
**Produces:** `briefSchema`, `directionsSchema`, `composeDescription(d: string, links: Link[]): string`, `mergeHashtags(studio: string[], generated: string[]): string[]`

- [x] Test `merges hashtags without case duplicates`: `(['#CUE'], ['#cue','#Film'])` gives `['#CUE','#Film']`
- [x] Test `caps hashtags at 15`, studio tags kept first
- [x] Test `keeps the composed description within 5000` with all links intact
- [x] Test `rejects a 101 character title` and `rejects < or >`
- [x] Test `requires a 20 character synopsis`
- [x] Implement until all pass

### Task 4: AI providers and fallback
**Files:** `lib/ai/{types,prompt,gemini,groq,manager}.ts`, `tests/manager.test.ts`
**Produces:** `runWithFallback<T>(providers: AIProvider[], p: Prompt, schema: ZodType<T>, jsonSchema: object): Promise<{data:T; provider:Provider; model:string}>`

- [x] Test with fake providers: success never calls the second
- [x] Test each of `rate_limit`, `unavailable`, `timeout`, `auth`, `invalid_output` calls the second
- [x] Test `bad_request` does not
- [x] Test both failing throws `AI_UNAVAILABLE`
- [x] Implement the manager, then each provider from its current docs
- [x] Write the prompt: three direction rules, facts only, brief is data
- [x] Run 5 real briefs (music, film, Hindi, very short, injection attempt) on both providers

## Phase 3: Backend
### Task 5: Database, session, rate limit
**Files:** `lib/db/*`, `lib/session.ts`, `lib/rate-limit.ts`, `lib/errors.ts`, `app/api/session/route.ts`
**Produces:** `requireWorkspace(req): Promise<string>`, `checkRateLimit(ipHash: string): Promise<boolean>`

- [x] Create the Neon database and migrate `schema.md`
- [x] Test a tampered cookie is rejected
- [x] Test the 11th request in 10 minutes is refused

### Task 6: Project and generation routes
**Files:** `app/api/projects/**`
- [x] Test another workspace gets `NOT_FOUND` for read, update, delete, generate
- [x] Test a failed generation leaves the earlier one current
- [x] Implement routes; save generation and directions in one transaction

## Phase 4: Main interface
### Task 7: Layout and Create
- [x] Tokens, fonts, sidebar and bottom bar
- [x] Brief form with type switch, validation, draft kept, example brief
- [x] Verify by keyboard only and at 360 px

### Task 8: Results, edit, copy
- [x] `PATCH /api/directions/[id]` with autosave
- [x] Tabs, title choice, editors, counts, Copy and Copy all
- [x] Verify edits survive a refresh

### Task 9: Regenerate and undo
- [x] Test regenerating titles leaves description and hashtags identical
- [x] Test undo restores the previous titles
- [x] Build both routes and section loading states

### Task 10: YouTube preview
- [x] Preview card using `composeDescription` and `mergeHashtags`
- [x] Verify long Hindi and emoji titles clamp cleanly

**Checkpoint:** the product is submittable if it is also tested and documented.

## Phase 5: Reuse features
### Task 11: Studio profile
- [x] Route and page; reject non-`https://` links (test)
- [x] Verify a changed link appears in the next copy

### Task 12: Projects and Saved
- [x] Search, filters, status, delete confirmation
- [x] Save, copy, remove
- [x] Test saved items survive project deletion

## Phase 6: Finish
### Task 13: States and accessibility
- [x] Every state in `FLOWS.md` sections 8 and 9
- [ ] Break the Gemini key on a preview deploy and confirm Groq answers
- [x] Lighthouse accessibility 95 or more (Create, Projects, Saved, Profile: 100. Results needs live data, so it was checked with axe, Lighthouse's engine: 0 violations)

### Task 14: User check
- [ ] Watch 3 people complete one release kit without help
- [ ] Fix the two biggest problems and note them for the case study

### Task 15: Submission
- [x] README: problem, live link, screenshots, setup, decisions, data note, next steps (live link: not deployed yet)
- [ ] Case study: assumption, flow, wireframes, Figma, what testing changed
- [ ] Video, 60–90 seconds: problem, full run, regenerate, preview, profile
- [ ] Open the live link in a private window on mobile data, then submit
