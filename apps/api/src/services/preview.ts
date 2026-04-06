import { storagePaths } from '../lib/storage';
import fs from 'fs';

async function runLibreOffice(inputPath: string, outDir: string): Promise<void> {
  fs.mkdirSync(outDir, { recursive: true });
  const proc = Bun.spawn(['soffice', '--headless', '--convert-to', 'png', '--outdir', outDir, inputPath], {
    stdout: 'ignore',
    stderr: 'ignore',
  });
  const exitCode = await proc.exited;
  if (exitCode !== 0) throw new Error(`LibreOffice falhou com código ${exitCode}`);
}

function getSortedPngs(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.png'))
    .sort((a, b) => {
      const na = parseInt(a.match(/(\d+)/)?.[1] ?? '0');
      const nb = parseInt(b.match(/(\d+)/)?.[1] ?? '0');
      return na - nb;
    });
}

export async function generatePreviews(materialId: string, originalPath: string, outputPath: string): Promise<void> {
  const originalDir = storagePaths.previewOriginalDir(materialId);
  const outputDir = storagePaths.previewOutputDir(materialId);

  await Promise.all([runLibreOffice(originalPath, originalDir), runLibreOffice(outputPath, outputDir)]);
}

export function getPreviewUrls(materialId: string): { slide: number; original: string; padronizado: string }[] {
  const originalDir = storagePaths.previewOriginalDir(materialId);
  const outputDir = storagePaths.previewOutputDir(materialId);

  const originals = getSortedPngs(originalDir);
  const outputs = getSortedPngs(outputDir);

  const count = Math.min(originals.length, outputs.length);
  return Array.from({ length: count }, (_, i) => ({
    slide: i + 1,
    original: `/previews/${materialId}/original/${originals[i]}`,
    padronizado: `/previews/${materialId}/output/${outputs[i]}`,
  }));
}
