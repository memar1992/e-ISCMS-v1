# Test cases

| Area                   | Acceptance checks                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Assessment             | Mastery above, at and below the boundary, exact comparison, invalid scores, invalid or absent rules, duplicate submission.                             |
| Behavior and ranking   | Decision matrix, official approval, active status, matching and exclusions, omitted behavior component, top three, shortage, stable tie and snapshots. |
| Intervention           | Cross-class access, actual start and completion, required transitions, timeliness and invalid times.                                                   |
| Reassessment           | Reaches mastery, remaining gap, negative change, perfect pretest, different maxima and complete record history.                                        |
| Security and integrity | Missing tokens, subject and assignment restrictions, direct writes blocked, rule and history protection, concurrent submission and rollback.           |
| Browser                | Sign in, find a student, record observation and score, select and implement an activity, reassess, view progress and export.                           |

## Verification results

| Check                                 | Result                                                                                                   |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| TypeScript strict check and ESLint    | Passed                                                                                                   |
| Vitest domain suite                   | 23 passed                                                                                                |
| Vitest and local Supabase integration | 9 passed                                                                                                 |
| Clean Supabase migration replay       | Six migrations applied in a separate disposable stack. Supabase database lint reported no schema errors. |
| Vite production build                 | Passed. Rollup removed two misplaced annotation comments in the Zod package.                             |
| Production npm advisory scan          | No known advisories in the locked production dependencies.                                               |

## DepEd catalog verification

All 10 Supabase integration tests and all 3 Chromium tests passed after the catalog import. The integration suite verifies that the three draft catalogs are available, incomplete rules cannot be enabled, and draft instruments and indicators cannot be used for classroom entries. The browser suite verifies that a draft rule opens with its DepEd link and a blank mastery threshold.

The new migration passed local database lint. A second import kept the live demo at 50 entries per catalog.
