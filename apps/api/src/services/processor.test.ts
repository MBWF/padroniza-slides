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
      <p:cxnSp>
        <p:nvCxnSpPr><p:cNvPr id="15" name="FooterConnector"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr>
        <p:spPr><a:xfrm><a:off x="11101703" y="6399616"/><a:ext cx="0" cy="290940"/></a:xfrm></p:spPr>
      </p:cxnSp>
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
    expect(result).not.toContain('name="FooterConnector"');
    expect(result).toContain('name="BackgroundPic"');
  });

  it('removes old institutional footer and injects the institutional footer package', async () => {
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
        ajusteContraste: false,
        footerImagens: true,
        slidesExcluidos: [],
      },
    });

    const outZip = await JSZip.loadAsync(fs.readFileSync(outputPath));
    const professorSlideOut = await outZip.file('ppt/slides/slide3.xml')?.async('string');
    expect(professorSlideOut).toBeDefined();

    expect(professorSlideOut).not.toContain('name="RodapeInstitucional"');
    expect(professorSlideOut).not.toContain('name="RodapeLogos"');
    expect(professorSlideOut).toContain('name="RodapeFaixa"');
    expect(professorSlideOut).toContain('name="RodapeTextoLegal"');
    expect(professorSlideOut).toContain('name="RodapeNumeroSlide"');
    expect(professorSlideOut).toContain('type="slidenum"');
    expect(professorSlideOut).toContain('name="RodapeSeparador"');
    expect(professorSlideOut).toContain('name="RodapeLogo"');

    const professorRels = await outZip.file('ppt/slides/_rels/slide3.xml.rels')?.async('string');
    expect(professorRels).toBeDefined();
    expect(professorRels).toContain('Target="../media/footer_logo.png"');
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
        ajusteContraste: false,
        footerImagens: true,
        slidesExcluidos: [0],
      },
    });

    const outZip = await JSZip.loadAsync(fs.readFileSync(outputPath));
    const professorSlideOut = await outZip.file('ppt/slides/slide3.xml')?.async('string');
    expect(professorSlideOut).toBeDefined();
    expect(professorSlideOut).not.toContain('name="RodapeInstitucional"');
    expect(professorSlideOut).not.toContain('name="RodapeLogos"');
    expect(professorSlideOut).not.toContain('name="RodapeFaixa"');
    expect(professorSlideOut).not.toContain('name="RodapeTextoLegal"');
    expect(professorSlideOut).not.toContain('name="RodapeNumeroSlide"');
    expect(professorSlideOut).not.toContain('OLD_FOOTER');
    expect(professorSlideOut).toContain('name="Conteudo"');
  });

  it('injects institutional footer as the last elements for visual overlay even with full-bleed image', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'processor-test-'));
    const templatePath = path.join(tempDir, 'template.pptx');
    const professorPath = path.join(tempDir, 'professor.pptx');
    const outputPath = path.join(tempDir, 'output.pptx');

    await createTemplatePptx(templatePath);
    await createProfessorPptx(
      professorPath,
      `<p:pic>
        <p:nvPicPr><p:cNvPr id="61" name="FullBleedImage"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm></p:spPr>
      </p:pic>`,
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
        ajusteContraste: false,
        footerImagens: true,
        slidesExcluidos: [],
      },
    });

    const outZip = await JSZip.loadAsync(fs.readFileSync(outputPath));
    const professorSlideOut = await outZip.file('ppt/slides/slide3.xml')?.async('string');
    expect(professorSlideOut).toBeDefined();
    expect(professorSlideOut).toContain('name="FullBleedImage"');
    expect(professorSlideOut).toContain('name="RodapeFaixa"');

    const fullBleedPos = professorSlideOut?.indexOf('name="FullBleedImage"') ?? -1;
    const templateFooterPos = professorSlideOut?.indexOf('name="RodapeFaixa"') ?? -1;
    const spTreeClosePos = professorSlideOut?.indexOf('</p:spTree>') ?? -1;
    expect(fullBleedPos).toBeGreaterThan(-1);
    expect(templateFooterPos).toBeGreaterThan(fullBleedPos);
    expect(spTreeClosePos).toBeGreaterThan(templateFooterPos);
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
        ajusteContraste: false,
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

describe('enforceMinFontSize', () => {
  const { enforceMinFontSize } = __processorTestUtils;

  it('raises a single sz below 20pt to 2000', () => {
    const xml = '<a:rPr sz="1500"/>';
    expect(enforceMinFontSize(xml)).toBe('<a:rPr sz="2000"/>');
  });

  it('leaves a single sz above 20pt unchanged', () => {
    const xml = '<a:rPr sz="2400"/>';
    expect(enforceMinFontSize(xml)).toBe('<a:rPr sz="2400"/>');
  });

  it('raises only the small sz when runs are mixed', () => {
    const xml = '<a:rPr sz="1200"/><a:rPr sz="2400"/><a:rPr sz="1800"/>';
    expect(enforceMinFontSize(xml)).toBe('<a:rPr sz="2000"/><a:rPr sz="2400"/><a:rPr sz="2000"/>');
  });

  it('leaves slide without any sz attribute unchanged', () => {
    const xml = '<a:rPr lang="pt-BR" dirty="0"><a:latin typeface="Arial"/></a:rPr>';
    expect(enforceMinFontSize(xml)).toBe(xml);
  });

  it('title at 2800 is untouched; body sz rises to 2800 when ajusteTitulo=true', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'minfont-test-'));
    const templatePath = path.join(tempDir, 'template.pptx');
    const professorPath = path.join(tempDir, 'professor.pptx');
    const outputPath = path.join(tempDir, 'output.pptx');

    await createTemplatePptx(templatePath);

    const bodyShape = `<p:sp>
  <p:nvSpPr><p:cNvPr id="50" name="Body"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
  <p:spPr><a:xfrm><a:off x="0" y="1000000"/><a:ext cx="1000000" cy="300000"/></a:xfrm></p:spPr>
  <p:txBody><a:bodyPr/><a:lstStyle/>
    <a:p><a:r><a:rPr sz="1500"/><a:t>Body text</a:t></a:r></a:p>
  </p:txBody>
</p:sp>`;
    await createProfessorPptx(professorPath, bodyShape);

    await processPresentation({
      templatePath,
      professorPath,
      outputPath,
      data: {
        disciplina: 'Disc',
        temaAula: 'Tema',
        nomeProfessor: 'Prof',
        linkedin: 'linkedin.com/in/prof',
        agradecimento: 'Obrigado!',
      },
      formatting: {
        ajusteTitulo: true,
        ajusteContraste: false,
        footerImagens: true,
        slidesExcluidos: [],
      },
    });

    const outZip = await JSZip.loadAsync(fs.readFileSync(outputPath));
    const slideXml = await outZip.file('ppt/slides/slide3.xml')?.async('string');
    expect(slideXml).toBeDefined();
    // ajusteTitulo sets all sz to 2800; enforceMinFontSize leaves 2800 untouched
    expect(slideXml).toContain('sz="2800"');
    expect(slideXml).not.toContain('sz="1500"');
    expect(slideXml).not.toContain('sz="2000"');
  });
});

describe('processor contrast adjustment', () => {
  it('updates text color when ajusteContraste=true and shape is in scope', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'contrast-test-'));
    const templatePath = path.join(tempDir, 'template.pptx');
    const professorPath = path.join(tempDir, 'professor.pptx');
    const outputPath = path.join(tempDir, 'output.pptx');

    await createTemplatePptx(templatePath);
    const shapeWithLowContrast = `<p:sp>
  <p:nvSpPr><p:cNvPr id="70" name="ContrastShape"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
  <p:spPr><a:solidFill><a:srgbClr val="FFF0AA"/></a:solidFill></p:spPr>
  <p:txBody><a:bodyPr/><a:lstStyle/>
    <a:p><a:r><a:rPr sz="1200"><a:solidFill><a:srgbClr val="C5D4EA"/></a:solidFill></a:rPr><a:t>Texto</a:t></a:r></a:p>
  </p:txBody>
</p:sp>`;
    await createProfessorPptx(professorPath, shapeWithLowContrast);

    await processPresentation({
      templatePath,
      professorPath,
      outputPath,
      data: {
        disciplina: 'Disc',
        temaAula: 'Tema',
        nomeProfessor: 'Prof',
        linkedin: 'linkedin.com/in/prof',
        agradecimento: 'Obrigado!',
      },
      formatting: {
        ajusteTitulo: false,
        ajusteContraste: true,
        footerImagens: true,
        slidesExcluidos: [],
      },
    });

    const outZip = await JSZip.loadAsync(fs.readFileSync(outputPath));
    const slideXml = await outZip.file('ppt/slides/slide3.xml')?.async('string');
    expect(slideXml).toBeDefined();
    expect(slideXml).not.toContain('val="C5D4EA"');
  });
});
