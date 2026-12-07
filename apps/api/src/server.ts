import { serve } from '@hono/node-server';
import app from './app';

serve(
  { fetch: app.fetch, hostname: '127.0.0.1', port: Number(process.env.PORT ?? 5174) },
  ({ port }) => {
    console.log(`e-ISCMS API listening on http://127.0.0.1:${port}`);
  },
);
