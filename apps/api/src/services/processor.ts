import JSZip from 'jszip';
import fs from 'node:fs';
import path from 'node:path';
import { buildInstitutionalFooterElements, getInstitutionalFooterAssets } from './institutional-footer';
import { applyContrastAdjustmentToSlideXml } from './contrast-adjustment';

export interface ProcessOptions {
  templatePath: string;
  professorPath: string;
  outputPath: string;
  data: {
    disciplina: string;
    temaAula: string;
    nomeProfessor: string;
    linkedin: string;
    agradecimento: string; // "Obrigado!" | "Obrigada!"
  };
  formatting: {
    ajusteTitulo: boolean;
    ajusteContraste: boolean;
    footerImagens: boolean;
    slidesExcluidos: number[];
  };
}

/** Substitui texto exato em XML de slide */
function fillPlaceholder(xml: string, placeholder: string, value: string): string {
  // Placeholders podem estar quebrados em múltiplos <a:r>, então substituímos o texto completo
  const escapedValue = value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
  return xml.replace(new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), escapedValue);
}

/** Conta quantos slides um PPTX tem (lê ppt/presentation.xml) */
async function getSlideCount(zip: JSZip): Promise<number> {
  const presXml = await zip.file('ppt/presentation.xml')?.async('string');
  if (!presXml) return 0;
  const matches = presXml.match(/<p:sldId /g);
  return matches?.length ?? 0;
}

/** Aplica ajuste de fonte em XML de slide (título: Arial 28pt bold, texto: Arial 18pt) */
function applyFontAdjustment(xml: string, isTitleBold: boolean, fontSize: number): string {
  let result = xml;
  result = result.replace(/\bsz="(\d+)"/g, `sz="${fontSize * 100}"`);
  result = result.replace(/typeface="[^"]*"/g, 'typeface="Arial"');
  if (isTitleBold) {
    result = result.replace(/<a:rPr([^>]*?)(\/?)>/g, (_, attrs, selfClosing) => {
      const attrsWithBold = /\bb=/.test(attrs) ? attrs.replace(/\bb="0"/g, 'b="1"') : `${attrs} b="1"`;
      return `<a:rPr${attrsWithBold}${selfClosing}>`;
    });
  }
  return result;
}

/** Eleva qualquer sz abaixo de minPt*100 para minPt*100 — nunca reduz */
function enforceMinFontSize(xml: string, minPt = 20): string {
  return xml.replace(/\bsz="(\d+)"/g, (_, val) => {
    const sz = parseInt(val, 10);
    return sz < minPt * 100 ? `sz="${minPt * 100}"` : `sz="${val}"`;
  });
}

const FOOTER_ZONE_START_Y = 6100000;
const FOOTER_MAX_HEIGHT = 1200000;
const INSTITUTIONAL_FOOTER_SIGNATURE = /name="RodapeInstitucional"|name="RodapeLogos"|id="9001"|id="9002"/;
const IMAGE_RELATIONSHIP_TYPE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';
const RELS_XMLNS = 'http://schemas.openxmlformats.org/package/2006/relationships';

function parseTransformMetrics(elementXml: string): { y: number; cy: number } | null {
  const offMatch = elementXml.match(/<a:off[^>]*\by="(\d+)"/);
  if (!offMatch) return null;
  const offY = offMatch[1];
  if (!offY) return null;

  const y = parseInt(offY, 10);
  if (Number.isNaN(y)) return null;

  const extMatch = elementXml.match(/<a:ext[^>]*\bcy="(\d+)"/);
  const extCy = extMatch?.[1];
  const cy = extCy ? parseInt(extCy, 10) : 0;
  return { y, cy: Number.isNaN(cy) ? 0 : cy };
}

function isInstitutionalFooterElement(elementXml: string): boolean {
  return INSTITUTIONAL_FOOTER_SIGNATURE.test(elementXml);
}

function isFooterZoneElement(elementXml: string): boolean {
  const metrics = parseTransformMetrics(elementXml);
  if (!metrics) return false;

  // Remove apenas elementos ancorados no rodapé (ou tocando a faixa)
  // e evita excluir imagens/full-bleed muito altas.
  if (metrics.y >= FOOTER_ZONE_START_Y) return true;
  if (metrics.cy > FOOTER_MAX_HEIGHT) return false;
  return metrics.y + metrics.cy >= FOOTER_ZONE_START_Y;
}

/** Remove elementos de rodapé existentes (shape/picture/group) e rodapé institucional prévio */
function removeExistingFooterElements(slideXml: string): string {
  return slideXml.replace(/<p:(sp|pic|grpSp|cxnSp)\b[\s\S]*?<\/p:\1>/g, (match) => {
    if (isInstitutionalFooterElement(match)) return '';
    if (isFooterZoneElement(match)) return '';
    return match;
  });
}

function getMaxShapeId(slideXml: string): number {
  const ids = [...slideXml.matchAll(/<p:cNvPr[^>]*\bid="(\d+)"/g)].map((m) => parseInt(m[1] ?? '0', 10));
  if (ids.length === 0) return 0;
  return Math.max(...ids.filter((id) => !Number.isNaN(id)));
}

function remapFooterShapeId(elementXml: string, newId: number): string {
  return elementXml.replace(/<p:cNvPr\b([^>]*)>/, (_match, attrs) => {
    if (/\bid="\d+"/.test(attrs)) {
      return `<p:cNvPr${attrs.replace(/\bid="\d+"/, `id="${newId}"`)}>`;
    }
    return `<p:cNvPr id="${newId}"${attrs}>`;
  });
}

function buildOverlayFooterXml(slideXml: string, footerElements: string[]): string {
  if (footerElements.length === 0) return '';
  let nextId = getMaxShapeId(slideXml) + 1;
  const remappedElements = footerElements.map((element) => {
    const remapped = remapFooterShapeId(element, nextId);
    nextId += 1;
    return remapped;
  });
  return remappedElements.join('');
}

function resolveRelsTarget(baseFilePath: string, target: string): string {
  const baseDir = path.posix.dirname(baseFilePath);
  return path.posix.normalize(path.posix.join(baseDir, target));
}

async function sanitizeFooterInFile(zip: JSZip, filePath: string): Promise<void> {
  const xml = await zip.file(filePath)?.async('string');
  if (!xml) return;
  const cleaned = removeExistingFooterElements(xml);
  if (cleaned !== xml) {
    zip.file(filePath, cleaned);
  }
}

/**
 * Remove footer herdado do layout/master usado pelos slides do professor.
 * Isso evita dupla renderização (layout/master + injeção no slide).
 */
async function sanitizeInheritedFooterFromTemplate(zip: JSZip): Promise<void> {
  const layoutPath = 'ppt/slideLayouts/slideLayout1.xml';
  await sanitizeFooterInFile(zip, layoutPath);

  const layoutRelsPath = 'ppt/slideLayouts/_rels/slideLayout1.xml.rels';
  const relsXml = await zip.file(layoutRelsPath)?.async('string');
  if (!relsXml) return;

  const masterTargets = [
    ...relsXml.matchAll(/<Relationship[^>]*Type="[^"]*\/slideMaster"[^>]*Target="([^"]+)"[^>]*\/>/g),
  ]
    .map((m) => m[1])
    .filter((target): target is string => Boolean(target));

  for (const target of masterTargets) {
    const masterPath = resolveRelsTarget(layoutPath, target);
    await sanitizeFooterInFile(zip, masterPath);
  }
}

function getMaxRelationshipId(relsXml: string): number {
  const matches = [...relsXml.matchAll(/\bId="rId(\d+)"/g)].map((match) => parseInt(match[1] ?? '0', 10));
  const valid = matches.filter((value) => !Number.isNaN(value));
  return valid.length > 0 ? Math.max(...valid) : 0;
}

function ensureRelationship(
  relsXml: string,
  relationshipType: string,
  target: string,
): { relsXml: string; relationshipId: string } {
  const existingMatch = relsXml.match(
    new RegExp(
      `<Relationship[^>]*\\bId="(rId\\d+)"[^>]*\\bType="${relationshipType.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*\\bTarget="${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*/>`,
    ),
  );
  if (existingMatch?.[1]) {
    return { relsXml, relationshipId: existingMatch[1] };
  }

  const baseXml =
    relsXml.trim() ||
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${RELS_XMLNS}">\n</Relationships>`;
  const nextId = `rId${getMaxRelationshipId(baseXml) + 1}`;
  const relationshipXml = `<Relationship Id="${nextId}" Type="${relationshipType}" Target="${target}"/>`;
  const updatedXml = baseXml.replace('</Relationships>', `  ${relationshipXml}\n</Relationships>`);
  return { relsXml: updatedXml, relationshipId: nextId };
}

function persistInstitutionalFooterMedia(outputZip: JSZip): void {
  for (const asset of getInstitutionalFooterAssets()) {
    outputZip.file(asset.targetPath, asset.bytes);
  }
}

/** Calcula o maior rId numérico existente nos relacionamentos não-slide */
function getMaxNonSlideRId(relsXml: string): number {
  const nonSlide = relsXml.replace(/<Relationship[^>]*Type="[^"]*\/slide"[^>]*\/>/g, '');
  const matches = [...nonSlide.matchAll(/Id="rId(\d+)"/g)];
  if (matches.length === 0) return 0;
  return Math.max(...matches.map((m) => parseInt(m[1] ?? '0', 10)));
}

/** Rebuild ppt/presentation.xml com nova lista de slides */
async function rebuildPresentationXml(templateZip: JSZip, totalSlides: number, startRId: number): Promise<string> {
  const presXml = await templateZip.file('ppt/presentation.xml')?.async('string');
  if (!presXml) throw new Error('Template sem ppt/presentation.xml');

  const slideIds = Array.from({ length: totalSlides }, (_, i) => {
    const id = 256 + i;
    const rId = `rId${startRId + 1 + i}`;
    return `<p:sldId id="${id}" r:id="${rId}"/>`;
  }).join('\n    ');

  return presXml.replace(/<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/, `<p:sldIdLst>\n    ${slideIds}\n  </p:sldIdLst>`);
}

/** Rebuild ppt/_rels/presentation.xml.rels com nova lista de slides */
async function rebuildPresentationRels(templateZip: JSZip, totalSlides: number, startRId: number): Promise<string> {
  const relsXml = await templateZip.file('ppt/_rels/presentation.xml.rels')?.async('string');
  if (!relsXml) throw new Error('Template sem presentation.xml.rels');

  const base = relsXml.replace(/<Relationship[^>]*Type="[^"]*\/slide"[^>]*\/>/g, '');

  const slideRels = Array.from({ length: totalSlides }, (_, i) => {
    const rId = `rId${startRId + 1 + i}`;
    return `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`;
  }).join('\n  ');

  return base.replace('</Relationships>', `  ${slideRels}\n</Relationships>`);
}

/** Rebuild [Content_Types].xml com as entradas corretas de slides */
async function rebuildContentTypesXml(templateZip: JSZip, totalSlides: number): Promise<string> {
  const xml = await templateZip.file('[Content_Types].xml')?.async('string');
  if (!xml) throw new Error('Template sem [Content_Types].xml');

  // Remove entradas de slides existentes
  let result = xml.replace(/<Override PartName="\/ppt\/slides\/slide\d+\.xml"[^>]*\/>/g, '');

  // Adiciona entradas para todos os slides do output
  const slideEntries = Array.from(
    { length: totalSlides },
    (_, i) =>
      `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
  ).join('\n  ');

  // Insere antes de </Types>
  result = result.replace('</Types>', `  ${slideEntries}\n</Types>`);

  return result;
}

export async function processPresentation(opts: ProcessOptions): Promise<void> {
  const { templatePath, professorPath, outputPath, data, formatting } = opts;
  const excludedSet = new Set(formatting.slidesExcluidos);

  const templateBuf = fs.readFileSync(templatePath);
  const professorBuf = fs.readFileSync(professorPath);

  const templateZip = await JSZip.loadAsync(templateBuf);
  const professorZip = await JSZip.loadAsync(professorBuf);

  const profSlideCount = await getSlideCount(professorZip);
  const totalSlides = 2 + profSlideCount + 2; // template[1,2] + prof[all] + template[4,5]

  // Validate that template has the required slides at indices 1, 2, 4, 5
  const templateSlideCount = await getSlideCount(templateZip);
  const requiredTemplateSlides = [1, 2, 4, 5];
  for (const idx of requiredTemplateSlides) {
    if (idx > templateSlideCount) {
      throw new Error(
        `Template inválido: esperado pelo menos 5 slides, mas tem apenas ${templateSlideCount}. ` +
          `Slide ${idx} é obrigatório (capa=1, disclaimer=2, referências=4, encerramento=5).`,
      );
    }
    const slideFile = templateZip.file(`ppt/slides/slide${idx}.xml`);
    if (!slideFile) {
      throw new Error(
        `Template inválido: slide${idx}.xml não encontrado no arquivo PPTX. ` +
          `Slides obrigatórios: capa(1), disclaimer(2), referências(4), encerramento(5).`,
      );
    }
  }

  const outputZip = new JSZip();
  const copyPromises: Promise<void>[] = [];
  templateZip.forEach((relativePath, file) => {
    if (!file.dir && !relativePath.startsWith('ppt/slides/')) {
      copyPromises.push(
        file.async('nodebuffer').then((buf) => {
          outputZip.file(relativePath, buf);
        }),
      );
    }
  });
  try {
    await Promise.all(copyPromises);
  } catch (err) {
    throw new Error(`Falha ao copiar arquivos base do template: ${err instanceof Error ? err.message : String(err)}`);
  }
  await sanitizeInheritedFooterFromTemplate(outputZip);
  persistInstitutionalFooterMedia(outputZip);

  const slideSlots: { zip: JSZip; slideIndex: number }[] = [
    { zip: templateZip, slideIndex: 1 }, // template capa
    { zip: templateZip, slideIndex: 2 }, // template disclaimer
    ...Array.from({ length: profSlideCount }, (_, i) => ({
      zip: professorZip,
      slideIndex: i + 1,
    })),
    { zip: templateZip, slideIndex: 4 }, // template referências
    { zip: templateZip, slideIndex: 5 }, // template encerramento
  ];

  for (let i = 0; i < slideSlots.length; i++) {
    const slot = slideSlots[i];
    if (!slot) continue;
    const { zip, slideIndex } = slot;
    const outSlideNum = i + 1;
    const sourceFile = `ppt/slides/slide${slideIndex}.xml`;
    const destFile = `ppt/slides/slide${outSlideNum}.xml`;
    const sourceRels = `ppt/slides/_rels/slide${slideIndex}.xml.rels`;
    const destRels = `ppt/slides/_rels/slide${outSlideNum}.xml.rels`;

    let slideXml = (await zip.file(sourceFile)?.async('string')) ?? '';
    let relsXml = (await zip.file(sourceRels)?.async('string')) ?? '';

    if (zip === templateZip && slideIndex === 1) {
      slideXml = fillPlaceholder(slideXml, 'Título da aula/disciplina', `${data.disciplina} — ${data.temaAula}`);
      slideXml = fillPlaceholder(slideXml, 'Nome do(a) Professor(a)', data.nomeProfessor);
    }
    if (zip === templateZip && slideIndex === 5) {
      slideXml = fillPlaceholder(slideXml, 'Obrigado(a)!', data.agradecimento);
      slideXml = fillPlaceholder(slideXml, 'Nome do(a) Professor(a) |', `${data.nomeProfessor} |`);
      slideXml = fillPlaceholder(slideXml, 'linkedin.perfil.com', data.linkedin);
    }

    if (zip === professorZip) {
      if (formatting.ajusteTitulo) {
        slideXml = applyFontAdjustment(slideXml, true, 28);
      }
      slideXml = enforceMinFontSize(slideXml);
      if (formatting.ajusteContraste) {
        slideXml = applyContrastAdjustmentToSlideXml(slideXml);
      }
      if (relsXml) {
        relsXml = relsXml.replace(/Target="\.\.\/media\/([^"]+)"/g, 'Target="../media/prof_$1"');
        relsXml = relsXml.replace(/<Relationship[^>]*\/notesSlide[^>]*\/>\n?/g, '');
      }

      // i=0 → template capa, i=1 → template disclaimer, i=2 → prof slide 0, ...
      const professorSlideIndex = i - 2;
      slideXml = removeExistingFooterElements(slideXml);
      if (!excludedSet.has(professorSlideIndex)) {
        const relLink = ensureRelationship(relsXml, IMAGE_RELATIONSHIP_TYPE, '../media/footer_logo.png');
        relsXml = relLink.relsXml;

        const footerOverlayXml = buildOverlayFooterXml(
          slideXml,
          buildInstitutionalFooterElements(relLink.relationshipId),
        );
        if (footerOverlayXml) {
          slideXml = slideXml.replace('</p:spTree>', `${footerOverlayXml}</p:spTree>`);
        }
      }
    }

    outputZip.file(destFile, slideXml);
    if (zip === professorZip && relsXml) {
      // Aponta para layout 1 do template
      relsXml = relsXml.replace(
        /Target="\.\.\/slideLayouts\/slideLayout\d+\.xml"/g,
        'Target="../slideLayouts/slideLayout1.xml"',
      );
    }
    if (relsXml) outputZip.file(destRels, relsXml);
  }

  // Copiar mídias do professor
  const mediaPromises: Promise<void>[] = [];
  professorZip.forEach((relativePath, file) => {
    if (!file.dir && relativePath.startsWith('ppt/media/')) {
      const fileName = relativePath.split('/').pop();
      if (!fileName) return;
      mediaPromises.push(
        file.async('nodebuffer').then((buf) => {
          outputZip.file(`ppt/media/prof_${fileName}`, buf);
        }),
      );
    }
  });
  try {
    await Promise.all(mediaPromises);
  } catch (err) {
    throw new Error(`Falha ao copiar mídias do professor: ${err instanceof Error ? err.message : String(err)}`);
  }

  const templateRelsXml = (await templateZip.file('ppt/_rels/presentation.xml.rels')?.async('string')) ?? '';
  const startRId = getMaxNonSlideRId(templateRelsXml);

  const newPresXml = await rebuildPresentationXml(templateZip, totalSlides, startRId);
  const newPresRels = await rebuildPresentationRels(templateZip, totalSlides, startRId);
  outputZip.file('ppt/presentation.xml', newPresXml);
  outputZip.file('ppt/_rels/presentation.xml.rels', newPresRels);

  const newContentTypes = await rebuildContentTypesXml(templateZip, totalSlides);
  outputZip.file('[Content_Types].xml', newContentTypes);

  const outBuf = await outputZip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
  });
  // Atomic write: write to a temp file then rename to prevent torn reads
  const tmpPath = `${outputPath}.tmp`;
  fs.writeFileSync(tmpPath, outBuf);
  fs.renameSync(tmpPath, outputPath);
}

export const __processorTestUtils = {
  parseTransformMetrics,
  isInstitutionalFooterElement,
  isFooterZoneElement,
  removeExistingFooterElements,
  sanitizeInheritedFooterFromTemplate,
  enforceMinFontSize,
};
