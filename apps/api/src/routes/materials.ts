import { Elysia, t } from 'elysia';
import { extractMetadata } from '../services/extractor';
import { processPresentation } from '../services/processor';
import { prisma } from '../db/client';
import { storagePaths } from '../lib/storage';
import fs from 'fs';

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
      const template = await prisma.template.findFirst({
        where: { curso: body.curso, ativo: true },
      });
      if (!template) {
        set.status = 404;
        return { error: 'Template não encontrado para este curso' };
      }

      // Criar registro do Material
      const material = await prisma.material.create({
        data: {
          templateId: template.id,
          disciplina: body.disciplina,
          temaAula: body.temaAula,
          nomeProfessor: body.nomeProfessor,
          linkedin: body.linkedin,
          agradecimento: body.agradecimento,
          ajusteTitulo: body.ajusteTitulo,
          ajusteContraste: body.ajusteContraste,
          footerImagens: body.footerImagens,
          arquivoOriginal: storagePaths.uploadFile('tmp'),
          status: 'processando',
        },
      });

      // Salvar arquivo original — clean up DB record if this fails
      const uploadPath = storagePaths.uploadFile(material.id);
      try {
        fs.writeFileSync(uploadPath, buffer);
      } catch (writeErr) {
        console.error('[materials.post] Failed to write upload file, cleaning up DB record:', writeErr);
        await prisma.material.delete({ where: { id: material.id } }).catch(() => {});
        set.status = 500;
        return { error: 'Falha ao salvar arquivo enviado' };
      }

      // Atualizar path do arquivo original — clean up file + DB record if this fails
      try {
        await prisma.material.update({
          where: { id: material.id },
          data: { arquivoOriginal: uploadPath },
        });
      } catch (updateErr) {
        console.error('[materials.post] Failed to update arquivoOriginal, cleaning up:', updateErr);
        fs.rmSync(uploadPath, { force: true });
        await prisma.material.delete({ where: { id: material.id } }).catch(() => {});
        set.status = 500;
        return { error: 'Falha ao registrar arquivo enviado' };
      }

      // Verificar que o arquivo do template existe em disco
      const templateFilePath = storagePaths.templateFile(template.filePath);
      if (!fs.existsSync(templateFilePath)) {
        console.error(`[materials.post] Template file not found on disk: ${templateFilePath}`);
        fs.rmSync(uploadPath, { force: true });
        await prisma.material.delete({ where: { id: material.id } }).catch(() => {});
        set.status = 422;
        return {
          error: 'Arquivo do template não encontrado no servidor. Faça o upload do template novamente.',
        };
      }

      try {
        const outputPath = storagePaths.outputFile(material.id);

        await processPresentation({
          templatePath: templateFilePath,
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
            ajusteContraste: material.ajusteContraste,
            footerImagens: material.footerImagens,
            slidesExcluidos: [],
          },
        });

        await prisma.material.update({
          where: { id: material.id },
          data: { status: 'concluido', arquivoPadronizado: outputPath },
        });

        return { id: material.id, status: 'concluido' };
      } catch (err) {
        console.error('[materials.post] processPresentation failed:', err);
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
        curso: t.String(),
        disciplina: t.String(),
        temaAula: t.String(),
        nomeProfessor: t.String(),
        linkedin: t.String(),
        agradecimento: t.String(),
        ajusteTitulo: t.BooleanString(),
        ajusteContraste: t.BooleanString(),
        footerImagens: t.BooleanString(),
      }),
    },
  )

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
      select: {
        arquivoPadronizado: true,
        disciplina: true,
        nomeProfessor: true,
      },
    });
    if (!material?.arquivoPadronizado || !fs.existsSync(material.arquivoPadronizado)) {
      console.error(`[materials.download] arquivo não encontrado para material ${params.id}`);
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
  })

  // PATCH /materials/:id/reprocess — reprocessa com slidesExcluidos atualizados
  .patch(
    '/:id/reprocess',
    async ({ params, body, set }) => {
      const material = await prisma.material.findUnique({
        where: { id: params.id },
        include: { template: true },
      });

      if (!material) {
        set.status = 404;
        return { error: 'Material não encontrado' };
      }

      if (!material.template) {
        set.status = 422;
        return { error: 'Template do material não encontrado.' };
      }

      const uploadPath = storagePaths.uploadFile(material.id);
      if (!fs.existsSync(uploadPath)) {
        console.error(`[materials.patch.reprocess] arquivo original não encontrado: ${uploadPath}`);
        set.status = 422;
        return { error: 'Arquivo original não encontrado. Não é possível reprocessar.' };
      }

      const templateFilePath = storagePaths.templateFile(material.template.filePath);
      if (!fs.existsSync(templateFilePath)) {
        console.error(`[materials.patch.reprocess] arquivo de template não encontrado: ${templateFilePath}`);
        set.status = 422;
        return { error: 'Arquivo do template não encontrado no servidor.' };
      }

      // Atomic claim: only proceed if status is not already 'processando'
      const claimed = await prisma.material.updateMany({
        where: { id: material.id, status: { not: 'processando' } },
        data: { status: 'processando', erroMsg: null },
      });
      if (claimed.count === 0) {
        set.status = 409;
        return { error: 'Material já está sendo processado' };
      }

      try {
        const outputPath = storagePaths.outputFile(material.id);

        await processPresentation({
          templatePath: templateFilePath,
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
            ajusteContraste: material.ajusteContraste,
            footerImagens: material.footerImagens,
            slidesExcluidos: body.slidesExcluidos,
          },
        });

        await prisma.material.update({
          where: { id: material.id },
          data: {
            status: 'concluido',
            arquivoPadronizado: outputPath,
            slidesExcluidos: JSON.stringify(body.slidesExcluidos),
            previewDir: null,
          },
        });

        return { id: material.id, status: 'concluido' };
      } catch (err) {
        console.error('[materials.patch.reprocess] processPresentation failed:', err);
        const erroMsg = err instanceof Error ? err.message : String(err);
        await prisma.material.update({
          where: { id: material.id },
          data: { status: 'erro', erroMsg },
        });
        set.status = 500;
        return { id: material.id, status: 'erro' };
      }
    },
    {
      body: t.Object({
        slidesExcluidos: t.Array(t.Integer({ minimum: 0 })),
      }),
    },
  );
