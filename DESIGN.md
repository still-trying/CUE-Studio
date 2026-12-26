# Design Brief: Dark Cinematic

The interface is a quiet studio. The user's words are the brightest thing on screen.

## 1. Color tokens
| Token | Value | Use |
|---|---|---|
| `bg` | `#111116` | Page |
| `surface` | `#1B1B23` | Cards, sidebar |
| `surface-2` | `#24242E` | Hover, inputs |
| `border` | `#2E2E3A` | Decorative dividers only |
| `border-strong` | `#6B6B7A` | Input and control outlines |
| `text` | `#F4F0EA` | Primary text |
| `muted` | `#A6A6B1` | Secondary text |
| `accent` | `#E9A66B` | Primary action, active state, focus ring |
| `on-accent` | `#111116` | Text on accent. Never light text |
| `danger` | `#FF8A80` | Errors |
| `success` | `#8FD6A5` | Confirmations |

Never rely on color alone: pair it with an icon or words.

## 2. Type
Space Grotesk for headings, Inter for everything else. Load both with `next/font`.

| Style | Size / line height | Weight |
|---|---|---|
| Display | 32/40 | 600 |
| H2 | 22/30 | 600 |
| H3 | 18/26 | 600 |
| Body | 16/24 | 400 |
| Small | 14/20 | 400 |
| Caption | 12/16 | 500 |

## 3. Spacing and shape
- Spacing: 4, 8, 12, 16, 24, 32, 48, 64.
- Radius: 6 for controls, 10 for cards.
- 1 px borders. No drop shadows except on menus and dialogs.

## 4. Layout
| Width | Layout |
|---|---|
| Under 768 | One column, bottom navigation, 16 px padding |
| 768–1199 | Narrow sidebar, one column |
| 1200 and up | 232 px sidebar, editor and 420 px preview |

Forms are at most 640 px wide. Design at 360 and 1440 first.

## 5. Components
| Component | Rules |
|---|---|
| Button | Primary, secondary, ghost, danger. 44 px high on touch. One primary per view |
| Type switch | Two large segmented options with icons |
| Input | Label above, hint below, character count where limited |
| Title option | Radio choice, editable text, count out of 100, copy and save |
| Hashtag chips | Removable; "Add" input at the end |
| Direction tabs | Name plus a one-line description of its approach |
| Preview card | 16:9 placeholder, title clamped to 2 lines, hashtags above title, expandable description |
| Toast | Only for failures and deletions. Copy and Save confirm on the button |

The preview is "YouTube-style". Do not use YouTube's logo, and label it as an approximation.

## 6. Signature detail
A thin accent "cue line" marks the active direction and draws across the panel while generating. It is the only decorative motion.

## 7. Motion
150–200 ms ease-out for state changes. Respect `prefers-reduced-motion`.

## 8. Accessibility
Visible 2 px accent focus ring, full keyboard use, labelled icon buttons, status messages announced with `aria-live`.

## 9. Avoid
Gradient backgrounds, glassmorphism, sparkle icons for "AI", oversized radius, extra dashboard cards.

## 10. Figma deliverables
Tokens and text styles, components with states, Create and Results at 360 and 1440, empty/loading/error variants, a clickable prototype of the main flow.
