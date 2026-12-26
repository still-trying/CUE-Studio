# Database Schema (Neon PostgreSQL, Drizzle)

All IDs are `uuid` with `gen_random_uuid()`. All times are `timestamptz` defaulting to `now()`.

## Enums
| Name | Values |
|---|---|
| `project_type` | music, film |
| `project_status` | draft, ready |
| `direction_kind` | emotional, cinematic, curiosity |
| `section` | titles, description, hashtags |
| `provider` | gemini, groq |
| `saved_type` | title, description, hashtags, direction |

## Tables

### workspaces
| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| created_at | timestamptz | not null |

### studio_profiles
| Column | Type | Rules |
|---|---|---|
| workspace_id | uuid | PK, FK workspaces, cascade |
| studio_name | text | default '' |
| default_language | text | default 'English' |
| default_tone | text | default '' |
| links | jsonb | `{label,url}[]`, default `[]` |
| hashtags | jsonb | `string[]`, default `[]` |
| updated_at | timestamptz | not null |

### projects
| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| workspace_id | uuid | FK workspaces, cascade, not null |
| type | project_type | not null |
| title | text | not null |
| brief | jsonb | full `Brief`, not null |
| status | project_status | default draft |
| created_at, updated_at | timestamptz | not null |

Index: `(workspace_id, updated_at desc)`.

### generations
| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| project_id | uuid | FK projects, cascade, not null |
| provider | provider | not null |
| model | text | not null |
| brief_snapshot | jsonb | not null |
| created_at | timestamptz | not null |

Index: `(project_id, created_at desc)`. The newest generation is the current one.

### directions
| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| generation_id | uuid | FK generations, cascade, not null |
| kind | direction_kind | not null |
| titles | jsonb | `string[]` |
| selected_title | int | default 0 |
| description | text | not null |
| hashtags | jsonb | `string[]` |
| updated_at | timestamptz | not null |

Unique: `(generation_id, kind)`.

### section_revisions
| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| direction_id | uuid | FK directions, cascade, not null |
| section | section | not null |
| previous | jsonb | not null |
| created_at | timestamptz | not null |

Undo restores the newest row for that direction and section, then deletes the row.

### saved_items
| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| workspace_id | uuid | FK workspaces, cascade, not null |
| project_id | uuid | FK projects, **set null**, nullable |
| type | saved_type | not null |
| content | jsonb | a copy of the text, not a reference |
| created_at | timestamptz | not null |

### rate_limits
| Column | Type | Rules |
|---|---|---|
| key | text | hashed IP, or `global` |
| window_start | timestamptz | |
| count | int | not null |

PK `(key, window_start)`. Increment with one atomic `insert ... on conflict do update ... returning count`.

## Ownership
`generations`, `directions` and `section_revisions` have no `workspace_id`. Reach them only by joining to `projects` and filtering on its `workspace_id`.

## Writes that need a transaction
- Saving a generation and its three directions
- Regeneration: insert revision, then update direction
- Undo: restore, then delete revision

Choose a Neon driver mode that supports these in Drizzle.
