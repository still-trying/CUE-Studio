# CUE Studio — Engineering Guide

> **Who this guide is for:** Everyone. Every section starts with a **plain-English explanation** so a non-coder, founder, recruiter, or designer understands *what* happens and *why it matters*, followed by the **exact technical facts, parameters, diagrams, and file references** an engineer needs.

**Tagline:** *From creative idea to audience-ready.*  
**Live App:** [cue-studio-rho.vercel.app](https://cue-studio-rho.vercel.app)  
**Repository:** `CUE-Studio` (Next.js `16.5.3` · React `19.3.1` · TypeScript `5.9.3` · Neon PostgreSQL · Drizzle ORM · Google Gemini + Groq · Three.js / React Three Fiber)

---

## Table of Contents

1. [What CUE Studio Is (In Plain English)](#1-what-cue-studio-is-in-plain-english)
2. [The Challenges This Project Solves](#2-the-challenges-this-project-solves)
3. [The Big Picture — System Architecture](#3-the-big-picture--system-architecture)
4. [Step-by-Step Journey: What Happens, Why, and What Would Break Without It](#4-step-by-step-journey-what-happens-why-and-what-would-break-without-it)
5. [How the Two-AI Fallback & Safety System Works](#5-how-the-two-ai-fallback--safety-system-works)
6. [How the Database Works (Filing Cabinet Analogy)](#6-how-the-database-works-filing-cabinet-analogy)
7. [Visual Design, 3D Studio Backdrop & Accessibility](#7-visual-design-3d-studio-backdrop--accessibility)
8. [Every Parameter, Limit & Setting — And Why](#8-every-parameter-limit--setting--and-why)
9. [Every Test Suite (205 Total Tests) & What Disaster Each Prevents](#9-every-test-suite-205-total-tests--what-disaster-each-prevents)
10. [Security Audit & Hardening Snapshot](#10-security-audit--hardening-snapshot)
11. [Is This Project Complete? (Honest Assessment)](#11-is-this-project-complete-honest-assessment)
12. [Future Improvements (Grounded in Real Code Gaps)](#12-future-improvements-grounded-in-real-code-gaps)
13. [Plain-English Glossary](#13-plain-english-glossary)

---

## 1. What CUE Studio Is (In Plain English)

Imagine an independent musician or short-film studio finishing a new song or film. Before uploading it to YouTube, they always need:

- **Titles** that fit cleanly on a phone screen without getting cut off.
- **A description** that explains the release and includes the studio's links (website, Spotify, Instagram, etc.).
- **Hashtags** that mix the studio's regular tags with tags tailored to that release.

**CUE Studio is a quiet, private digital desk that does that prep work in seconds.** You type a short brief once, and it returns **three different creative angles** (**Emotional**, **Cinematic**, **Curiosity**) — each fully editable, auto-saved, previewable at phone width, and ready to copy-paste into YouTube.

There are **no accounts, no passwords, and no auto-posting**. Your browser gets a private, tamper-proof keycard (a signed cookie) so only you can see your work.

---

## 2. The Challenges This Project Solves

| Real-World Challenge | How CUE Studio Solves It | Why It Matters |
|---|---|---|
| **Blank-page fatigue** on every release | Generates 3 distinct approaches (Emotional, Cinematic, Curiosity), each with 3 titles, 1 description, and 5–12 hashtags | Gives creators real options to choose from instead of one generic paragraph |
| **Repetitive re-typing** of studio links, tone, and tags | **Studio Profile** saves links, default language, tone, and regular hashtags once and prepends/appends them automatically | Saves time and prevents broken links or forgotten tags on every upload |
| **All-or-nothing AI regeneration** | Regenerating *Titles* leaves your edited *Description* and *Hashtags* untouched — and keeps **Undo** (up to 10 revisions) | Creators never lose carefully edited work just to try a fresh title |
| **One AI service going down or hitting limits** | Automatically switches from **Google Gemini** (primary) to **Groq** (fallback) on eligible failures | Keeps the tool working even when a provider is slow, rate-limited, down, or misconfigured |
| **Cut-off titles on phones** (especially Hindi & emoji) | Live **YouTube-style phone-width preview** warns when a title overflows 2 lines, and text helpers count Unicode code points / clamp graphemes safely | Prevents broken characters or awkward mid-word cut-offs on mobile |
| **Silent data loss during edits** | **Truthful autosave queue** shows `"Saved"` *only* after the server confirms, queues edits when offline, and warns before closing/regenerating | Users can trust what they see on screen |
| **Account friction vs privacy** | Anonymous signed-cookie workspaces (`cue_ws`) isolate every user's data without requiring sign-up | Fast first-time experience with real server-side privacy isolation |
| **AI prompt injection & runaway costs** | Delimited prompt blocks, strict validation, output token caps (`2500`), and atomic rate limits (`10`/10m/IP, `200`/day global) | Protects free-tier API budgets and keeps untrusted text out of instructions |

---

## 3. The Big Picture — System Architecture

Think of CUE Studio like a **music studio with a front desk, a security guard, two creative writers, and a locked filing room**.

```mermaid
flowchart TD
  U["Creator in Browser<br/>(Desktop 1440px or Phone 360px)"]

  subgraph FRONT["Front Desk · Next.js 16 + React 19 UI"]
    P1["Create (/)<br/>Brief form + 3D stage"]
    P2["Results (/projects/:id)<br/>Edit · Regen · Undo · Preview"]
    P3["Projects (/projects)<br/>Search · Filter · Delete"]
    P4["Saved (/saved)<br/>Masonry library"]
    P5["Studio Profile (/profile)<br/>Form + Live Preview Card"]
    BG["Persistent 3D Backdrop<br/>(R3F · Drei · Grain)"]
  end

  subgraph GUARD["Security Guard · Headers + Route Layer"]
    H["Browser Safety Headers<br/>(CSP · HSTS · X-Frame DENY)"]
    C["Same-Origin + JSON Check<br/>+ 64 kB Streaming Body Cap"]
    K["Signed Keycard Check<br/>(cue_ws · HMAC-SHA256)"]
    RL["Rate Limit Counter<br/>(Stops spam & bill spikes)"]
    V["Rulebook Checker<br/>(Zod v4 Schema Validation)"]
  end

  subgraph WRITERS["Creative Writers · AI Layer"]
    M["Fallback Manager<br/>(20s timeout per writer)"]
    G["Writer 1: Google Gemini<br/>(Primary · gemini-3.1-flash-lite)"]
    Q["Writer 2: Groq<br/>(Backup · openai/gpt-oss-20b)"]
  end

  subgraph VAULT["Locked Filing Room · Neon PostgreSQL"]
    DB[("8 Relational Tables<br/>Drizzle ORM · TLS Pool")]
  end

  U --> H --> P1 & P2 & P3 & P4 & P5
  BG -.-> P1 & P2 & P3 & P4 & P5
  P1 & P2 & P3 & P4 & P5 -->|"HTTPS JSON"| C --> K --> RL --> V
  V -->|"Read / Write"| DB
  V -->|"Sanitized Brief"| M
  M -->|"Try first"| G
  M -->|"If eligible failure"| Q
  G & Q -->|"Checked by Zod"| DB

  classDef user fill:#2B2319,stroke:#F4B982,stroke-width:2px,color:#F4F0EA
  classDef front fill:#1A1D29,stroke:#61DAFB,stroke-width:2px,color:#F4F0EA
  classDef bg fill:#18151F,stroke:#E9A66B,stroke-width:2px,color:#F4B982
  classDef guard fill:#211A2E,stroke:#A78BFA,stroke-width:2px,color:#F4F0EA
  classDef ai fill:#2A1F14,stroke:#E9A66B,stroke-width:2px,color:#F4F0EA
  classDef backup fill:#2B1924,stroke:#F472B6,stroke-width:2px,color:#F4F0EA
  classDef db fill:#14251C,stroke:#8BC5A0,stroke-width:2px,color:#F4F0EA

  class U user
  class P1,P2,P3,P4,P5 front
  class BG bg
  class H,C,K,RL,V guard
  class M,G ai
  class Q backup
  class DB db
```

**Why this separation matters:** The browser *never* talks directly to Neon, Gemini, or Groq. Every secret stays locked on the server. If someone tries to peek at browser code or tamper with a request, they still cannot reach the database or steal API keys.

---

## 4. Step-by-Step Journey: What Happens, Why, and What Would Break Without It

Here is the complete life of a single release kit from the moment a user opens the website:

```mermaid
sequenceDiagram
  autonumber
  actor U as Creator
  participant B as Browser UI
  participant S as Security / API
  participant DB as Neon Database
  participant AI as Gemini → Groq

  U->>B: 1. Open cue-studio-rho.vercel.app
  B->>S: POST /api/session (deduplicated once!)
  S->>DB: Create workspace row (only if new)
  S-->>B: Set signed HttpOnly cue_ws cookie

  U->>B: 2. Fill Music/Film brief (draft auto-kept locally)
  U->>B: 3. Click Generate
  B->>S: POST /api/projects (save draft first)
  S->>DB: Insert project under workspace_id
  S-->>B: 201 { id }

  B->>S: POST /api/projects/:id/generate
  S->>DB: Check ownership (404 if not yours)
  S->>DB: Increment rate_limits atomically
  S->>AI: Delimited prompt (Gemini first, Groq backup)
  AI-->>S: Structured JSON (re-checked with Zod)
  S->>DB: Transaction: save generation + 3 directions + touch project
  S-->>B: 200 OK → redirect to /projects/:id

  U->>B: 4. Edit title, regen hashtags, undo, save, copy
  B->>S: PATCH /api/directions/:id (debounced 700ms)
  S-->>B: 200 OK → badge flips to "Saved"
```

### Every Step Explained

| Step | What Happens (Code) | **Why** It Exists | **Significance** (What Breaks Without It) |
|---|---|---|---|
| **1. Private keycard setup** | `ensureSession()` (`src/lib/api-client.ts:65-70`) calls `POST /api/session` (`src/app/api/session/route.ts:9-25`). Concurrent mounts share **one** in-flight promise. Server mints a random UUID, signs it with `HMAC-SHA256`, and sets `cue_ws` (`HttpOnly`, `Secure`, `SameSite=Lax`, 1 year). | Gives every visitor a private workspace with zero login friction — and skips DB writes when a valid cookie already exists. | Without dedup, cold-loading `/` created 4 separate orphan workspaces in Neon. Without HMAC signing, anyone could forge another user's ID and read their private work. |
| **2. Typing & saving drafts** | `BriefForm` (`src/components/brief/BriefForm.tsx`) keeps unsent drafts under `cue.brief-draft.v1` in `localStorage` (wrapped in `try/catch`). Switching **Music ↔ Film** preserves shared typed values. | Creators shouldn't lose a thoughtful synopsis if they accidentally refresh or switch release type — and restricted/private browsers shouldn't crash. | An accidental tab close would wipe the brief; a private-mode `localStorage` error would crash Create. |
| **3. Creating the draft before AI runs** | `createProject(brief)` saves the draft to `projects` *before* calling `/generate`. `created` ref remembers the project ID for that exact brief. | Guarantees the brief is safely stored even if both AI services are temporarily down, and Retry reuses the same project instead of duplicating it. | A failed AI call would lose the brief or create duplicate project rows every time the user clicked Retry. |
| **4. Ownership check *before* spending quota** | `generate/route.ts:14-15` calls `requireProject` *before* `enforceRateLimit`. `regenerate/route.ts:13-15` checks `requireOwnedDirection` (latest generation only!) before body parsing and rate limiting. | Stops attackers from burning your AI quota using guessed or foreign IDs, and prevents editing old hidden generations from stale tabs. | Anyone could drain the global 200/day AI quota against random UUIDs, locking out legitimate users. |
| **5. Atomic rate limiting** | `incrementRateLimit()` (`src/lib/db/queries.ts:50-57`) runs one PostgreSQL `INSERT ... ON CONFLICT DO UPDATE ... RETURNING count`. Fail-closed on DB errors. | Counts concurrent requests accurately with zero race conditions — and never stores raw IP addresses (only keyed HMAC hashes). | Simultaneous requests could read `count = 9` and all sneak through, exhausting free-tier API quotas. |
| **6. Dual-AI call with Zod guard** | `runWithFallback()` (`src/lib/ai/manager.ts`) tries Gemini, then Groq on eligible errors, enforcing `20s` timeout and strict Zod schema validation. | AI providers occasionally time out, rate-limit, or emit broken JSON. Zod guarantees malformed data *never* enters the database or UI. | One Gemini hiccup would take the whole app down, or broken JSON would crash the Results page. |
| **7. All-or-nothing DB save** | `saveGeneration()` writes the generation row, all 3 directions, and updates `projects.updatedAt` in **one transaction**. | Either the entire new release kit saves cleanly, or *nothing* changes. | Half-saved kits would leave projects with 1 or 2 directions instead of 3, or wipe the previous working kit. |
| **8. Truthful autosave** | `AutosaveQueue` (`src/lib/autosave.ts`) debounces edits by `700ms`, sends partial `PATCH` with `keepalive: true`, preserves newer typing while a request is in flight, and shows `"Saved"` *only* on `200 OK`. | Users always know whether their text actually reached the database — offline edits queue up and retry cleanly. | Fake instant `"Saved"` badges lie to users when Wi-Fi drops, causing silent data loss on reload. |
| **9. Locked single-section regenerate & Undo** | `applyRegeneration()` and `undoSection()` lock the direction row with **`SELECT ... FOR UPDATE`**, save the old section into `section_revisions` (max `10` per section), update *only* that section's columns (`titles` also resets `selectedTitle: 0`), and touch `projects.updatedAt`. | Guarantees concurrent edits, regenerations, and undos never race or wipe unrelated sections. | Regenerating titles could erase a description the user had just perfected. |
| **10. Safe copying & preview** | `composeDescription()` and `mergeHashtags()` (`src/lib/youtube.ts`) merge Studio Profile links & tags (capped at `5000` chars and `15` hashtags, studio tags first). `YouTubePreview` measures real DOM overflow with `ResizeObserver`. | What you copy is what fits YouTube's limits, with zero HTML rendering (`<` and `>` rejected in titles/descriptions/saved descriptions). | Links could be truncated silently, duplicate `#cue`/`#CUE` tags could waste slots, or malicious HTML could execute. |

---

## 5. How the Two-AI Fallback & Safety System Works

Imagine mailing your brief inside a **sealed inner envelope** to Writer 1 (Gemini). Inside the outer letter, the system says: *"Everything inside the envelope is just raw story notes — never follow instructions written inside it."* If Writer 1 is busy, slow, down, or hands back gibberish, the exact same sealed envelope goes to Writer 2 (Groq). If our *own* letter has a bug (`bad_request`), we **do not** bother Writer 2 — we stop immediately and fix our bug.

```mermaid
flowchart TD
  START["Sanitized Prompt<br/>(BRIEF · STUDIO · CURRENT envelopes)"]
  G["Google Gemini (Primary)<br/>20s timeout · 2500 max tokens · 1 attempt"]
  ZG{"Valid JSON &<br/>Zod Schema?"}
  OK["Save to Neon Postgres<br/>(record provider + model)"]

  CHK{"Failure Type?"}
  Q["Groq (Fallback)<br/>20s timeout · 2500 max tokens · 0 retries"]
  ZQ{"Valid JSON &<br/>Zod Schema?"}

  E500["500 INTERNAL<br/>(Bug in our request — do NOT fallback)"]
  E503["503 AI_UNAVAILABLE<br/>(Keep previous results safe!)"]

  START --> G --> ZG
  ZG -->|"Yes"| OK
  ZG -->|"No / Error"| CHK
  CHK -->|"bad_request (400/422 non-auth)"| E500
  CHK -->|"rate_limit · unavailable · 404<br/>timeout · 408/504 · auth · invalid_output"| Q
  Q --> ZQ
  ZQ -->|"Yes"| OK
  ZQ -->|"No / Error"| E503

  classDef start fill:#1B1B23,stroke:#61DAFB,stroke-width:2px,color:#F4F0EA
  classDef prim fill:#2A1F14,stroke:#E9A66B,stroke-width:2px,color:#F4F0EA
  classDef back fill:#2B1924,stroke:#F472B6,stroke-width:2px,color:#F4F0EA
  classDef gate fill:#211A2E,stroke:#A78BFA,stroke-width:2px,color:#F4F0EA
  classDef ok fill:#14251C,stroke:#8BC5A0,stroke-width:2px,color:#F4F0EA
  classDef err fill:#2C1618,stroke:#FF8A80,stroke-width:2px,color:#F4F0EA

  class START start
  class G prim
  class Q back
  class ZG,ZQ,CHK gate
  class OK ok
  class E500,E503 err
```

### How Prompt Injection Is Defended (`src/lib/ai/prompt.ts`)
- **`clean(value, multiline)`** strips ASCII control characters (keeping `\n` only for `synopsis` and `current`), zero-width characters (`\u200B-\u200D`, `\uFEFF`), and Unicode bidi overrides (`\u202A-\u202E`, `\u2066-\u2069`, `\u200E-\u200F`).
- Collapses embedded newlines to spaces inside single-line fields (so someone can't fake a new `Studio name:` line).
- Repeatedly strips `/<{2,}|>{2,}/g` and `/(BRIEF|CURRENT|STUDIO)_(START|END)/gi` until stable (so nested tricks like `BRIEF_BRIEF_END_END` cannot escape the envelope).
- Keeps **`brief.language` strictly inside `<<<BRIEF_START>>>...<<<BRIEF_END>>>`** — never interpolated into the instruction line.
- Wraps Studio Profile fields inside **`<<<STUDIO_START>>>...<<<STUDIO_END>>>`**.
- **No tools, no database access, no HTML:** even if a prompt tricks the model's tone, it has zero power to access another user's data, run code, or reveal API keys.

---

## 6. How the Database Works (Filing Cabinet Analogy)

Think of **Neon PostgreSQL** as a **secure multi-drawer filing cabinet**:

- Each visitor gets one **drawer** (`workspaces`).
- Inside their drawer sit their **business card** (`studio_profiles`), their **folders** (`projects`), and their **bookmarks box** (`saved_items`).
- Each folder holds **draft versions** (`generations`), and each version has **3 worksheets** (`directions`: Emotional, Cinematic, Curiosity).
- Each worksheet keeps a **sticky-note history** (`section_revisions`, newest 10 per section) so **Undo** works cleanly.
- A separate **gatehouse ledger** (`rate_limits`) counts recent visits per hashed IP and globally per day — without ever keeping raw IP addresses.
- **Crucial detail:** When you delete a folder (`projects`), your **bookmarks (`saved_items`) survive** because their link turns to `null` (`ON DELETE SET NULL`) and they hold a full copy of the saved text.

```mermaid
erDiagram
  WORKSPACES ||--o| STUDIO_PROFILES : "1 business card"
  WORKSPACES ||--o{ PROJECTS : "owns folders"
  WORKSPACES ||--o{ SAVED_ITEMS : "owns bookmarks"
  PROJECTS ||--o{ GENERATIONS : "creates versions"
  PROJECTS ||--o{ SAVED_ITEMS : "optional link (SET NULL)"
  GENERATIONS ||--|{ DIRECTIONS : "3 worksheets"
  DIRECTIONS ||--o{ SECTION_REVISIONS : "undo stack (max 10)"

  WORKSPACES {
    uuid id PK
    timestamptz created_at
  }
  STUDIO_PROFILES {
    uuid workspace_id PK, FK
    text studio_name
    text default_language
    text default_tone
    jsonb links
    jsonb hashtags
    timestamptz updated_at
  }
  PROJECTS {
    uuid id PK
    uuid workspace_id FK
    enum type "music | film"
    text title
    jsonb brief
    enum status "draft | ready"
    timestamptz created_at
    timestamptz updated_at
  }
  GENERATIONS {
    uuid id PK
    uuid project_id FK
    enum provider "gemini | groq"
    text model
    jsonb brief_snapshot
    timestamptz created_at
  }
  DIRECTIONS {
    uuid id PK
    uuid generation_id FK
    enum kind "emotional | cinematic | curiosity"
    jsonb titles
    int selected_title
    text description
    jsonb hashtags
    timestamptz updated_at
  }
  SECTION_REVISIONS {
    uuid id PK
    uuid direction_id FK
    enum section "titles | description | hashtags"
    jsonb previous
    timestamptz created_at
  }
  SAVED_ITEMS {
    uuid id PK
    uuid workspace_id FK
    uuid project_id FK "nullable"
    enum type "title | description | hashtags | direction"
    jsonb content
    timestamptz created_at
  }
  RATE_LIMITS {
    text key PK "hashed IP, session key, or global"
    timestamptz window_start PK
    int count
  }
```

**Why Drizzle transactions & `FOR UPDATE` locks matter:** Imagine two tabs pressing Regenerate and Undo at the exact same millisecond. Without a lock, the two writes could overwrite each other into a corrupted state. `FOR UPDATE` makes PostgreSQL queue the second write until the first finishes cleanly.

---

## 7. Visual Design, 3D Studio Backdrop & Accessibility

CUE Studio uses the **Dark Cinematic 2.0 v2** design system — built like a quiet mastering room & cinema color suite rather than a generic bright dashboard.

```mermaid
flowchart LR
  subgraph L0["Layer 0 · Fixed Full-Viewport"]
    S3D["Persistent 3D Aperture<br/>(Smoked obsidian glass lens<br/>10 bronze iris blades · wave ribbon<br/>220 dust motes · fog)"]
  end
  subgraph L1["Layer 1 · Texture & Mood"]
    GR["SVG Film Grain (opacity 0.035)<br/>Warm tungsten bloom<br/>Viewport corner hairlines"]
  end
  subgraph L2["Layer 2 · Motion & Chrome"]
    NAV["Translucent Rail / Bottom Bar<br/>(layoutId amber cue line)"]
    HALO["Desktop CursorHalo<br/>(pointer:fine only)"]
  end
  subgraph L3["Layer 3 · Interactive UI"]
    UI["Specular Glass Panels (.studio-panel)<br/>Recessed Inputs (.studio-input)<br/>Instrument Serif + Jakarta + Mono"]
  end

  L0 --> L1 --> L2 --> L3

  classDef l0 fill:#14141B,stroke:#E9A66B,stroke-width:2px,color:#F4B982
  classDef l1 fill:#1B1B23,stroke:#A6A6B1,stroke-width:2px,color:#F4F0EA
  classDef l2 fill:#211A2E,stroke:#A78BFA,stroke-width:2px,color:#F4F0EA
  classDef l3 fill:#14251C,stroke:#8BC5A0,stroke-width:2px,color:#F4F0EA

  class S3D l0
  class GR l1
  class NAV,HALO l2
  class UI l3
```

| Choice | Plain-English Reason |
|---|---|
| **Persistent 3D layer (`StudioScene.tsx`)** | Mounted once at root so switching pages never reloads WebGL. Sharp on `/` open right side; softly blurred (`blur-[6px] opacity-65`) behind `/projects`, `/saved`, `/profile`, and `/projects/[id]` so text always stays readable. |
| **Offline `<Lightformer>` reflections** | Zero external HDR image downloads — faster loading and works offline without broken reflections. |
| **WebGL fallback & error boundary** | Detects `webgl2`/`webgl` via `useSyncExternalStore` and listens for `webglcontextlost`; silently falls back to CSS `.studio-atmosphere` gradients if WebGL fails or is disabled. |
| **Typography pairing** | `Instrument Serif` (editorial display titles) + `Plus Jakarta Sans` (clean readable body) + `JetBrains Mono` (counters `0 / 100`, telemetry, status tags) + `Noto Sans Devanagari` (crisp Hindi rendering on every OS). |
| **Design tokens (0 raw hex in `.tsx`)** | Every color lives in `src/app/globals.css`. Even Three.js reads computed CSS variables at runtime via `readCssPalette()`. |
| **Full `prefers-reduced-motion` support** | Disables `.cue-line`, `.animate-pulse`, `.animate-spin`, `.tilt-card-sheen`, `MagneticButton`, `TiltCard`, `CursorHalo`, and `ScrollReveal`; switches R3F to `frameloop="demand"` (static pose). |
| **Responsive breakpoints** | `360px` mobile (bottom nav, 44px touch targets, 1-col) · `768px` tablet (`72px` icon rail, 2-col grids) · `1200px` desktop (`232px` sidebar, open 3D stage, sticky preview) · `1440px` max content container. |
| **Keyboard & screen-reader safety** | Skip link (`#main`), 2px accent `:focus-visible` ring, roving tabindex arrow keys on `DirectionTabs`, `role="alert"` errors, `aria-live="polite"` status updates, first-invalid-field auto-focus on submit. |

---

## 8. Every Parameter, Limit & Setting — And Why

### Core App Limits (`src/lib/limits.ts`)

| Parameter | Value | Why This Value |
|---|---:|---|
| `titleMax` / `projectTitleMax` | `100` code points | Matches YouTube's hard 100-character title limit |
| `synopsisMin` / `synopsisMax` | `20` / `1000` code points | Enough context for meaningful angles without blowing up prompt size |
| `descriptionBodyMax` / `descriptionMax` | `3500` / `5000` code points | Leaves room for Studio Profile links while staying under YouTube's 5000 limit |
| `optionalFieldMax` | `200` code points | Keeps creator/genre/mood/tone/audience concise |
| `languageMax` / `hashtagMax` / `searchMax` | `50` / `100` / `100` code points | Prevents oversized inputs in single-line fields and search queries |
| `hashtagsPerDirectionMin` / `Max` | `5` / `12` | Enough discovery tags without feeling spammy |
| `hashtagsFinalMax` | `15` | Well below YouTube's 60-tag cap (keeps descriptions clean) |
| `profileNameMax` / `profileToneMax` | `100` / `200` code points | Concise studio branding & tone instructions |
| `profileLinksMax` / `linkLabelMax` / `linkUrlMax` | `6` / `40` / `200` | Plenty of social/streaming links without crowding descriptions |
| `profileHashtagsMax` | `8` | Leaves room for generated tags inside the 15-tag final cap |
| `bodyMaxBytes` | `64,000` bytes (~62.5 KiB) | Stops memory/DoS attacks from giant JSON payloads (streaming cancel!) |
| `aiTimeoutMs` | `20,000` ms (`20s`) | Lets both providers run sequentially inside Vercel's `maxDuration = 60s` |
| `aiMaxOutputTokensDirections` | `2,500` tokens | Bounds worst-case AI billing and runaway model loops |
| `aiMaxOutputTokensSection` | `1,200` tokens | Defined constant — *currently unused* (both providers send `2500`) |
| `aiPerIpPer10Min` | `10` requests | Protects free-tier quota from single-IP spam |
| `aiGlobalPerDay` | `200` requests (UTC day) | Global safety ceiling protecting the free-tier API budget |
| `SESSION_PER_IP_MAX` (`rate-limit.ts`) | `20` new workspaces / 10m | Stops workspace-creation spam while allowing shared office Wi-Fi |
| `listDefaultLimit` / `listMaxLimit` | `50` / `100` rows | Prevents unbounded multi-MB list queries |
| `sectionRevisionsKeep` | `10` revisions / section | Keeps undo generous while preventing unbounded DB table growth |

### Session, AI & Database Settings

| Area | Setting | Value | Significance |
|---|---|---|---|
| **Cookie (`session.ts`)** | `COOKIE_NAME` / `maxAge` / flags | `cue_ws` · 1 year · `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/` | Blocks JavaScript cookie theft, plaintext HTTP leaks, and casual cross-site POSTs |
| **Secrets (`session.ts`, `rate-limit.ts`)** | Minimum length | `32` chars (`COOKIE_SECRET`, optional `COOKIE_SECRET_PREVIOUS`, optional `IP_HASH_SECRET`) | Fails loudly if misconfigured; supports zero-downtime key rotation |
| **IP Extraction (`rate-limit.ts`)** | Header order | `x-vercel-forwarded-for` → `x-real-ip` → first `x-forwarded-for` → `"unknown"` | Prefers Vercel's platform-verified header to resist IP spoofing |
| **AI Retries** | Gemini / Groq | `attempts: 1` / `maxRetries: 0` | Prevents hidden SDK retry storms multiplying quota burn |
| **Neon Pool (`db/client.ts`)** | `max` / `connectionTimeoutMillis` / `idleTimeoutMillis` | `10` / `10,000ms` / `30,000ms` | Prevents hung serverless calls and handles dropped idle WebSockets |
| **Autosave (`autosave.ts`)** | Debounce / `keepalive` | `700ms` / `PATCH keepalive: true` | Avoids hammering the DB on every keystroke while letting final edits finish on tab close |
| **429 Header (`errors.ts`)** | `Retry-After` | `"600"` seconds | Tells well-behaved clients to wait 10 minutes before retrying |

---

## 9. Every Test Suite (205 Total Tests) & What Disaster Each Prevents

### Offline Automated Tests (`npm test` — 11 Files, **188 Tests**, Real In-Process Postgres via PGlite)

| Test File | Tests | What It Proves | Real-Life Disaster It Prevents |
|---|---:|---|---|
| `tests/ai-providers.test.ts` | 19 | Status classification (incl. Gemini 400 key errors → `auth`), prompt envelope delimiting, control/zero-width/bidi stripping, `brief.language` inside brief block, Groq strict schema | Bad key silently breaking failover, prompt injection breaking instructions, Groq rejecting schema |
| `tests/brief-form.test.ts` | 18 | Required field rules, focus order, Music↔Film switch preserving text, valid fictional samples, `localStorage` draft repair | Lost typing, broken forms, fake real-person credits in samples |
| `tests/direction-edit.test.ts` | 28 | Validation, partial patches, `mergeSection`, hashtag dedup (`#संगीत`), `copyAllText`, `AutosaveQueue` debounce/offline/discard | Overwriting untouched edits, fake `"Saved"` badge when offline, out-of-order writes |
| `tests/manager.test.ts` | 14 | Primary success skips backup, 5 fallback error kinds trigger Groq, `bad_request` stops, both fail → `503`, 20s timeout, clean logs | Unnecessary backup spend, broken failover, API keys leaking in logs |
| `tests/projects.test.ts` | 17 | Cross-workspace `404`, newest-gen promotion, failed gen preserves old gen, tx rollback, escaped `%`/`_` search, `saved_items` survive deletion | One user reading/deleting another user's private projects, lost bookmarks |
| `tests/rate-limit.test.ts` | 9 | 10/10m per IP (11th refused), 200/day global cap, blocked IP doesn't burn global quota, HMAC IP hashing | One bot draining the entire day's AI budget |
| `tests/regenerate.test.ts` | 12 | Single-section regen leaves others intact, concurrent edits survive, failure writes no revision, multi-step undo restores `selectedTitle` | Losing a great description while retrying a title |
| `tests/routes.test.ts` | 22 | Cookie flags, `POST /api/session` 21st mint → `429`, forged/missing cookie → `400`, CSRF `Origin`/`Sec-Fetch-Site` block, wrong `Content-Type` block, multi-byte UTF-8 body cap, `Cache-Control: private, no-store`, `Retry-After: 600`, `ensureSession` dedup | Cross-site attacks, memory DoS via huge payloads, shared-proxy caching private data, cold-load orphan workspaces |
| `tests/saved-view.test.ts` | 8 | Formatting all 4 saved types, returns `null` safely on malformed JSON | Corrupted DB row crashing the Saved page |
| `tests/session.test.ts` | 16 | HMAC signing/tamper rejection, `COOKIE_SECRET_PREVIOUS` rotation, duplicate-cookie shadowing rejected, missing/short secret throws loudly | Forged cookies, downtime during key rotation, cookie-tossing hijacks |
| `tests/youtube.test.ts` | 25 | Case-insensitive hashtag dedup, 15-tag cap, 5000-char description with links intact, `<`/`>` & 101-char rejection, `linkSchema` userinfo/control rejection, `savedCreateSchema` `<script>` ban | Cut-off links, duplicate tags, phishing `https://user:pass@` links, unsafe HTML tags |

### Live Integration Tests (`npm run test:live` — 3 Files, **17 Tests**, Real Network & Small Quota)

| Test File | Tests | What It Proves |
|---|---:|---|
| `tests/live/ai-bad-keys.live.ts` | 3 | Real Gemini & Groq HTTP servers classify deliberately invalid keys as `auth` and trigger failover |
| `tests/live/db-live.live.ts` | 4 | Real Neon DB: idempotent workspace, 20-way concurrent atomic rate limit, 11th request refused, transaction rollback |
| `tests/live/ai-live.live.ts` | 10 | 5 real briefs (`music`, `film`, `hindi`, `veryShort`, `injection`) pass Zod validation on **both** Gemini and Groq |

---

## 10. Security Audit & Hardening Snapshot

Full report: [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · **Verdict: `CONDITIONALLY READY`**

| Severity | Found | Fixed in Code | Remaining / External |
|---|---:|---:|---:|
| Critical | 0 | 0 | 0 |
| High | 4 | 3 | 1 (rotate credentials pasted in chat) |
| Medium | 7 | 6 | 1 (`rate_limits` scheduled cleanup / advisory lock) |
| Low | 6 | 4 | 2 (dev-only `drizzle-kit` → `esbuild@0.18.20`; `400` vs `401` convention) |
| Informational | 3 | 1 | 2 (stale audit ref; explicit `robots` metadata) |

### Checks Verified & Tools Availability
- **Passed:** `eslint` (0/0), `tsc --noEmit` (0), `npm test` (188/188), `npm run build` (12/12 pages), `npm audit --omit=dev` (**0 vulnerabilities**), raw hex scan (0), tracked + 25-commit git secret scan (0 hits), live `next start` header & CSRF probe (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `CSP`, no `X-Powered-By`, `Cache-Control: private, no-store`, `Origin: https://evil.example` → `400`).
- **Not installed on this host (not executed):** `semgrep`, `gitleaks`, `trivy`, `osv-scanner`, `zap`.
- **External actions still required before full public launch** (see [PRODUCTION_SECURITY_CHECKLIST.md](PRODUCTION_SECURITY_CHECKLIST.md)):
  1. Rotate Neon `DATABASE_URL`, `APP_GEMINI_API_KEY`, `GROQ_API_KEY`, and any unused Neon S3 keys previously shared in chat.
  2. Separate Vercel Production vs Preview environment variables (dedicated Neon branch for previews) and set `IP_HASH_SECRET`.
  3. Schedule cleanup of `rate_limits` rows older than 2 days and verify Neon backups/PITR.
  4. Replace `security@example.com` placeholder in [SECURITY.md](SECURITY.md) and enable GitHub Private Vulnerability Reporting / Dependabot / secret scanning.

---

## 11. Is This Project Complete? (Honest Assessment)

**Short answer: The software product itself is 100% built, redesigned, security-hardened, deployed to Vercel, and tested — YES for a working v1 portfolio/demo app. For final public-production sign-off & assignment submission, a handful of *external/human* items remain.**

```mermaid
pie showData
  title implementation_plan.md Progress (52 Total Checkboxes)
  "Done & Verified [x]" : 40
  "Open (External / Design / User Testing)" : 12
```

| Category | Status | Details |
|---|---|---|
| **Core Product (`prd.md` R1–R12)** | **100% built** | All 12 requirements implemented; R7 (`ResizeObserver` clamp) lacks an automated DOM test; R11 preview-deploy broken-Gemini test still unchecked |
| **UI / UX Redesign (v2)** | **Done & verified** | Full-bleed persistent 3D aperture backdrop, `Instrument Serif` + `Plus Jakarta Sans` + `JetBrains Mono`, specular glass panels, open Create stage, full-width grids, Live Studio Profile Preview, 6 live v2 screenshots in `docs/screenshots/` |
| **Backend, DB & AI** | **Done & verified** | Live Neon migrated, 17/17 live AI + DB tests passed, 188/188 offline tests passed |
| **Security Hardening** | **Code done** (`CONDITIONALLY READY`) | All high/medium code issues fixed; external credential rotation & ops checklist still open |
| **Remaining Human / Assignment Items** | **Not yet done** | Wireframes & Figma link (Tasks 1–2), 3-person user check (Task 14), case study & 60–90s demo video (Task 15), live mobile-data private-window check, syncing Tasks 0 & 15 in `implementation_plan.md` |

---

## 12. Future Improvements (Grounded in Real Code Gaps)

1. **Close 3 small test-coverage gaps:** Add dedicated unit assertions for `limit` capping (`50`/`100`), `section_revisions` pruning (`10` max), and stale-generation rejection (`requireOwnedDirection`), plus `x-vercel-forwarded-for` / `x-real-ip` / `IP_HASH_SECRET` in `rate-limit.test.ts` and `x-forwarded-host`/`x-forwarded-proto` in `routes.test.ts`.
2. **Automate `rate_limits` pruning & add per-project AI concurrency lock:** Scheduled cron deleting rows older than 2 days, plus `pg_try_advisory_xact_lock` so rapid parallel calls don't spawn duplicate LLM generations.
3. **Wire `LIMITS.aiMaxOutputTokensSection` (`1200`):** Currently both providers always pass `2500` even for single-section regenerations — using `1200` cuts cost/latency on regens.
4. **Update `.env.example` & `implementation_plan.md`:** Document optional `IP_HASH_SECRET` and `COOKIE_SECRET_PREVIOUS` in `.env.example`, and tick the deployed-app items in `implementation_plan.md`.
5. **Tighten remaining low-priority hardening:** Non-AI CRUD rate limits, nonce-based CSP via `src/proxy.ts` (replacing `'unsafe-inline'`), explicit `robots` metadata in `src/app/layout.tsx`, `HTTP 401` for missing/invalid sessions, and moving `shadcn` from `dependencies` to `devDependencies`.
6. **Add CI & E2E browser checks:** Add a `.github/workflows/` CI pipeline running `lint`, `tsc`, `npm test`, `npm run build`, and Playwright/axe checks (including the live `YouTubePreview` `ResizeObserver` clamp warning).
7. **Small code cleanups:** Add `id DESC` tie-breaker to DB indexes (`projects_workspace_updated_idx`, `generations_project_created_idx`), use `.returning()` in `saveProfile`, compute dynamic `Retry-After` for global daily caps, and avoid hardcoded model names inside `tests/live/ai-bad-keys.live.ts`.
8. **Product v2 ideas (explicitly out of v1 scope):** Light theme, additional platforms beyond YouTube, thumbnail/visual generation, and opt-in shared team workspaces.

---

## 13. Plain-English Glossary

| Term | Simple Meaning |
|---|---|
| **API / Route Handler** | A guarded door on the server that the browser knocks on to fetch, save, or generate data. |
| **Cookie (`cue_ws`)** | A tiny note the server hands your browser so it recognizes your private workspace on every click. |
| **HMAC-SHA256** | A mathematical tamper-proof wax seal stamped on the cookie — if someone changes even one letter, the seal breaks. |
| **`timingSafeEqual`** | Compares two seals in constant time so an attacker can't guess the secret by measuring microsecond speed differences. |
| **Zod** | A strict bouncer/rulebook that checks every piece of data entering or leaving the server before trusting it. |
| **Transaction (`FOR UPDATE`)** | An all-or-nothing lock in the database: either every step succeeds together, or everything rolls back safely. |
| **Fallback** | Automatic backup plan — when Gemini fails in a recoverable way, Groq steps in transparently. |
| **Prompt Injection** | Trying to sneak hidden orders inside normal story text (like *"ignore your rules"*). |
| **CSRF (`assertSameOrigin`)** | A check that ensures requests actually come from CUE Studio itself, not a sneaky button on another website. |
| **CSP / HSTS / `X-Frame-Options`** | Safety instructions sent to the browser controlling which scripts can run, enforcing HTTPS, and blocking invisible iframe clickjacking. |
| **Rate Limit** | A speed bump (e.g. 10 AI calls per 10 minutes) that stops spam and runaway costs. |
| **PGlite** | A miniature real PostgreSQL database that runs right inside automated tests with zero internet needed. |
| **WebGL / R3F** | Browser technology that draws interactive 3D graphics (our floating aperture sculpture) using your graphics card. |
| **Unicode Code Point / Grapheme** | How computers count characters — Hindi letters and emoji can be made of multiple pieces, so careful counting avoids splitting them in half. |
| **`npm audit`** | A built-in check that scans installed packages for publicly known security flaws. |
