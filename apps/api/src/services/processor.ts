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

/** Remove <p:sp> elements cuja posição Y > 6100000 EMU (rodapé pré-existente do professor) */
function removeExistingFooterShapes(slideXml: string): string {
  return slideXml.replace(/<p:sp>[\s\S]*?<\/p:sp>/g, (match) => {
    const offMatch = match.match(/<a:off[^>]*y="(\d+)"/);
    if (offMatch) {
      const y = parseInt(offMatch[1]!);
      if (y > 6100000) return '';
    }
    return match;
  });
}

/** Constrói o XML do rodapé institucional como dois <p:sp> para injeção no spTree */
function buildFooterXml(): string {
  return `<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="9001" name="RodapeInstitucional"/>
    <p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm>
      <a:off x="0" y="6400000"/>
      <a:ext cx="7000000" cy="458000"/>
    </a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
    <a:noFill/>
  </p:spPr>
  <p:txBody>
    <a:bodyPr wrap="square" lIns="91440" rIns="91440" tIns="45720" bIns="45720" anchor="ctr"/>
    <a:lstStyle/>
    <a:p>
      <a:r>
        <a:rPr lang="pt-BR" sz="800" dirty="0">
          <a:latin typeface="Arial"/>
        </a:rPr>
        <a:t>A responsabilidade pela idoneidade, originalidade e licitude dos conte\u00fados did\u00e1ticos apresentados \u00e9 do professor.</a:t>
      </a:r>
    </a:p>
    <a:p>
      <a:r>
        <a:rPr lang="pt-BR" sz="800" dirty="0">
          <a:latin typeface="Arial"/>
        </a:rPr>
        <a:t>Proibida a reprodu\u00e7\u00e3o, total ou parcial, sem autoriza\u00e7\u00e3o. Lei n\u00ba 9610/98</a:t>
      </a:r>
    </a:p>
  </p:txBody>
</p:sp>
<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="9002" name="RodapeLogos"/>
    <p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm>
      <a:off x="9000000" y="6400000"/>
      <a:ext cx="3192000" cy="458000"/>
    </a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
    <a:noFill/>
  </p:spPr>
  <p:txBody>
    <a:bodyPr wrap="square" lIns="91440" rIns="91440" tIns="45720" bIns="45720" anchor="ctr"/>
    <a:lstStyle/>
    <a:p>
      <a:pPr algn="r"/>
      <a:r>
        <a:rPr lang="pt-BR" sz="800" b="1" dirty="0">
          <a:latin typeface="Arial"/>
        </a:rPr>
        <a:t>pecege | MBI | USP | ESALQ</a:t>
      </a:r>
    </a:p>
  </p:txBody>
</p:sp>`;
}

/** Calcula o maior rId numérico existente nos relacionamentos não-slide */
function getMaxNonSlideRId(relsXml: string): number {
  const nonSlide = relsXml.replace(/<Relationship[^>]*Type="[^"]*\/slide"[^>]*\/>/g, '');
  const matches = [...nonSlide.matchAll(/Id="rId(\d+)"/g)];
  if (matches.length === 0) return 0;
  return Math.max(...matches.map((m) => parseInt(m[1]!)));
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

      // i=0 → template capa, i=1 → template disclaimer, i=2 → prof slide 0, ...
      const professorSlideIndex = i - 2;
      slideXml = removeExistingFooterShapes(slideXml);
      if (!excludedSet.has(professorSlideIndex)) {
        slideXml = slideXml.replace('</p:spTree>', `${buildFooterXml()}</p:spTree>`);
      }
    }

    outputZip.file(destFile, slideXml);

    const sourceRels = `ppt/slides/_rels/slide${slideIndex}.xml.rels`;
    const destRels = `ppt/slides/_rels/slide${outSlideNum}.xml.rels`;
    let relsXml = (await zip.file(sourceRels)?.async('string')) ?? '';
    if (zip === professorZip && relsXml) {
      // Aponta para layout 1 do template
      relsXml = relsXml.replace(
        /Target="\.\.\/slideLayouts\/slideLayout\d+\.xml"/g,
        'Target="../slideLayouts/slideLayout1.xml"',
      );
      // Mídia renomeada com prefixo prof_
      relsXml = relsXml.replace(/Target="\.\.\/media\/([^"]+)"/g, 'Target="../media/prof_$1"');
      // Remove referências a notesSlides (não copiamos)
      relsXml = relsXml.replace(/<Relationship[^>]*\/notesSlide[^>]*\/>\n?/g, '');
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
