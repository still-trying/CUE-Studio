# CUE Studio

**From creative idea to audience-ready.** CUE Studio turns a short song or film brief into an editable YouTube release kit: three titles, a description and hashtags, in three different directions.

Built for the TheMoonDevs internship assignment ("Idea machine").

- **Live link:** not deployed yet.
- **Status:** all features in `prd.md` are built and tested. Still open: deploying, real-AI verification and user testing. See [Status](#status).

## The problem

Every song or short film needs YouTube titles, a description and hashtags. Writing them from scratch each time is repetitive, and the studio's links and tone get re-entered by hand.

This is an assumption drawn from the assignment. No user research has been done yet.

## What it does

1. Pick **Music** or **Film**, write a short brief (title, theme or synopsis, language).
2. Get three directions, each with 3 titles, 1 description and hashtags:
   - **Emotional** leads with the feeling.
   - **Cinematic** leads with image and craft.
   - **Curiosity** opens with a question.
3. Edit anything. Edits save automatically. Regenerate one section (with Undo) without touching the others.
4. Preview it as a YouTube-style card at phone width, then **Copy** a section or **Copy all**.
5. Set your **Studio Profile** once (links, tone, default language, regular hashtags). It is added to every copy and preview.
6. Find old work in **Projects**, and keep favourites in **Saved**.

Nothing is posted anywhere. There are no accounts: your data is tied to a signed cookie in your browser. Clearing cookies loses access to it.

| Create | Results |
|---|---|
| ![Create](docs/screenshots/create-desktop.png) | ![Results](docs/screenshots/results-desktop.png) |

| Results on a phone | Preview on a phone |
|---|---|
| ![Results, 360 px](docs/screenshots/results-mobile.png) | ![Preview, 360 px](docs/screenshots/preview-mobile.png) |

The screenshots use placeholder text from a test harness. They show the interface, not real AI output.

## Setup

Needs Node 22 and a Neon Postgres database.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run db:migrate           # creates the tables
npm run dev
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `COOKIE_SECRET` | 32 or more random characters; signs the workspace cookie |
| `APP_GEMINI_API_KEY` | Gemini key (named with `APP_` on purpose, see Decisions) |
| `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL` | Fallback provider and model names |

| Command | Purpose |
|---|---|
| `npm run dev` | Develop |
| `npm test` | Unit and database tests (no network, no keys needed) |
| `npm run lint` | Lint |
| `npm run build` | Production build |
| `npm run test:live` | Real database and AI checks. Uses a little quota. Skips with a warning if a service is unreachable |
| `npm run db:generate` / `db:migrate` | Create / apply migrations |

A manual GitHub Actions workflow (`.github/workflows/neon-setup.yml`) can apply the migration and run the live checks from GitHub's network.

## Decisions

- **Next.js route handlers instead of Express.** One codebase and one deploy, with React and TypeScript throughout.
- **Gemini first, Groq as fallback.** If Gemini is rate limited, down, slow, returns invalid output, or has a bad key, Groq answers. A malformed request is not retried, because that is our bug. Every AI answer is validated with Zod, even when the provider enforces a schema.
- **No accounts.** A signed `httpOnly` cookie holds a workspace id. Every query is scoped to it, and another workspace's record looks identical to a missing one (404).
- **Regenerate changes one section only.** The previous version is stored, so Undo steps back. Edits to other sections are never overwritten, even if you type while the AI is working.
- **Autosave never lies.** "Saved" appears only after the server confirms. A failed save shows "Not saved" with Retry, and the text stays on screen. Offline edits are kept and sent when you reconnect.
- **AI text is plain text.** It is never rendered as HTML. Titles and descriptions cannot contain `<` or `>`.
- **Honest wording.** Output is labelled as suggestions to check. The AI is told to use only facts from the brief and must not invent names, dates, credits or awards. The sample briefs are clearly invented.
- **Limits** are in one file (`src/lib/limits.ts`): titles 100 characters, descriptions 5000 including links, 15 hashtags in the final output.
- **`APP_GEMINI_API_KEY`** is prefixed on purpose. In Make's sandbox the plain name is the platform's own credential, so the app never reads it.
- **Dev-only test database.** Tests run against an in-process Postgres (`@electric-sql/pglite`) with the real migration, so isolation, transactions and rollbacks are tested for real without a network.

## Data and privacy

Briefs and results are stored in Neon Postgres under an anonymous workspace id. Only a keyed hash of an IP address is stored, for rate limiting (10 AI requests per 10 minutes per IP, 200 per day overall). The free AI tiers may keep what is sent to them, so the app warns users not to enter confidential unreleased material.

## Quality checks

- 171 automated tests: limits and formatting, the AI fallback logic, workspace isolation and transactions on a real Postgres engine, route validation, autosave behaviour, and more.
- Browser checks at 360, 768 and 1440 px: no horizontal scrolling, 44 px touch targets, keyboard use, long Hindi and emoji titles clamping cleanly.
- Accessibility: Lighthouse 100 on Create, Projects, Saved and Profile. The Results screen and every error and empty state were audited with axe (Lighthouse's engine) with 0 violations.

## Status

Done: everything in `prd.md` R1 to R12.

Not yet done:

- Deploying (Vercel) and opening the live link on a phone.
- Running the real Gemini and Groq calls and the database checks on a network that can reach them (`npm run test:live`, or the GitHub workflow). The AI prompts and provider calls are covered by tests with fake providers only.
- Checking that Groq answers when the Gemini key is broken, on a real deploy.
- Watching three people make a release kit without help, and fixing the two biggest problems.
- Case study and video.

## Next steps

- Light theme, more platforms, thumbnails and analytics are out of scope for v1 (`prd.md` section 5).
- Clean up old rate-limit rows on a schedule.
- Add an invite flow if shared workspaces are ever needed.

## Project documents

`prd.md` (scope) · `ARCHITECTURE.md` (code and API) · `FLOWS.md` (behaviour) · `DESIGN.md` (interface) · `schema.md` (data) · `implementation_plan.md` (tasks) · `AGENTS.md` (rules for coding agents)
