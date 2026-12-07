# Deployment

Use an isolated Supabase project for each environment and apply versioned migrations before deploying the corresponding app. Configure the production and preview site URLs and password reset redirect URLs. Vercel hosts the Vite build and the Hono function at the same origin. Only the publishable key belongs in Vite environment variables.

Take a database backup before production migrations. Use Supabase scheduled backups or point-in-time recovery as available on the selected plan. Test restoring encrypted backups into an isolated project, verify evidence and Auth profile references, then restrict and rotate credentials according to school policy.

[Hono on Vercel](https://hono.dev/docs/getting-started/vercel) · [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)

## Official workspace

1. Create a Supabase project. Configure email/password sign-in, disable public registration and configure SMTP plus approved reset redirects. Restrict direct database credentials to the deployment operator.
2. Review the migration diff and run `supabase link --project-ref <project-ref>` and `supabase db push` from a trusted environment. Verify the new project starts in official mode. The default seed is empty.
3. Create the initial administrator as a confirmed user in Supabase Auth and run the following once in the project's SQL Editor. Replace the example email with the actual initial administrator. Later accounts are created through the application.

   ```sql
   insert into public.profiles (id, email, name, role)
   select id, email, 'School Administrator', 'administrator'
   from auth.users where email = 'admin@example.edu' and email_confirmed_at is not null;
   ```

4. Import the workspace root as a Vercel project. Use the Vite framework and the repository's `vercel.json`. The Vite output is `apps/web/dist`. Vercel rewrites `/api/v1/*` to the Web Standard handler in `api/index.ts` before the SPA fallback. After deploying, check that `/api/v1/health` returns `{"data":{"status":"ok"}}`.
5. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_API_BASE_URL=/api/v1` for the frontend. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `APP_ENV` and, if needed, comma-separated `ALLOWED_ORIGINS` for the API. Use separate credentials and databases for preview and production. Never prefix a server secret with `VITE_`.
6. Sign in and configure the school, roster, teachers and expert-reviewed educational records. Verify a fictional smoke-test classroom in preview before collecting real records.

Generate types after migrations with `pnpm db:types`. Reset a disposable local database with `supabase db reset` only when its data can be discarded. Use `pnpm demo` to rebuild the fictional classroom after a local reset.
