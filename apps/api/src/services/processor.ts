import JSZip from 'jszip';
import fs from 'fs';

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
    ajusteTexto: boolean;
    footerImagens: boolean;
  };
}

/** Substitui texto exato em XML de slide */
function fillPlaceholder(xml: string, placeholder: string, value: string): string {
  // Placeholders podem estar quebrados em múltiplos <a:r>, então substituímos o texto completo
  return xml.replace(new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), value);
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
    result = result.replace(/<a:rPr([^>]*)>/g, (match, attrs) => {
      if (!attrs.includes('b=')) return `<a:rPr${attrs} b="1">`;
      return match.replace(/b="0"/, 'b="1"');
    });
  }
  return result;
}

/** Rebuild ppt/presentation.xml com nova lista de slides */
async function rebuildPresentationXml(templateZip: JSZip, totalSlides: number): Promise<string> {
  const presXml = await templateZip.file('ppt/presentation.xml')?.async('string');
  if (!presXml) throw new Error('Template sem ppt/presentation.xml');

  const slideIds = Array.from({ length: totalSlides }, (_, i) => {
    const id = 256 + i;
    const rId = `rId${i + 2}`;
    return `<p:sldId id="${id}" r:id="${rId}"/>`;
  }).join('\n    ');

  return presXml.replace(/<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/, `<p:sldIdLst>\n    ${slideIds}\n  </p:sldIdLst>`);
}

/** Rebuild ppt/_rels/presentation.xml.rels com nova lista de slides */
async function rebuildPresentationRels(templateZip: JSZip, totalSlides: number): Promise<string> {
  const relsXml = await templateZip.file('ppt/_rels/presentation.xml.rels')?.async('string');
  if (!relsXml) throw new Error('Template sem presentation.xml.rels');

  let base = relsXml.replace(/<Relationship[^>]*Type="[^"]*\/slide"[^>]*\/>/g, '');
  base = base.replace(/<\/Relationships>/, '');

  const slideRels = Array.from({ length: totalSlides }, (_, i) => {
    const rId = `rId${i + 2}`;
    return `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`;
  }).join('\n  ');

  return base + `\n  ${slideRels}\n</Relationships>`;
}

/** Rebuild [Content_Types].xml com as entradas corretas de slides */
async function rebuildContentTypesXml(templateZip: JSZip, totalSlides: number): Promise<string> {
  const xml = await templateZip.file('[Content_Types].xml')?.async('string');
  if (!xml) throw new Error('Template sem [Content_Types].xml');

  // Remove entradas de slides existentes
  let result = xml.replace(/<Override PartName="\/ppt\/slides\/slide\d+\.xml"[^/]*\/>/g, '');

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

  const templateBuf = fs.readFileSync(templatePath);
  const professorBuf = fs.readFileSync(professorPath);

  const templateZip = await JSZip.loadAsync(templateBuf);
  const professorZip = await JSZip.loadAsync(professorBuf);

  const profSlideCount = await getSlideCount(professorZip);
  const totalSlides = 2 + profSlideCount + 2; // template[1,2] + prof[all] + template[4,5]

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
  await Promise.all(copyPromises);

  const slideSlots: { zip: JSZip; slideIndex: number }[] = [
    { zip: templateZip, slideIndex: 1 }, // template capa
    { zip: templateZip, slideIndex: 2 }, // template disclaimer
    ...Array.from({ length: profSlideCount }, (_, i) => ({ zip: professorZip, slideIndex: i + 1 })),
    { zip: templateZip, slideIndex: 4 }, // template referências
    { zip: templateZip, slideIndex: 5 }, // template encerramento
  ];

  for (let i = 0; i < slideSlots.length; i++) {
    const { zip, slideIndex } = slideSlots[i]!;
    const outSlideNum = i + 1;
    const sourceFile = `ppt/slides/slide${slideIndex}.xml`;
    const destFile = `ppt/slides/slide${outSlideNum}.xml`;

    let slideXml = (await zip.file(sourceFile)?.async('string')) ?? '';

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
      if (formatting.ajusteTitulo && formatting.ajusteTexto) {
        // Aplica texto primeiro (18pt), depois título (28pt bold) — título vence
        slideXml = applyFontAdjustment(slideXml, false, 18);
        slideXml = applyFontAdjustment(slideXml, true, 28);
      } else if (formatting.ajusteTitulo) {
        slideXml = applyFontAdjustment(slideXml, true, 28);
      } else if (formatting.ajusteTexto) {
        slideXml = applyFontAdjustment(slideXml, false, 18);
      }
    }

    outputZip.file(destFile, slideXml);

    const sourceRels = `ppt/slides/_rels/slide${slideIndex}.xml.rels`;
    const destRels = `ppt/slides/_rels/slide${outSlideNum}.xml.rels`;
    let relsXml = (await zip.file(sourceRels)?.async('string')) ?? '';
    if (zip === professorZip && relsXml) {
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
      const fileName = relativePath.split('/').pop()!;
      mediaPromises.push(
        file.async('nodebuffer').then((buf) => {
          outputZip.file(`ppt/media/prof_${fileName}`, buf);
        }),
      );
    }
  });
  await Promise.all(mediaPromises);

  const newPresXml = await rebuildPresentationXml(templateZip, totalSlides);
  const newPresRels = await rebuildPresentationRels(templateZip, totalSlides);
  outputZip.file('ppt/presentation.xml', newPresXml);
  outputZip.file('ppt/_rels/presentation.xml.rels', newPresRels);

  const newContentTypes = await rebuildContentTypesXml(templateZip, totalSlides);
  outputZip.file('[Content_Types].xml', newContentTypes);

  const outBuf = await outputZip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(outputPath, outBuf);
}
