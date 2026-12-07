# e-ISCMS

The Integrated Student Conduct Management System is a classroom workspace for formative assessment, learning-gap review, teacher-selected remediation and reassessment. It follows the input, process, output and feedback sequence specified in `eISCMS_Data_Flow_and_System_Functions.docx`.

## Run locally

You need Node.js 22.12 or later, pnpm, Docker and the Supabase CLI.

```sh
pnpm install --frozen-lockfile
supabase start
supabase status
cp .env.example .env
```

Set both publishable-key variables in `.env` to the local publishable key and set `SUPABASE_SECRET_KEY` to the local secret. The example uses the isolated project ports in `supabase/config.toml`. Use one terminal for each process.

```sh
pnpm demo
pnpm dev:api
pnpm dev
```

Open [the classroom workspace](http://localhost:5173). The demo loader requires an empty local database. It creates one administrator, eight teachers including a General Mathematics teacher, 38 fictional students, three sample competencies and examples across the intervention cycle.

| Role                        | Sign-in email                                         |
| --------------------------- | ----------------------------------------------------- |
| Administrator               | `admin@eiscms.test`                                   |
| General Mathematics teacher | `math@eiscms.test`                                    |
| Subject teacher             | `teacher1@eiscms.test` through `teacher7@eiscms.test` |

The fictional accounts use `Demo-only-ISCMS-2026!`. Password reset mail arrives in local [Mailpit](http://localhost:56324). For a new cycle, sign in as the mathematics teacher, find `DEMO-038`, record an observation, then enter `DEMO-GM1-1` with 12 of 20 points. Review the recommendation, choose an activity and enter the actual start and completion. Enter `DEMO-GM1-2` with 16 of 20 points to see mastery reached, four points of improvement and a normalized gain of 0.5.

The demo also includes 50 entries in each of the educational rules, assessment instruments, and behavioral indicators catalogs. The added DepEd-referenced templates are drafts. Run `pnpm demo:catalog` after migrations to add them to an existing local demo. [DepEd sources and review notes](docs/DEPED_CATALOG.md)

## Verify

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm test:integration
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
```

The integration and browser suites use the seeded local workspace. They create and remove their own fictional records. See [test cases](docs/TEST_CASES.md) and [deployment](docs/DEPLOYMENT.md) for verification and official setup.

## Documentation

- [Requirements](docs/REQUIREMENTS.md), [implementation plan](docs/IMPLEMENTATION_PLAN.md) and [assumptions](docs/ASSUMPTIONS.md)
- [Architecture](docs/ARCHITECTURE.md), [schema](docs/DATABASE_SCHEMA.md) and [API](docs/API_CONTRACTS.md)
- [Business rules](docs/BUSINESS_RULES.md), [decision matrix](docs/DECISION_MATRIX.md) and [design system](docs/DESIGN_SYSTEM.md)
