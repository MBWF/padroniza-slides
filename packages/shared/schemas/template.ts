import { z } from 'zod';

export const TemplateSchema = z.object({
  id: z.string(),
  curso: z.string(),
  turma: z.string(),
  ativo: z.boolean(),
});

export type Template = z.infer<typeof TemplateSchema>;

export const TemplatesResponseSchema = z.array(
  z.object({
    curso: z.string(),
    turmas: z.array(z.object({ id: z.string(), turma: z.string() })),
  }),
);

export type TemplatesResponse = z.infer<typeof TemplatesResponseSchema>;
