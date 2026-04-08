import { z } from 'zod';

export const ExtractedMetaSchema = z.object({
  nomeProfessor: z.string(),
  disciplina: z.string(),
  temaAula: z.string(),
});

export type ExtractedMeta = z.infer<typeof ExtractedMetaSchema>;

export const CreateMaterialSchema = z.object({
  templateId: z.string().min(1),
  disciplina: z.string().min(1),
  temaAula: z.string().min(1),
  nomeProfessor: z.string().min(1),
  linkedin: z.string().min(1),
  agradecimento: z.enum(['Obrigado!', 'Obrigada!']),
  ajusteTitulo: z.boolean(),
  ajusteContraste: z.boolean(),
  footerImagens: z.boolean(),
});

export type CreateMaterial = z.infer<typeof CreateMaterialSchema>;

export const MaterialStatusSchema = z.object({
  id: z.string(),
  status: z.enum(['pendente', 'processando', 'concluido', 'erro']),
  erroMsg: z.string().nullable(),
  arquivoPadronizado: z.string().nullable(),
  previewDir: z.string().nullable(),
});

export type MaterialStatus = z.infer<typeof MaterialStatusSchema>;
