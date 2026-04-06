import { Elysia } from 'elysia';
import { prisma } from '../db/client';

export const templateRoutes = new Elysia({ prefix: '/templates' }).get('/', async () => {
  const templates = await prisma.template.findMany({
    where: { ativo: true },
    orderBy: { curso: 'asc' },
    select: { curso: true },
  });

  return [...new Set(templates.map((t) => t.curso))].map((curso) => ({ curso }));
});
