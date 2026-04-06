const BASE = '/api';

export async function fetchTemplates() {
  const res = await fetch(`${BASE}/templates`);
  if (!res.ok) throw new Error('Erro ao buscar templates');
  return res.json() as Promise<{ curso: string; turmas: { id: string; turma: string }[] }[]>;
}

export async function extractMetadata(file: File) {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${BASE}/materials/extract`, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Erro ao extrair metadados');
  return res.json() as Promise<{ nomeProfessor: string; disciplina: string; temaAula: string }>;
}

export interface CreateMaterialPayload {
  file: File;
  templateId: string;
  disciplina: string;
  temaAula: string;
  nomeProfessor: string;
  linkedin: string;
  agradecimento: 'Obrigado!' | 'Obrigada!';
  ajusteTitulo: boolean;
  ajusteTexto: boolean;
  footerImagens: boolean;
}

export async function createMaterial(payload: CreateMaterialPayload) {
  const form = new FormData();
  form.append('file', payload.file);
  form.append('templateId', payload.templateId);
  form.append('disciplina', payload.disciplina);
  form.append('temaAula', payload.temaAula);
  form.append('nomeProfessor', payload.nomeProfessor);
  form.append('linkedin', payload.linkedin);
  form.append('agradecimento', payload.agradecimento);
  form.append('ajusteTitulo', String(payload.ajusteTitulo));
  form.append('ajusteTexto', String(payload.ajusteTexto));
  form.append('footerImagens', String(payload.footerImagens));
  const res = await fetch(`${BASE}/materials`, { method: 'POST', body: form });
  return res.json() as Promise<{ id: string; status: string; erroMsg?: string }>;
}

export async function getMaterialStatus(id: string) {
  const res = await fetch(`${BASE}/materials/${id}`);
  if (!res.ok) throw new Error('Erro ao buscar status');
  return res.json() as Promise<{ id: string; status: string; erroMsg: string | null }>;
}

export function getMaterialDownloadUrl(id: string) {
  return `${BASE}/materials/${id}/download`;
}

export async function getMaterialPreview(id: string) {
  const res = await fetch(`${BASE}/materials/${id}/preview`);
  if (!res.ok) return [];
  return res.json() as Promise<{ slide: number; original: string; padronizado: string }[]>;
}
