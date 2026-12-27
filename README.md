<div align="center">

# CUE Studio

**From creative idea to audience-ready.**

An interactive dark-cinematic release studio that turns a short song or film brief into an editable YouTube release kit — **three creative directions**, **live phone-width preview**, **single-section regenerate with undo**, and **automatic Gemini → Groq failover**.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-0D0D12?style=for-the-badge&logo=nextdotjs&logoColor=F4F0EA)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-1B1B23?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3_Strict-1B1B23?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Neon](https://img.shields.io/badge/Neon-PostgreSQL-14141B?style=for-the-badge&logo=postgresql&logoColor=8BC5A0)](https://neon.tech/)
[![Three.js](https://img.shields.io/badge/R3F_/_Three.js-0.188-14141B?style=for-the-badge&logo=threedotjs&logoColor=E9A66B)](https://threejs.org/)
[![Tests](https://img.shields.io/badge/Tests-188%2F188_Passing-1B1B23?style=for-the-badge&logo=vitest&logoColor=8BC5A0)](#quality--verification)
[![Security](https://img.shields.io/badge/Prod_Audit-0_Vulnerabilities-1B1B23?style=for-the-badge&logo=shield&logoColor=E9A66B)](SECURITY_AUDIT.md)
[![License](https://img.shields.io/badge/License-MIT-30303A?style=for-the-badge)](LICENSE)

[**Live App**](https://cue-studio-rho.vercel.app) · [**Screenshots**](#screenshots) · [**Security Audit**](SECURITY_AUDIT.md) · [**AI Security**](AI_SECURITY.md) · [**Quick Start**](#quick-start) · [**API Reference**](#api-reference)

</div>

---

## Overview

Every song or short film release needs YouTube titles, a description, and hashtags. Writing them from scratch each time is repetitive, and studio links, tone, and regular tags get re-entered by hand.

**CUE Studio** removes that friction inside a dark-cinematic workspace with a persistent full-viewport 3D kinetic aperture backdrop (`PersistentStudioProvider` + `.studio-grain`) — **no accounts, no sign-up walls, and no publishing integrations**. Your data lives in a private workspace scoped by a signed `HttpOnly` cookie.

### Three Creative Directions

| Direction | Approach | Output per Direction |
|---|---|---|
| **Emotional** | Leads with feeling and human story | 3 titles · 1 description · 5–12 hashtags |
| **Cinematic** | Leads with imagery, mood, and craft | 3 titles · 1 description · 5–12 hashtags |
| **Curiosity** | Opens with an intriguing question or hook | 3 titles · 1 description · 5–12 hashtags |

### Key Features

| Area | Capability |
|---|---|
| **Create (`/`)** | Music / Film switch keeping shared fields, draft saved in browser `localStorage`, example brief loader, glass brief console beside an open full-bleed 3D aperture stage with floating HUD (`CreateHud.tsx`) |
| **Results (`/projects/[id]`)** | Tabbed directions with animated amber cue line, inline editing with truthful autosave (`AutosaveQueue` + offline retry), status toggle (`Mark as ready` / `Back to draft`), single-section regenerate without clobbering other edits, Undo (up to 10 revisions), `Copy` & `Copy all` |
| **Preview** | Phone-width YouTube-style approximation (`TiltCard`), live 2-line title clamp warning (DOM overflow check via `ResizeObserver`), expandable description with studio links & merged hashtags |
| **Projects (`/projects`)** | Full-width responsive studio grid (`max-w-6xl`), search (escaped `ilike`), filter by type/status, status badge (`Draft`/`Ready`), delete confirmation |
| **Saved (`/saved`)** | Full-width masonry library (`columns-1/2/3`), filter by type, copy/remove — **items survive project deletion** (`ON DELETE SET NULL`) |
| **Studio Profile (`/profile`)** | 2-column split with a **Live Studio Preview Card** updating in real time (showing `Saved`/`Unsaved` state); HTTPS-only links, default language/tone, regular hashtags prepended to every copy |

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser · Next.js 16 + React 19"]
    UI["Pages & Specular Glass UI<br/>(Create · Projects · Saved · Profile)"]
    R3F["Persistent 3D Backdrop<br/>(R3F · Drei · Three.js · Grain)"]
    AC["api-client.ts + autosave.ts<br/>(In-flight session dedup + queue)"]
    UI --- R3F
    UI --> AC
  end

  subgraph Edge["Security & Validation Controls"]
    HDR["Security Headers<br/>(CSP · HSTS · X-Frame DENY · nosniff)"]
    CSRF["assertSameOrigin + Content-Type*<br/>+ Streaming Byte Cap"]
    AUTH["Signed cue_ws Cookie<br/>(HMAC-SHA256 · timingSafeEqual)"]
    RL["Atomic Rate Limiter<br/>(Per-IP · Global · Session mint)"]
    ZOD["Zod v4 Validation<br/>(Strict Trust Boundary)"]
    HDR --> CSRF
    CSRF --> AUTH
    CSRF --> RL
    AUTH --> ZOD
    RL --> ZOD
  end

  subgraph Server["Serverless Data & AI Layer"]
    DB[("Neon PostgreSQL<br/>Drizzle ORM · TLS Pool")]
    MGR["AI Fallback Manager<br/>(20s Timeout · Schema Validation)"]
    GEM["Google Gemini<br/>(Primary · 2500 tok cap · 1 attempt)"]
    GRQ["Groq<br/>(Fallback · 2500 tok cap · 0 retries)"]
    MGR -->|"1st try"| GEM
    MGR -->|"eligible failure"| GRQ
  end

  AC -->|"HTTPS / JSON"| HDR
  ZOD -->|"workspace-scoped SQL"| DB
  ZOD -->|"delimited prompt"| MGR
  MGR -->|"Zod-validated output"| DB

  classDef client fill:#1B1B23,stroke:#61DAFB,stroke-width:2px,color:#F4F0EA
  classDef scene fill:#14141B,stroke:#E9A66B,stroke-width:2px,color:#F4B982
  classDef sec fill:#1E1B24,stroke:#A78BFA,stroke-width:2px,color:#F4F0EA
  classDef db fill:#14221B,stroke:#8BC5A0,stroke-width:2px,color:#F4F0EA
  classDef ai fill:#261D14,stroke:#E9A66B,stroke-width:2px,color:#F4F0EA
  classDef fallback fill:#241920,stroke:#F472B6,stroke-width:2px,color:#F4F0EA

  class UI,AC client
  class R3F scene
  class HDR,CSRF,AUTH,RL,ZOD sec
  class DB db
  class MGR,GEM ai
  class GRQ fallback
```

> \*Route checks apply per endpoint: `GET` routes skip `CSRF` and `RL`; `POST /api/session` skips `AUTH` and `ZOD`; AI routes check ownership (`AUTH` + DB) **before** incrementing `RL` (`regenerate` also validates `{ section }` via `ZOD` first). `Content-Type: application/json` is checked whenever the header is present, and `assertSameOrigin` allows non-browser callers omitting both `Origin` and `Sec-Fetch-Site`.

---

## AI Generation & Fallback Flow

Every generation passes ownership verification, atomic quota reservation, prompt sanitization, bounded execution, and Zod re-validation **before** touching saved results.

```mermaid
sequenceDiagram
  autonumber
  actor U as Creator (Browser)
  participant R as Route Handler
  participant S as Session + Rate Limit
  participant P as Prompt Builder
  participant G as Gemini (Primary)
  participant Q as Groq (Fallback)
  participant D as Neon Postgres

  U->>R: POST /api/projects/:id/generate
  R->>S: Verify Origin + cue_ws HMAC cookie
  S->>D: Check project.workspace_id (404 if foreign)
  S->>D: Atomic increment rate_limits (fail-closed)
  alt Quota exceeded
    S-->>U: 429 RATE_LIMITED (Retry-After: 600)
  else Allowed
    R->>P: Strip controls/bidi/delimiters, wrap BRIEF & STUDIO
    P->>G: Structured JSON · 20s timeout · 2500 tok cap · 1 attempt
    alt Gemini succeeds & Zod passes
      G-->>R: Valid 3 directions
    else rate_limit / unavailable / timeout / auth / invalid_output
      G--xR: Classified eligible error
      R->>Q: Same prompt · strict schema · 20s timeout · 2500 tok cap · 0 retries
      alt Groq succeeds & Zod passes
        Q-->>R: Valid 3 directions
      else Both fail
        Q--xR: Classified error
        R-->>U: 503 AI_UNAVAILABLE (previous results untouched)
      end
    else bad_request (400/422 non-auth)
      G--xR: Client/schema bug — do NOT retry
      R-->>U: 500 INTERNAL (previous results untouched)
    end
    R->>D: Transaction: insert generation + 3 directions + touch project
    R-->>U: 200 OK { generationId }
  end
```

### Fallback Classification Matrix (`src/lib/ai/types.ts`)

| Error Kind | Trigger | Falls back to Groq? |
|---|---|---|
| `rate_limit` | HTTP `429` | **Yes** |
| `unavailable` | HTTP `5xx`, `404`, or network/connection error | **Yes** |
| `timeout` | `20s` abort timeout, or HTTP `408`/`504` | **Yes** |
| `auth` | HTTP `401`/`403`, or Gemini `400` (`API_KEY_INVALID`, `API_KEY_EXPIRED`, `API_KEY_SERVICE_BLOCKED`) | **Yes** |
| `invalid_output` | Empty text, malformed JSON, or Zod validation failure | **Yes** |
| `bad_request` | Genuine HTTP `400`/`422` schema or request error | **No** (throws `500 INTERNAL`) |

---

## Single-Section Regenerate & Undo

Regenerating `titles`, `description`, or `hashtags` acquires a row lock (`SELECT ... FOR UPDATE`), pushes the previous value onto `section_revisions` (pruned to newest 10), and updates **only that section's column(s)** (for `titles`, both `titles` and `selected_title` reset to `0`) — edits to other sections stay intact even if made while AI is running.

```mermaid
stateDiagram-v2
  [*] --> Editing: Direction loaded
  Editing --> Autosaving: User edits field
  Autosaving --> Saved: PATCH 200 confirmed
  Autosaving --> RetryQueued: Offline / failure (text preserved)
  RetryQueued --> Autosaving: Retry or reconnect

  Editing --> Regenerating: Regenerate one section
  Regenerating --> RevisionSaved: AI valid → tx lock, insert revision, update section column(s)
  Regenerating --> Editing: AI fails → nothing overwritten

  RevisionSaved --> Editing: Undo → tx lock, restore previous, delete revision
```

---

## Database Schema (Neon PostgreSQL + Drizzle)

```mermaid
erDiagram
  WORKSPACES ||--o| STUDIO_PROFILES : "has"
  WORKSPACES ||--o{ PROJECTS : "owns"
  WORKSPACES ||--o{ SAVED_ITEMS : "owns"
  PROJECTS ||--o{ GENERATIONS : "creates"
  PROJECTS ||--o{ SAVED_ITEMS : "optional ref (ON DELETE SET NULL)"
  GENERATIONS ||--|{ DIRECTIONS : "contains 3"
  DIRECTIONS ||--o{ SECTION_REVISIONS : "undo history (max 10/section)"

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

> Key constraints & indexes: `projects_workspace_updated_idx`, `generations_project_created_idx`, and unique `directions_generation_kind_uq`. `generations`, `directions`, and `section_revisions` have no `workspace_id` column — they are always reached via inner joins to `projects.workspace_id`, and stale-generation mutations are rejected.

---

## Tech Stack

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Framework** | Next.js (App Router, Turbopack) | `16.5.3` | Cache Components / partial prefetching + serverless API route handlers |
| **UI Runtime** | React | `19.3.1` | Server & client components |
| **Language** | TypeScript (`strict: true`) | `5.9.3` | End-to-end strict typing, zero `any` |
| **Styling** | Tailwind CSS / shadcn / Base UI | `4.3.3` / `4.24.1` / `1.10.0` | Dark Cinematic 2.0 tokens, specular glass surfaces |
| **Typography** | Instrument Serif · Plus Jakarta Sans · JetBrains Mono · Noto Sans Devanagari | `next/font` | Editorial display, crisp UI, mono telemetry, Hindi glyphs |
| **3D & Motion** | Three.js · R3F · Drei · Framer Motion · GSAP | `0.188.0` / `9.8.2` / `10.7.9` / `15.0.3` / `3.15.1` | Persistent kinetic aperture sculpture, `layoutId` cues, magnetic CTAs, `TiltCard`, scroll reveals |
| **Database** | Neon PostgreSQL (`@neondatabase/serverless`) + Drizzle ORM | `1.2.2` / `0.45.4` | Serverless TLS pool (`max: 10`, timeouts, `pool.on("error")`) + transactions |
| **Validation** | Zod | `4.6.7` | Single source of types & runtime schemas |
| **AI Providers** | `@google/genai` (Gemini) · `groq-sdk` (Groq) | `3.12.0` / `1.6.0` | Primary + fallback structured JSON generation |
| **Testing** | Vitest + PGlite | `5.1.2` / `0.6.4` | Real in-process PostgreSQL testing without network |

---

## API Reference

All responses return `Cache-Control: private, no-store` and `Vary: Cookie`. Error shape: `{ "error": { "code": "...", "message": "..." } }`.

| Method | Endpoint | Purpose | Protection |
|---|---|---|---|
| `POST` | `/api/session` | Mint signed `cue_ws` cookie if missing | Same-origin · `20`/10m/IP on new mints |
| `GET`, `PUT` | `/api/profile` | Read / update studio profile | Workspace cookie · Zod · HTTPS-only links |
| `GET`, `POST` | `/api/projects` | List (bounded `limit<=100`) / create project | Workspace cookie · escaped `ilike` · JSON cap |
| `GET`, `PATCH`, `DELETE` | `/api/projects/[id]` | Read / update brief or status / delete | Workspace cookie · UUID · `404` on foreign |
| `POST` | `/api/projects/[id]/generate` | Generate 3 directions (Gemini → Groq) | Ownership first · `10`/10m/IP · `200`/day global |
| `PATCH` | `/api/directions/[id]` | Autosave edits to current generation | Latest-gen ownership · Zod |
| `POST` | `/api/directions/[id]/regenerate` | Regenerate one section (`{ section }`) | Latest-gen ownership · ZOD · `10`/10m/IP · `200`/day |
| `POST` | `/api/directions/[id]/undo` | Restore newest revision for `{ section }` | Latest-gen ownership · tx `FOR UPDATE` |
| `GET`, `POST` | `/api/saved` | List (bounded `limit<=100`) / save copy | Workspace cookie · `<`/`>` banned |
| `DELETE` | `/api/saved/[id]` | Remove saved item | Workspace cookie · `404` on foreign |

| Error Code | HTTP | Meaning |
|---|---:|---|
| `VALIDATION` | `400` | Invalid input, missing session, wrong `Content-Type`, cross-site request, or oversized body |
| `NOT_FOUND` | `404` | Missing record, invalid UUID, stale generation, or another workspace's ID |
| `RATE_LIMITED` | `429` | Quota exceeded (`Retry-After: 600` included) |
| `AI_UNAVAILABLE` | `503` | Both providers failed; prior results preserved |
| `INTERNAL` | `500` | Non-fallback `bad_request` or masked unexpected failure (no stack trace or secret exposure) |

---

## Limits & Quotas (`src/lib/limits.ts`)

| Limit | Value |
|---|---:|
| Project title | `1–100` Unicode code points |
| Synopsis / theme | `20–1000` Unicode code points |
| Generated YouTube title | `100` Unicode code points max (no `<` or `>`) |
| Description body / final with links | `3500` / `5000` Unicode code points max (no `<` or `>`) |
| Optional brief fields / language / search | `200` / `50` / `100` code points |
| Studio profile (name / tone / links / label / url / tags) | `100` / `200` / `6` / `40` / `200` / `8` |
| Hashtags per direction / per tag / final merged | `5–12` / `100` chars / `15` max (studio tags first) |
| Request body cap (streaming UTF-8 bytes) | `64,000` bytes (~62.5 KiB) |
| AI timeout / route `maxDuration` / output cap | `20s` / `60s` / `2500` tokens (`1200` section constant currently unused) |
| List pagination cap (`projects`, `saved`) | Default `50`, max `100` |
| Undo history kept per `(direction, section)` | `10` revisions |
| Rate limits | `10` AI req / 10m / IP · `200` AI req / UTC day · `20` new sessions / 10m / IP |

---

## Security Posture

CUE Studio completed a full production security audit (**Verdict: `CONDITIONALLY READY`** — zero critical/high *code* vulnerabilities remaining; rotate any previously shared external credentials before public launch).

| Control | Implementation |
|---|---|
| **Workspace Isolation** | Signed `cue_ws` (`HMAC-SHA256`, `timingSafeEqual`, `HttpOnly`, `Secure`, `SameSite=Lax`), duplicate-cookie rejection, `COOKIE_SECRET_PREVIOUS` rotation |
| **CSRF & Transport** | `assertSameOrigin` (`Sec-Fetch-Site` + `Origin`), `Content-Type: application/json` (when header sent), streaming byte-length cap, `Cache-Control: private, no-store` |
| **HTTP Headers (`next.config.ts`)** | `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false` |
| **AI Defense** | Server-only keys, delimited `BRIEF`/`STUDIO`/`CURRENT` blocks, control/zero-width/bidi stripping, `brief.language` inside data block, Zod re-validation, plain-text JSX rendering only |
| **Database Hardening** | Parameterized Drizzle SQL, production `sslmode=disable` rejection, pool timeouts + error listener, `ON DELETE SET NULL` retention on `saved_items` |
| **Dependency Audit** | `npm audit --omit=dev`: **0 vulnerabilities** (`4` moderate dev-only via `drizzle-kit` → `@esbuild-kit/core-utils` → `esbuild@0.18.20`) |

**Security Documentation:** [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · [SECURITY.md](SECURITY.md) · [AI_SECURITY.md](AI_SECURITY.md) · [SECURITY_CONFIGURATION.md](SECURITY_CONFIGURATION.md) · [PRODUCTION_SECURITY_CHECKLIST.md](PRODUCTION_SECURITY_CHECKLIST.md)

---

## Quick Start

Requires **Node.js 22+** (tested on Node `v26.13.1`) and a **Neon PostgreSQL** database.

```bash
git clone https://github.com/still-trying/CUE-Studio.git
cd CUE-Studio
npm ci
cp .env.example .env.local   # fill in values locally (no UTF-8 BOM)
npm run db:migrate           # apply Drizzle SQL migrations to Neon
npm run dev                  # open http://localhost:3000
```

### Environment Variables *(names only — never commit values)*

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (`sslmode=require`) |
| `COOKIE_SECRET` | Yes | `>= 32` random chars signing `cue_ws` |
| `COOKIE_SECRET_PREVIOUS` | No | Zero-downtime rotation key, `>= 32` chars, verify-only *(not in `.env.example`)* |
| `IP_HASH_SECRET` | No | Dedicated HMAC key for rate-limit IP hashing, `>= 32` chars, falls back to `COOKIE_SECRET` *(not in `.env.example`)* |
| `APP_GEMINI_API_KEY` | Yes | Google Gemini API key (server-side only) |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.1-flash-lite` |
| `GROQ_API_KEY` | Yes | Groq API key (server-side fallback) |
| `GROQ_MODEL` | No | Defaults to `openai/gpt-oss-20b` |

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start local development server |
| `npm run build` / `npm start` | Build and run production server |
| `npm test` | Run Vitest unit & real PGlite DB tests (offline, no keys needed) |
| `npm run test:live` | Run live Neon, Gemini, Groq & bad-key fallback checks (uses small quota) |
| `npm run lint` | Run ESLint (`eslint-config-next`) |
| `npx tsc --noEmit` | Run strict TypeScript check |
| `npm run db:generate` / `db:migrate` | Generate / apply Drizzle migrations |

---

## Screenshots

Live captures of **Dark Cinematic 2.0 v2** running against Neon PostgreSQL and Google Gemini:

| Create (Desktop) | Results & Live Preview (Desktop) |
|---|---|
| ![Create](docs/screenshots/create-desktop.png) | ![Results](docs/screenshots/results-desktop.png) |

| Projects (Desktop) | Saved (Desktop) |
|---|---|
| ![Projects](docs/screenshots/projects-desktop.png) | ![Saved](docs/screenshots/saved-desktop.png) |

| Studio Profile + Live Preview (Desktop) | Create (360 px Mobile) |
|---|---|
| ![Studio Profile](docs/screenshots/profile-desktop.png) | ![Create Mobile](docs/screenshots/create-mobile.png) |

---

## Project Structure

```text
CUE-Studio/
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Create (glass brief console + open 3D stage)
│   │   ├── projects/page.tsx        # Full-width studio project grid
│   │   ├── projects/[id]/page.tsx   # Results workspace + live preview
│   │   ├── saved/page.tsx           # Masonry saved library
│   │   ├── profile/page.tsx         # Studio Profile + Live Preview Card
│   │   └── api/                     # Thin Next.js route handlers (10 routes)
│   ├── components/
│   │   ├── scene/                   # PersistentStudioProvider, StudioSculptureCanvas, CreateHud, AmbientBackdrop
│   │   ├── motion/                  # MagneticButton, TiltCard, ScrollReveal, CursorHalo
│   │   ├── layout/                  # Translucent sidebar rail, bottom nav, PageHeader
│   │   ├── brief/                   # BriefForm, TypeSwitch, RecentProjects
│   │   ├── results/                 # ResultsWorkspace, DirectionTabs, DirectionEditor
│   │   ├── preview/                 # YouTubePreview (phone-width approximation)
│   │   ├── projects/ saved/ profile/ ui/
│   └── lib/
│       ├── ai/                      # gemini.ts, groq.ts, manager.ts, prompt.ts, types.ts
│       ├── db/                      # client.ts, schema.ts, queries.ts
│       ├── generation.ts  autosave.ts  clipboard.ts
│       ├── schemas.ts  limits.ts  youtube.ts  text.ts
│       └── session.ts  rate-limit.ts  route.ts  errors.ts  api-client.ts
├── drizzle/                         # Committed SQL migrations
├── docs/screenshots/                # Live Dark Cinematic 2.0 v2 captures
├── tests/                           # 11 Vitest suites (+ tests/live/)
└── *.md                             # Specs, plans, and security documentation
```

---

## Quality & Verification

| Check | Result |
|---|---|
| `npm test` (`vitest run`) | **11/11 test files · 188/188 tests passed** |
| `npm run test:live` (Neon + Gemini + Groq) | **3/3 files · 17/17 tests passed** |
| `npm run lint` (`eslint`) | **0 errors · 0 warnings** |
| `npx tsc --noEmit` | **0 errors** |
| `npm run build` (Next.js 16.5.3 Turbopack) | **12/12 pages built cleanly** |
| `npm audit --omit=dev` | **0 vulnerabilities** |
| Raw hex scan (`src/**/*.tsx`) | **0 matches** |
| Git secret scan (tracked + full history) | **0 hits** |

---

## Status & Documentation

- **Live deployment:** [cue-studio-rho.vercel.app](https://cue-studio-rho.vercel.app)
- **Built & verified:** R1–R12 in `prd.md`, Dark Cinematic 2.0 v2 redesign, live Neon + Gemini + Groq verification, security hardening & audit.
- **Open items:** Rotate credentials previously pasted in chat, schedule `rate_limits` row cleanup, and complete assignment deliverables (Figma prototype, 3-person user check, case study, demo video).

| Document | Contents |
|---|---|
| [prd.md](prd.md) | Product requirements & v1 scope |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System architecture & API contracts |
| [FLOWS.md](FLOWS.md) | Screen flows, states & error copy |
| [DESIGN.md](DESIGN.md) | Original dark-cinematic design brief |
| [schema.md](schema.md) | PostgreSQL table & transaction specs |
| [implementation_plan.md](implementation_plan.md) | Task checklist & progress |
| [SECURITY_AUDIT.md](SECURITY_AUDIT.md) | Full audit report & final verdict |
