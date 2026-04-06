import { Elysia } from 'elysia';
import { templateRoutes } from './routes/templates';
import { materialRoutes } from './routes/materials';
import { ensureStorageDirs } from './lib/storage';

ensureStorageDirs();

const app = new Elysia()
  .use(templateRoutes)
  .use(materialRoutes)
  .get('/health', () => ({ status: 'ok' }))
  .listen(Number(process.env.PORT ?? 3000));

console.log(`API running at http://localhost:${app.server?.port}`);
