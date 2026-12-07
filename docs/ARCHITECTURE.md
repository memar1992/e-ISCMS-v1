# Architecture

React calls Hono under `/api/v1`. Supabase Auth issues the access token. Hono verifies it, retrieves the active profile and builds a request-scoped Supabase client with the same token. RLS scopes reads by role, workspace and classroom assignment. Narrow PostgreSQL commands authorize writes again before changing records. Database functions independently enforce the educational constraints and write the entire decision and audit record in one transaction. Pure TypeScript functions describe and test the calculations, with database integration tests checking parity. Vercel serves the SPA and Hono from one project.

Official and fictional workspaces are chosen when provisioning an isolated database. Classroom users cannot switch modes. The administrative Auth API uses a backend-only secret. Other operations use the authenticated caller.
