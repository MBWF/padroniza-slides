import { Elysia, t } from 'elysia';
import { extractMetadata } from '../services/extractor';

export const materialRoutes = new Elysia({ prefix: '/materials' }).post(
  '/extract',
  async ({ body }) => {
    const file = body.file as File;
    const buffer = Buffer.from(await file.arrayBuffer());
    const meta = await extractMetadata(buffer);
    return meta;
  },
  {
    body: t.Object({
      file: t.File({ type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }),
    }),
  },
);
