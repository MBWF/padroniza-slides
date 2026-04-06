import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import type { ExtractedMeta } from 'shared';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  isArray: (name) => ['p:sp', 'a:p', 'a:r'].includes(name),
});

/** Extrai todos os textos de um slide XML (ppt/slides/slideN.xml) */
function extractTextsFromSlideXml(xml: string): string[] {
  const parsed = parser.parse(xml);
  const texts: string[] = [];

  function walk(obj: unknown) {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      obj.forEach(walk);
      return;
    }
    const record = obj as Record<string, unknown>;
    if ('a:t' in record) {
      const t = record['a:t'];
      if (typeof t === 'string' && t.trim()) texts.push(t.trim());
      else if (typeof t === 'object' && t !== null && '#text' in (t as Record<string, unknown>)) {
        const text = (t as Record<string, unknown>)['#text'];
        if (typeof text === 'string' && text.trim()) texts.push(text.trim());
      }
    }
    for (const val of Object.values(record)) walk(val);
  }

  walk(parsed);
  return texts;
}

/** Extrai metadados do dc:creator em core.xml */
function extractCreator(coreXml: string): string {
  const match = coreXml.match(/<dc:creator>([^<]+)<\/dc:creator>/);
  return match?.[1]?.trim() ?? '';
}

export async function extractMetadata(buffer: Buffer): Promise<ExtractedMeta> {
  const zip = await JSZip.loadAsync(buffer);

  // 1. Tentar extrair creator de docProps/core.xml
  const coreXml = await zip.file('docProps/core.xml')?.async('string');
  const creator = coreXml ? extractCreator(coreXml) : '';

  // 2. Extrair textos do slide 1
  const slide1Xml = await zip.file('ppt/slides/slide1.xml')?.async('string');
  const slide1Texts = slide1Xml ? extractTextsFromSlideXml(slide1Xml) : [];

  // Heurística: nomeProfessor vem do creator ou do maior texto que contém "Prof"
  const nomeProfessor =
    creator || slide1Texts.find((t) => t.toLowerCase().startsWith('prof')) || (slide1Texts[1]?.trim() ?? '');

  // Heurística: disciplina = primeiro texto longo do slide 1
  const disciplina = slide1Texts.find((t) => t.length > 5 && !t.toLowerCase().includes('prof')) || slide1Texts[0] || '';

  // Tema da aula: segundo texto relevante (ou vazio para o operador preencher)
  const temaAula = slide1Texts.find((t) => t !== disciplina && t !== nomeProfessor && t.length > 3) || '';

  return {
    nomeProfessor: nomeProfessor.replace(/^Prof\.?\s*/i, '').trim(),
    disciplina: disciplina.trim(),
    temaAula: temaAula.trim(),
  };
}
