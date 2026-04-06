import { describe, expect, it } from 'bun:test';
import { extractMetadata } from './extractor';
import fs from 'fs';

describe('extractMetadata', () => {
  it('extrai metadados de um PPTX real', async () => {
    const buf = fs.readFileSync(
      '/Users/marcio/Desktop/repositorios/tasks/Slides/Gestao de Credito 13 e 20.01.2026_SL.pptx',
    );
    const meta = await extractMetadata(buf);
    expect(meta).toHaveProperty('nomeProfessor');
    expect(meta).toHaveProperty('disciplina');
    expect(meta).toHaveProperty('temaAula');
    expect(typeof meta.nomeProfessor).toBe('string');
  });
});
