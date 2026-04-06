import path from 'path';
import fs from 'fs';

const STORAGE_DIR = path.resolve(
  process.env.STORAGE_DIR ?? path.join(import.meta.dir, '..', '..', '..', '..', 'storage'),
);

export const storagePaths = {
  templates: path.join(STORAGE_DIR, 'templates'),
  uploads: path.join(STORAGE_DIR, 'uploads'),
  output: path.join(STORAGE_DIR, 'output'),
  previews: path.join(STORAGE_DIR, 'previews'),

  templateFile: (filePath: string) => {
    const resolved = path.resolve(STORAGE_DIR, filePath);
    if (!resolved.startsWith(STORAGE_DIR + path.sep) && resolved !== STORAGE_DIR) {
      throw new Error(`Path traversal detected: "${filePath}" resolves outside storage directory`);
    }
    return resolved;
  },
  uploadFile: (id: string) => path.join(STORAGE_DIR, 'uploads', `${id}.pptx`),
  outputFile: (id: string) => path.join(STORAGE_DIR, 'output', `${id}.pptx`),
  previewDir: (id: string) => path.join(STORAGE_DIR, 'previews', id),
  previewOriginalDir: (id: string) => path.join(STORAGE_DIR, 'previews', id, 'original'),
  previewOutputDir: (id: string) => path.join(STORAGE_DIR, 'previews', id, 'output'),
};

export function ensureStorageDirs() {
  for (const dir of Object.values(storagePaths)) {
    if (typeof dir === 'string' && !dir.includes('.')) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}
