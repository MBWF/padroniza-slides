import { describe, expect, it } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { __processorTestUtils, processPresentation } from './processor';

function createSlideXml(content: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      ${content}
    </p:spTree>
  </p:cSld>
</p:sld>`;
}

function buildSimpleShape(id: number, name: string, y: number, cy = 200000): string {
  return `<p:sp>
  <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
  <p:spPr><a:xfrm><a:off x="0" y="${y}"/><a:ext cx="1000000" cy="${cy}"/></a:xfrm></p:spPr>
  <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${name}</a:t></a:r></a:p></p:txBody>
</p:sp>`;
}

async function writeZip(filePath: string, zip: JSZip): Promise<void> {
  const buf = await zip.generateAsync({ type: 'nodebuffer' });
  fs.writeFileSync(filePath, buf);
}

async function createTemplatePptx(filePath: string): Promise<void> {
  const zip = new JSZip();
  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
      <p:sldIdLst>
        <p:sldId id="256" r:id="rId2"/>
        <p:sldId id="257" r:id="rId3"/>
        <p:sldId id="258" r:id="rId4"/>
        <p:sldId id="259" r:id="rId5"/>
        <p:sldId id="260" r:id="rId6"/>
      </p:sldIdLst>
    </p:presentation>`,
  );
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
      <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
      <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide3.xml"/>
      <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide4.xml"/>
      <Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide5.xml"/>
    </Relationships>`,
  );
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      <Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      <Override PartName="/ppt/slides/slide3.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      <Override PartName="/ppt/slides/slide4.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      <Override PartName="/ppt/slides/slide5.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
    </Types>`,
  );

  zip.file('ppt/slides/slide1.xml', createSlideXml(buildSimpleShape(1, 'Capa', 1000000)));
  zip.file('ppt/slides/slide2.xml', createSlideXml(buildSimpleShape(2, 'Disclaimer', 1000000)));
  zip.file('ppt/slides/slide4.xml', createSlideXml(buildSimpleShape(4, 'Referencias', 1000000)));
  zip.file('ppt/slides/slide5.xml', createSlideXml(buildSimpleShape(5, 'Encerramento', 1000000)));
  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld>
    <p:spTree>
      ${buildSimpleShape(101, 'LayoutMain', 1000000)}
      ${buildSimpleShape(102, 'LegacyLayoutFooter', 6400000)}
    </p:spTree>
  </p:cSld>
</p:sldLayout>`,
  );
  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
    </Relationships>`,
  );
  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      ${buildSimpleShape(201, 'MasterMain', 1200000)}
      ${buildSimpleShape(202, 'LegacyMasterFooter', 6420000)}
    </p:spTree>
  </p:cSld>
</p:sldMaster>`,
  );

  await writeZip(filePath, zip);
}

async function createProfessorPptx(filePath: string, slideContent: string): Promise<void> {
  const zip = new JSZip();
  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
      <p:sldIdLst>
        <p:sldId id="256" r:id="rId2"/>
      </p:sldIdLst>
    </p:presentation>`,
  );
  zip.file('ppt/slides/slide1.xml', createSlideXml(slideContent));
  await writeZip(filePath, zip);
}

describe('processor footer cleanup', () => {
  it('remove shapes, pics and groups in footer zone', () => {
    const input = createSlideXml(`
      ${buildSimpleShape(10, 'MainBody', 1000000, 300000)}
      ${buildSimpleShape(11, 'FooterShape', 6200000, 200000)}
      <p:pic>
        <p:nvPicPr><p:cNvPr id="12" name="FooterPic"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:spPr><a:xfrm><a:off x="0" y="6400000"/><a:ext cx="1000000" cy="100000"/></a:xfrm></p:spPr>
      </p:pic>
      <p:grpSp>
        <p:nvGrpSpPr><p:cNvPr id="13" name="FooterGroup"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
        <p:grpSpPr><a:xfrm><a:off x="0" y="6150000"/><a:ext cx="1000000" cy="200000"/></a:xfrm></p:grpSpPr>
      </p:grpSp>
      <p:pic>
        <p:nvPicPr><p:cNvPr id="14" name="BackgroundPic"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm></p:spPr>
      </p:pic>
    `);

    const result = __processorTestUtils.removeExistingFooterElements(input);
    expect(result).toContain('name="MainBody"');
    expect(result).not.toContain('name="FooterShape"');
    expect(result).not.toContain('name="FooterPic"');
    expect(result).not.toContain('name="FooterGroup"');
    expect(result).toContain('name="BackgroundPic"');
  });

  it('removes old institutional footer and injects only one copy', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'processor-test-'));
    const templatePath = path.join(tempDir, 'template.pptx');
    const professorPath = path.join(tempDir, 'professor.pptx');
    const outputPath = path.join(tempDir, 'output.pptx');

    await createTemplatePptx(templatePath);
    await createProfessorPptx(
      professorPath,
      `${buildSimpleShape(20, 'Conteudo', 1500000)}
       ${buildSimpleShape(9001, 'RodapeInstitucional', 6400000)}
       ${buildSimpleShape(9002, 'RodapeLogos', 6400000)}`,
    );

    await processPresentation({
      templatePath,
      professorPath,
      outputPath,
      data: {
        disciplina: 'Disciplina',
        temaAula: 'Tema',
        nomeProfessor: 'Professor',
        linkedin: 'linkedin.com/in/prof',
        agradecimento: 'Obrigado!',
      },
      formatting: {
        ajusteTitulo: false,
        ajusteTexto: false,
        footerImagens: true,
        slidesExcluidos: [],
      },
    });

    const outZip = await JSZip.loadAsync(fs.readFileSync(outputPath));
    const professorSlideOut = await outZip.file('ppt/slides/slide3.xml')?.async('string');
    expect(professorSlideOut).toBeDefined();

    const institutionalCount = (professorSlideOut?.match(/name="RodapeInstitucional"/g) ?? []).length;
    const logosCount = (professorSlideOut?.match(/name="RodapeLogos"/g) ?? []).length;
    expect(institutionalCount).toBe(1);
    expect(logosCount).toBe(1);
  });

  it('respects slidesExcluidos and leaves professor slide without injected footer', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'processor-test-'));
    const templatePath = path.join(tempDir, 'template.pptx');
    const professorPath = path.join(tempDir, 'professor.pptx');
    const outputPath = path.join(tempDir, 'output.pptx');

    await createTemplatePptx(templatePath);
    await createProfessorPptx(
      professorPath,
      `${buildSimpleShape(30, 'Conteudo', 1500000)}
       ${buildSimpleShape(31, 'OLD_FOOTER', 6400000)}`,
    );

    await processPresentation({
      templatePath,
      professorPath,
      outputPath,
      data: {
        disciplina: 'Disciplina',
        temaAula: 'Tema',
        nomeProfessor: 'Professor',
        linkedin: 'linkedin.com/in/prof',
        agradecimento: 'Obrigado!',
      },
      formatting: {
        ajusteTitulo: false,
        ajusteTexto: false,
        footerImagens: true,
        slidesExcluidos: [0],
      },
    });

    const outZip = await JSZip.loadAsync(fs.readFileSync(outputPath));
    const professorSlideOut = await outZip.file('ppt/slides/slide3.xml')?.async('string');
    expect(professorSlideOut).toBeDefined();
    expect(professorSlideOut).not.toContain('name="RodapeInstitucional"');
    expect(professorSlideOut).not.toContain('name="RodapeLogos"');
    expect(professorSlideOut).not.toContain('OLD_FOOTER');
    expect(professorSlideOut).toContain('name="Conteudo"');
  });

  it('sanitizes inherited footer from slideLayout1 and linked slideMaster', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'processor-test-'));
    const templatePath = path.join(tempDir, 'template.pptx');
    const professorPath = path.join(tempDir, 'professor.pptx');
    const outputPath = path.join(tempDir, 'output.pptx');

    await createTemplatePptx(templatePath);
    await createProfessorPptx(professorPath, buildSimpleShape(40, 'Conteudo', 1400000));

    await processPresentation({
      templatePath,
      professorPath,
      outputPath,
      data: {
        disciplina: 'Disciplina',
        temaAula: 'Tema',
        nomeProfessor: 'Professor',
        linkedin: 'linkedin.com/in/prof',
        agradecimento: 'Obrigado!',
      },
      formatting: {
        ajusteTitulo: false,
        ajusteTexto: false,
        footerImagens: true,
        slidesExcluidos: [],
      },
    });

    const outZip = await JSZip.loadAsync(fs.readFileSync(outputPath));
    const layoutXml = await outZip.file('ppt/slideLayouts/slideLayout1.xml')?.async('string');
    const masterXml = await outZip.file('ppt/slideMasters/slideMaster1.xml')?.async('string');

    expect(layoutXml).toBeDefined();
    expect(masterXml).toBeDefined();
    expect(layoutXml).toContain('name="LayoutMain"');
    expect(layoutXml).not.toContain('name="LegacyLayoutFooter"');
    expect(masterXml).toContain('name="MasterMain"');
    expect(masterXml).not.toContain('name="LegacyMasterFooter"');
  });
});
