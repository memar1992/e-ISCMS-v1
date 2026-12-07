# Database schema

| Area           | Main relationships                                                                                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Access         | Auth user → profile → role. Teacher assignments link profile, section and subject.                                                                                                                        |
| Roster         | Students have dated section enrollments. Evidence keeps its original section.                                                                                                                             |
| Curriculum     | Subject → competency → assessment instruments and versioned rules.                                                                                                                                        |
| Evidence       | Observations link an indicator and a teacher. Assessment results link a student, instrument and rule. A correction appends a revision.                                                                    |
| Decisions      | An assessment may produce a learning gap, recommendation session, ranked items and intervention. The session stores rule and behavior snapshots and each item preserves the activity and score breakdown. |
| Feedback       | A follow-up assessment points to the completed intervention and preserves the comparison with its pretest.                                                                                                |
| Administration | Settings control school identity and display timezone. Append-only audit rows record actor, action, target and details.                                                                                   |

UUIDs identify records. Numeric scores preserve threshold comparisons. Use UTC for stored instants and the configured school timezone for reports. Ordinary API users have RLS-scoped reads and no table write grants.

The `school_logo` table holds the current logo separately from frequently loaded workspace settings. Authenticated staff can read it. The administrator RPC updates the logo and records its change in the audit log in one transaction.
