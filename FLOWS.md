# App Flows

## 1. Navigation
| Item | Route | Note |
|---|---|---|
| Create | `/` | Home. Shows up to 3 recent projects below the form |
| Projects | `/projects` | All briefs and results |
| Saved | `/saved` | Saved titles, descriptions, hashtags, directions |
| Studio Profile | `/profile` | Reusable settings |

No separate Dashboard. Desktop uses a sidebar; mobile uses a bottom bar.
There is no login and no billing.

## 2. Main flow
```
Create → pick Music/Film → fill brief → Generate
  → project saved → loading → Results → edit / preview / regenerate → Copy all
```

## 3. Create
| Action | Result |
|---|---|
| Switch type | Labels change; title, synopsis, genre, mood, language stay |
| "More options" | Shows creator, genre, mood, tone, audience |
| Generate with invalid input | Inline errors, focus moves to the first one, nothing sent |
| Generate | Button disabled, project created, AI requested, opens results |
| "Try an example" | Fills a clearly fictional sample brief |

The unsent brief is kept in `localStorage`.

## 4. Results (`/projects/[id]`)
Tabs: Emotional, Cinematic, Curiosity. Desktop: editor left, preview right. Mobile: "Edit" and "Preview" switch.

| Action | Result |
|---|---|
| Choose a title | Preview updates and the choice is saved |
| Edit any field | Autosaves after a short pause; shows "Saving…" then "Saved" |
| Regenerate section | Only that section shows loading; others stay usable |
| Undo | Restores the version before the last regeneration |
| Copy | Copies; button reads "Copied" for 2 seconds |
| Copy all | Selected title, final description, final hashtags |
| Save | Shows saved state only after the server confirms |
| Mark as ready | Project status changes from Draft to Ready |
| Edit brief | Reopens the form; generating again replaces the current view after confirmation |

## 5. Projects
Search by title; filter by type and status; newest first. Delete asks for confirmation inside the page. Saved items survive project deletion.

## 6. Saved
Filter by type. Each item has Copy and Remove. Items link to their project if it still exists.

## 7. Studio Profile
Fields: studio name, links (label and URL, up to 6), default language, default tone, regular hashtags (up to 8). Changes apply to every later copy and preview.

## 8. States
| Screen | Empty | Loading | Error |
|---|---|---|---|
| Create | Form with "Try an example" | "Writing three directions…" | Message above button; brief kept |
| Results | "No results yet" with Generate | Skeletons | Banner with Retry; old results kept |
| Projects | "No projects yet" with Create | Skeleton rows | Retry |
| Saved | "Save something from a result" | Skeleton rows | Retry |
| Profile | Blank fields with hints | Skeleton | Inline; input kept |

## 9. Edge cases
| Case | Behaviour |
|---|---|
| `RATE_LIMITED` | "Too many requests. Try again in a few minutes." |
| `AI_UNAVAILABLE` | "Both AI services are busy. Your brief is saved." |
| Unknown or someone else's project | "Project not found" with link to Projects |
| Offline | Say so; keep unsaved edits on screen |
| Save fails | "Not saved" with Retry; never show "Saved" |
| Double click on Generate | One request only |
| Leaving during generation | The project stays in the list; results appear if the server finishes |
