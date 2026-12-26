# CUE Studio: Product Requirements

**Tagline:** From creative idea to audience-ready.
**Context:** TheMoonDevs internship assignment, "Idea machine" option.
**Brief:** A small, working, good-looking tool an AI film and music studio would actually use.

## 1. Problem
Every song or short film needs YouTube titles, a description and hashtags. Writing them from scratch each time is repetitive, and the studio's links and tone have to be re-entered by hand.

This is an assumption drawn from the assignment. No user research has been done yet. Do not claim otherwise in the case study.

## 2. Users
- **Primary:** a studio team member preparing a new song or short film for release.
- **Secondary:** independent musicians and filmmakers with the same task.

## 3. Product promise
Enter one short brief and get a release kit that is ready to edit and paste into YouTube.

## 4. MVP scope
| ID | Requirement | Done when |
|---|---|---|
| R1 | Music / Film switch | Fields and labels adapt; typed values that apply to both are kept |
| R2 | Creative brief | Only type, title, synopsis/theme and language are required |
| R3 | Three directions | Emotional, Cinematic, Curiosity; each has 3 titles, 1 description, 5–12 hashtags |
| R4 | Edit | Every title, description and hashtag is editable and autosaved |
| R5 | Regenerate one section | Other sections stay unchanged; the previous version can be restored |
| R6 | Copy | Copy a section, or "Copy all" for one direction |
| R7 | YouTube preview | Updates as the user edits; shows title cut-off on mobile width |
| R8 | Studio profile | Name, links, default tone, default language and regular hashtags, saved once |
| R9 | Projects | List, search, filter by type and status, open, delete with confirmation |
| R10 | Saved items | Save a title, description, hashtag set or direction; copy or remove it |
| R11 | Provider fallback | Generation still works when Gemini fails in a fallback-eligible way |
| R12 | Private workspace | A visitor sees only their own data, with no sign-up |

## 5. Not in v1
- Accounts, passwords, team sharing
- Publishing to YouTube
- Platforms other than YouTube
- Thumbnail, image, audio or video generation
- Analytics, dashboard charts, billing
- Light theme

## 6. Content rules
- The AI uses only the facts in the brief and studio profile.
- It must not invent names, dates, credits, collaborators, awards or numbers.
- Output is labelled as suggestions for the creator to check.

## 7. Limits
| Item | Limit |
|---|---|
| Project title | 1–100 characters |
| Synopsis / theme | 20–1000 characters |
| Generated YouTube title | 100 characters maximum, no `<` or `>` |
| Final description, including links | 5000 characters maximum, no `<` or `>` |
| Hashtags in final output | 15 maximum (our rule, well under YouTube's 60) |

## 8. Success measures
- A first-time user reaches a copied result in under 2 minutes (test with 3 people).
- Lighthouse accessibility score of 95 or more on Create and Results.
- No horizontal scrolling at 360 px width.
- Generation succeeds with the Gemini key deliberately broken.
- Refreshing the page loses no saved edits.

## 9. Risks
| Risk | Response |
|---|---|
| Generic AI output | Three distinct direction rules, studio tone, per-section regenerate |
| Both AI providers fail | Keep the brief and earlier results, show Retry |
| Public link drains free quota | Rate limits per IP and per day |
| Scope delays submission | Ship in phases; each phase ends with a working deploy |
| Free-tier data use | Warn users not to enter confidential unreleased material |
