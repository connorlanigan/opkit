import { serve } from '@hono/node-server';
import opkitApp from './app.ts';

serve(
  {
    fetch: opkitApp.fetch,
    port: 3000,
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`);
  }
);
