# AGENTS.md

CUE Studio turns a song or film brief into an editable YouTube release kit.

## Start of every session
1. Read this file and `implementation_plan.md`.
2. Read only the specs the next task needs:
   - scope: `prd.md`
   - code and API: `ARCHITECTURE.md`
   - behaviour: `FLOWS.md`
   - UI: `DESIGN.md`
   - data: `schema.md`
3. Say which single task you will do. Do not start a second without approval.

## Commands
| Purpose | Command |
|---|---|
| Develop | `npm run dev` |
| Test | `npm test` (set up as `vitest run`) |
| Lint | `npm run lint` |
| Build | `npm run build` |
| Live AI check (uses quota) | `npm run test:live` |
| Generate a migration after editing `src/lib/db/schema.ts` | `npm run db:generate` |
| Apply migrations | `npm run db:migrate` |

Never use `drizzle-kit push` or drop tables without approval.

## Conventions
- TypeScript strict; no `any`.
- Route handlers stay thin: validate, authorise, call `lib/`.
- Zod schemas are the source of types.
- Components are PascalCase; other files are kebab-case.
- Use design tokens, never raw hex values in components.
- User-facing text is short and plain.
- Small commits, one purpose each.

## Never
- Commit or print secrets, or prefix a secret with `NEXT_PUBLIC_`.
- Call Gemini, Groq or the database from client code.
- Query user data without a workspace filter.
- Overwrite a section the user did not ask to regenerate.
- Render AI output as HTML.
- Invent facts in sample data that could pass as real people or releases.
- Add a dependency, feature or table without asking.
- Delete or weaken a test to make it pass.
- Run destructive database commands without approval.

## Done means
Tests, lint and build pass; the screen works at 360 px and by keyboard; the box in the plan is ticked.

## End of every session
Report what changed, what you verified and how, what is unfinished, and the next task.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
