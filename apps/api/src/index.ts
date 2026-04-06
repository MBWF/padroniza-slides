import { Elysia } from 'elysia';
import { templateRoutes } from './routes/templates';
import { materialRoutes } from './routes/materials';
import { ensureStorageDirs } from './lib/storage';
import { prisma } from './db/client';

ensureStorageDirs();

const app = new Elysia()
  .use(templateRoutes)
  .use(materialRoutes)
  .get('/health', () => ({ status: 'ok' }))
  .listen(Number(process.env.PORT ?? 3000));

console.log(`API running at http://localhost:${app.server?.port}`);

async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  await prisma.$disconnect().catch((err) => {
    console.error('Error during Prisma disconnect:', err);
  });
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
