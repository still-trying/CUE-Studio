# CUE Studio

From creative idea to audience-ready. CUE Studio turns a song or film brief into an editable YouTube release kit.

Status: walking skeleton (Task 0). See `implementation_plan.md`.

## Setup
```
npm install
cp .env.example .env.local   # fill in values
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run dev` | Develop |
| `npm test` | Test (`vitest run`) |
| `npm run lint` | Lint |
| `npm run build` | Build |
| `npm run test:live` | Real Gemini and Groq calls with 5 briefs (needs keys, uses quota) |

Specs: `prd.md`, `ARCHITECTURE.md`, `FLOWS.md`, `DESIGN.md`, `schema.md`. Rules for agents: `AGENTS.md`.
