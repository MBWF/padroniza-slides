import { describe, expect, it } from 'bun:test';
import { Elysia } from 'elysia';
import { templateRoutes } from './templates';

describe('GET /templates', () => {
  it('retorna lista de cursos com turmas', async () => {
    const app = new Elysia().use(templateRoutes);
    const res = await app.handle(new Request('http://localhost/templates'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data)).toBe(true);
  });
});
