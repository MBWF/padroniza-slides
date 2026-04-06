import { Elysia, t } from 'elysia';
import { extractMetadata } from '../services/extractor';
import { processPresentation } from '../services/processor';
import { prisma } from '../db/client';
import { storagePaths } from '../lib/storage';
import fs from 'fs';
import path from 'path';

export const materialRoutes = new Elysia({ prefix: '/materials' })
  // POST /materials/extract — extrai metadados do PPTX
  .post(
    '/extract',
    async ({ body }) => {
      const file = body.file as File;
      const buffer = Buffer.from(await file.arrayBuffer());
      return await extractMetadata(buffer);
    },
    {
      body: t.Object({ file: t.File() }),
    },
  )

  // POST /materials — cria material e processa
  .post(
    '/',
    async ({ body, set }) => {
      const file = body.file as File;
      const buffer = Buffer.from(await file.arrayBuffer());

      // Verificar que o template existe
      const template = await prisma.template.findUnique({ where: { id: body.templateId } });
      if (!template) {
        set.status = 404;
        return { error: 'Template não encontrado' };
      }

      // Criar registro do Material
      const material = await prisma.material.create({
        data: {
          templateId: body.templateId,
          disciplina: body.disciplina,
          temaAula: body.temaAula,
          nomeProfessor: body.nomeProfessor,
          linkedin: body.linkedin,
          agradecimento: body.agradecimento,
          ajusteTitulo: body.ajusteTitulo === 'true' || body.ajusteTitulo === true,
          ajusteTexto: body.ajusteTexto === 'true' || body.ajusteTexto === true,
          footerImagens: body.footerImagens === 'true' || body.footerImagens === true,
          arquivoOriginal: storagePaths.uploadFile('tmp'),
          status: 'processando',
        },
      });

      // Salvar arquivo original
      const uploadPath = storagePaths.uploadFile(material.id);
      fs.writeFileSync(uploadPath, buffer);

      // Atualizar path do arquivo original
      await prisma.material.update({
        where: { id: material.id },
        data: { arquivoOriginal: uploadPath },
      });

      try {
        const outputPath = storagePaths.outputFile(material.id);

        await processPresentation({
          templatePath: path.join(storagePaths.templates, path.basename(template.filePath)),
          professorPath: uploadPath,
          outputPath,
          data: {
            disciplina: material.disciplina,
            temaAula: material.temaAula,
            nomeProfessor: material.nomeProfessor,
            linkedin: material.linkedin,
            agradecimento: material.agradecimento,
          },
          formatting: {
            ajusteTitulo: material.ajusteTitulo,
            ajusteTexto: material.ajusteTexto,
            footerImagens: material.footerImagens,
          },
        });

        await prisma.material.update({
          where: { id: material.id },
          data: { status: 'concluido', arquivoPadronizado: outputPath },
        });

        return { id: material.id, status: 'concluido' };
      } catch (err) {
        const erroMsg = err instanceof Error ? err.message : String(err);
        await prisma.material.update({
          where: { id: material.id },
          data: { status: 'erro', erroMsg },
        });
        set.status = 500;
        return { id: material.id, status: 'erro', erroMsg };
      }
    },
    {
      body: t.Object({
        file: t.File(),
        templateId: t.String(),
        disciplina: t.String(),
        temaAula: t.String(),
        nomeProfessor: t.String(),
        linkedin: t.String(),
        agradecimento: t.String(),
        ajusteTitulo: t.Any(),
        ajusteTexto: t.Any(),
        footerImagens: t.Any(),
      }),
    },
  )

  // GET /materials/:id/preview — lista URLs dos PNGs
  .get('/:id/preview', async ({ params }) => {
    const { getPreviewUrls, generatePreviews } = await import('../services/preview');
    const material = await prisma.material.findUnique({
      where: { id: params.id },
      select: { arquivoOriginal: true, arquivoPadronizado: true, previewDir: true },
    });
    if (!material?.arquivoPadronizado) return [];

    const previewDir = storagePaths.previewDir(params.id);
    if (!material.previewDir) {
      // Gerar previews pela primeira vez
      await generatePreviews(params.id, material.arquivoOriginal, material.arquivoPadronizado);
      await prisma.material.update({
        where: { id: params.id },
        data: { previewDir },
      });
    }

    return getPreviewUrls(params.id);
  })

  // GET /materials/:id — status do material
  .get('/:id', async ({ params, set }) => {
    const material = await prisma.material.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        status: true,
        erroMsg: true,
        arquivoPadronizado: true,
        previewDir: true,
        disciplina: true,
        temaAula: true,
        nomeProfessor: true,
      },
    });
    if (!material) {
      set.status = 404;
      return { error: 'Material não encontrado' };
    }
    return material;
  })

  // GET /materials/:id/download — serve o .pptx padronizado
  .get('/:id/download', async ({ params, set }) => {
    const material = await prisma.material.findUnique({
      where: { id: params.id },
      select: { arquivoPadronizado: true, disciplina: true, nomeProfessor: true },
    });
    if (!material?.arquivoPadronizado || !fs.existsSync(material.arquivoPadronizado)) {
      set.status = 404;
      return { error: 'Arquivo não encontrado' };
    }
    const fileName = `${material.disciplina}-${material.nomeProfessor}.pptx`.replace(/[^a-zA-Z0-9\-_.]/g, '_');
    const file = Bun.file(material.arquivoPadronizado);
    return new Response(file, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  });
