# API contracts

All classroom routes use a Supabase bearer token. Successful responses use `{ data }` and list responses also provide pagination. Errors use `{ error: { code, message, fields? } }`. IDs are UUIDs and timestamps are ISO 8601 instants. Shared Zod schemas define accepted inputs.

Read routes cover profile, dashboard, roster, curriculum, observations, assessments, gaps, recommendations, interventions, progress, reports and audit history. Assessment submission, correction, intervention transitions and library configuration are transactional. Selection accepts a recommendation item ID. The server derives actor, permissions, classroom membership, calculations and ranking.

| Method and route                                                                                                                                               | Behavior                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `GET /me`, `GET /dashboard`                                                                                                                                    | Current active profile and scoped aggregate data                        |
| `GET /students`, `GET /students/:id`, `GET /students/:id/progress`                                                                                             | Roster, student and consolidated evidence                               |
| `GET /assessments`, `GET /assessment-results/:id`, `GET /learning-gaps/:id`                                                                                    | Instruments, assessment outcome and recommendation history              |
| `GET /behavioral-observations`, `POST /behavioral-observations`, `PATCH /behavioral-observations/:id`                                                          | Scoped observations and assigned teacher entry or correction            |
| `POST /assessment-results`, `POST /assessment-results/class`                                                                                                   | Initial assessment or an atomic batch of section scores                 |
| `POST /assessment-results/:id/correct`                                                                                                                         | Score revision with a reason                                            |
| `GET /recommendations/:id`, `POST /recommendations/:id/select`                                                                                                 | Saved ranking and explicit teacher selection                            |
| `GET /interventions/:id`, `POST /interventions/:id/{start,complete,notes,refresh,handoff,reassess}`                                                            | Intervention details, guarded transitions and follow-up                 |
| `GET /reports?type=...`, `GET /audit-logs`                                                                                                                     | Authorized report or administrator audit records                        |
| `GET /{sections,subjects,competencies,teacher-assignments,assessment-instruments,behavioral-indicators,remedial-activities,educational-rules,users}`           | Catalog lists with scoped access                                        |
| `POST /{students,sections,subjects,competencies,teacher-assignments,assessment-instruments,behavioral-indicators,remedial-activities,educational-rules,users}` | Administrator configuration or account creation                         |
| `PATCH /system-settings`, `PATCH /<catalog>/:id`                                                                                                               | Update settings or an editable catalog record. Rule revisions use POST. |

List responses add `page`, `limit` and `total`. Request filters include search, section, competency, assessment type, mastery, intervention status and date range as applicable. The API uses 401 for authentication, 403 for unavailable permissions, 404 for missing or hidden detail records, 409 for duplicates, 422 for validation and 429 for rate limits. The browser exports and prints authorized report rows using the active filters.

`GET /school-logo` returns the saved image data URL or `null` to signed-in staff. Administrators can submit `{ logo }` to `PATCH /school-logo` to upload a PNG, JPEG, or WebP image up to 1 MB or send `null` to remove it.
