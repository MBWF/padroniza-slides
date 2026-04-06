import { Elysia } from 'elysia';
import { staticPlugin } from '@elysiajs/static';
import { templateRoutes } from './routes/templates';
import { materialRoutes } from './routes/materials';
import { ensureStorageDirs } from './lib/storage';
import path from 'path';

ensureStorageDirs();

const STORAGE_DIR = path.resolve(
  process.env.STORAGE_DIR ?? path.join(import.meta.dir, '..', '..', '..', '..', 'storage'),
);

const app = new Elysia()
  .use(staticPlugin({ assets: path.join(STORAGE_DIR, 'previews'), prefix: '/previews' }))
  .use(templateRoutes)
  .use(materialRoutes)
  .get('/health', () => ({ status: 'ok' }))
  .listen(Number(process.env.PORT ?? 3000));

console.log(`API running at http://localhost:${app.server?.port}`);
