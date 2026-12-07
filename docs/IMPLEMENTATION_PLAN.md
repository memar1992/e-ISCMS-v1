# Implementation plan

1. Set up the workspace, authentication, RLS and database schema. Verify token validation and read policies.
2. Build roster and curriculum administration, observation entry and assessment intake. Verify scope and validation.
3. Implement deterministic assessment processing, the decision matrix and ranking. Verify the formulas, snapshots and top-three selection.
4. Implement activity selection, actual start and completion, correction, reassessment and history. Verify state changes and rollback.
5. Add role-aware dashboards, student records and tabular reports. Verify filters and exports.
6. Run unit, HTTP, RLS and browser checks against an isolated demonstration database. Review deployment and expert sign-off requirements.

## Implementation notes

The foundation through reporting phases are implemented. The PostgreSQL transaction is the source of truth for persisted decisions. Independent TypeScript tests exercise the calculation rules and integration tests compare the domain results with SQL-backed outcomes. The final verification record is in [Test cases](TEST_CASES.md). School sign-off and deployment are tracked in [Assumptions](ASSUMPTIONS.md) and [Deployment](DEPLOYMENT.md).
