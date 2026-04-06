import { Elysia } from 'elysia';
import { prisma } from '../db/client';

export const templateRoutes = new Elysia({ prefix: '/templates' }).get('/', async () => {
  const templates = await prisma.template.findMany({
    where: { ativo: true },
    orderBy: [{ curso: 'asc' }, { turma: 'asc' }],
    select: { id: true, curso: true, turma: true },
  });

  // Agrupa por curso para facilitar dropdown em cascata
  const grouped = templates.reduce<Record<string, { id: string; turma: string }[]>>((acc, t) => {
    if (!acc[t.curso]) acc[t.curso] = [];
    acc[t.curso]!.push({ id: t.id, turma: t.turma });
    return acc;
  }, {});

  return Object.entries(grouped).map(([curso, turmas]) => ({
    curso,
    turmas,
  }));
});
