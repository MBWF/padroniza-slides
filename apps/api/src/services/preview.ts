import { storagePaths } from '../lib/storage';
import fs from 'fs';
import path from 'path';

async function runCommand(args: string[], cwd?: string): Promise<void> {
  const proc = Bun.spawn(args, {
    stdout: 'pipe',
    stderr: 'pipe',
    cwd,
  });
  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    const stderr = await new Response(proc.stderr).text();
    throw new Error(`Comando ${args[0]} falhou (código ${exitCode}): ${stderr.slice(0, 200)}`);
  }
}

async function pptxToPngs(pptxPath: string, outDir: string): Promise<void> {
  fs.mkdirSync(outDir, { recursive: true });

  // Passo 1: PPTX → PDF via LibreOffice
  const pdfDir = outDir;
  await runCommand(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', pdfDir, pptxPath]);

  // Passo 2: PDF → PNGs via pdftoppm
  const baseName = path.basename(pptxPath, '.pptx');
  const pdfPath = path.join(pdfDir, `${baseName}.pdf`);

  if (!fs.existsSync(pdfPath)) {
    throw new Error(`LibreOffice não gerou PDF para ${pptxPath}`);
  }

  await runCommand([
    'pdftoppm',
    '-png',
    '-r',
    '120', // 120 DPI — bom equilíbrio tamanho/qualidade
    '-jpegopt',
    'quality=85',
    pdfPath,
    path.join(outDir, 'slide'), // prefixo: slide-1.png, slide-2.png...
  ]);

  // Remove o PDF temporário
  fs.unlinkSync(pdfPath);
}

function getSortedPngs(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.png'))
    .sort((a, b) => {
      // Extrai o ÚLTIMO número do nome (ex: "slide-1.png" → 1, "slide-10.png" → 10)
      const allA = a.match(/\d+/g);
      const allB = b.match(/\d+/g);
      const na = parseInt(allA?.[allA.length - 1] ?? '0');
      const nb = parseInt(allB?.[allB.length - 1] ?? '0');
      return na - nb;
    });
}

export async function generatePreviews(materialId: string, originalPath: string, outputPath: string): Promise<void> {
  const originalDir = storagePaths.previewOriginalDir(materialId);
  const outputDir = storagePaths.previewOutputDir(materialId);

  // Gera os dois em paralelo
  await Promise.all([pptxToPngs(originalPath, originalDir), pptxToPngs(outputPath, outputDir)]);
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
