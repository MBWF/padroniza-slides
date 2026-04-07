import { useState, useEffect } from 'react';
import { Download, RotateCcw, AlertCircle, Loader2, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { parsePPTX, SlideView } from '@kandiforge/pptx-renderer';
import type { PPTXData } from '@kandiforge/pptx-renderer';
import { useStandardizerStore } from '../stores/standardizerStore';
import { getMaterialDownloadUrl, reprocessMaterial } from '../services/api';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Checkbox } from './ui/checkbox';
import { Label } from './ui/label';

const SLIDE_DISPLAY_WIDTH = 636;
const TEMPLATE_SLIDE_COUNT = 2;

export function StepPreview() {
  const { materialId, reset } = useStandardizerStore();
  const [pptxData, setPptxData] = useState<PPTXData | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [excludedSlides, setExcludedSlides] = useState<Set<number>>(new Set());
  const [reprocessing, setReprocessing] = useState(false);
  const [reprocessError, setReprocessError] = useState<string | null>(null);

  const downloadUrl = materialId ? getMaterialDownloadUrl(materialId) : null;

  useEffect(() => {
    if (!downloadUrl) return;
    setLoading(true);
    setError(null);
    fetch(downloadUrl, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('Erro ao buscar arquivo');
        return res.arrayBuffer();
      })
      .then((buf) => parsePPTX(buf))
      .then((data) => {
        setPptxData(data);
        setCurrentSlide(0);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [downloadUrl]);

  const handleDownload = async () => {
    if (!downloadUrl) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch(downloadUrl, { cache: 'no-store' });
      if (!res.ok) {
        let message = 'Não foi possível baixar o arquivo.';
        const responseContentType = res.headers.get('content-type') ?? '';
        if (responseContentType.includes('application/json')) {
          const data = (await res.json()) as { error?: string };
          message = data.error ?? message;
        } else {
          await res.text();
          message = `Não foi possível baixar o arquivo (${res.status}).`;
        }
        throw new Error(message);
      }

      const responseContentType = res.headers.get('content-type') ?? '';
      const isPptx = responseContentType.includes(
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      );
      if (!isPptx) {
        throw new Error('Resposta inválida do servidor para download do .pptx.');
      }

      const blob = (await res.blob()) as Blob;
      const url = URL.createObjectURL(blob);
      const a = (
        globalThis as {
          document?: {
            createElement: (tagName: string) => {
              href: string;
              download: string;
              click: () => void;
            };
          };
        }
      ).document?.createElement('a');
      if (!a) {
        throw new Error('Download indisponível neste ambiente.');
      }
      a.href = url;
      a.download = res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'padronizado.pptx';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (downloadErr) {
      const message = downloadErr instanceof Error ? downloadErr.message : 'Não foi possível baixar o arquivo.';
      setDownloadError(message);
    } finally {
      setDownloading(false);
    }
  };

  const handleToggleSlide = (professorIndex: number) => {
    setExcludedSlides((prev) => {
      const next = new Set(prev);
      if (next.has(professorIndex)) {
        next.delete(professorIndex);
      } else {
        next.add(professorIndex);
      }
      return next;
    });
  };

  const handleReprocess = async () => {
    if (!materialId || !downloadUrl) return;
    setReprocessing(true);
    setReprocessError(null);
    try {
      await reprocessMaterial(materialId, Array.from(excludedSlides));
      setLoading(true);
      setError(null);
      fetch(downloadUrl, { cache: 'no-store' })
        .then((res) => {
          if (!res.ok) throw new Error('Erro ao buscar arquivo');
          return res.arrayBuffer();
        })
        .then((buf) => parsePPTX(buf))
        .then((data) => {
          setPptxData(data);
          setCurrentSlide(0);
          // Clear exclusions only after preview successfully loads
          setExcludedSlides(new Set());
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setLoading(false));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao reprocessar.';
      setReprocessError(message);
    } finally {
      setReprocessing(false);
    }
  };

  const totalSlides = pptxData?.slides.length ?? 0;
  const slideDisplayHeight = pptxData
    ? Math.round(SLIDE_DISPLAY_WIDTH * (pptxData.size.height / pptxData.size.width))
    : Math.round(SLIDE_DISPLAY_WIDTH * (9 / 16));

  const isProfessorSlide =
    !loading &&
    pptxData !== null &&
    currentSlide >= TEMPLATE_SLIDE_COUNT &&
    currentSlide < totalSlides - TEMPLATE_SLIDE_COUNT;

  const professorSlideIndex = currentSlide - TEMPLATE_SLIDE_COUNT;
  const isExcluded = excludedSlides.has(professorSlideIndex);
  const excludedCount = excludedSlides.size;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        {loading ? (
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
            <p className="text-sm text-muted-foreground font-medium">Carregando preview...</p>
          </CardContent>
        ) : error ? (
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="w-12 h-12 rounded-xl bg-destructive/10 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-destructive" />
            </div>
            <p className="text-sm text-destructive font-medium">Erro ao carregar preview: {error}</p>
          </CardContent>
        ) : pptxData ? (
          <>
            <div className="overflow-hidden">
              {pptxData.slides[currentSlide] ? (
                <SlideView
                  slide={pptxData.slides[currentSlide]}
                  slideWidth={pptxData.size.width}
                  slideHeight={pptxData.size.height}
                  width={SLIDE_DISPLAY_WIDTH}
                  height={slideDisplayHeight}
                  renderMode="complete"
                />
              ) : null}
            </div>

            {isProfessorSlide ? (
              <div className="flex items-center gap-2 border-t px-4 py-2">
                <Checkbox
                  id={`footer-toggle-${professorSlideIndex}`}
                  checked={!isExcluded}
                  onCheckedChange={() => handleToggleSlide(professorSlideIndex)}
                />
                <Label htmlFor={`footer-toggle-${professorSlideIndex}`} className="text-sm cursor-pointer">
                  Incluir rodapé neste slide
                </Label>
              </div>
            ) : null}

            <div className="flex items-center justify-center gap-4 border-t px-4 py-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCurrentSlide((s) => s - 1)}
                disabled={currentSlide === 0}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Slide {currentSlide + 1} de {totalSlides}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCurrentSlide((s) => s + 1)}
                disabled={currentSlide === totalSlides - 1}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </>
        ) : null}
      </Card>

      <div className="flex gap-3">
        {excludedCount > 0 ? (
          <Button onClick={handleReprocess} disabled={reprocessing} size="lg" variant="outline" className="gap-2">
            <RefreshCw className="w-4 h-4" />
            {reprocessing ? 'Reprocessando...' : `Reprocessar (${excludedCount})`}
          </Button>
        ) : null}
        <Button
          onClick={handleDownload}
          disabled={downloading || reprocessing || !downloadUrl}
          size="lg"
          className="flex-1 gap-2"
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Preparando...' : 'Baixar .pptx Padronizado'}
        </Button>
        <Button onClick={reset} variant="outline" size="lg" className="gap-2">
          <RotateCcw className="w-4 h-4" />
          Nova Padronização
        </Button>
      </div>

      {downloadError ? (
        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
          <p className="text-sm text-destructive">{downloadError}</p>
        </div>
      ) : null}

      {reprocessError ? (
        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
          <p className="text-sm text-destructive">{reprocessError}</p>
        </div>
      ) : null}
    </div>
  );
}
