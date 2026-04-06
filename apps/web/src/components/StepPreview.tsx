import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useStandardizerStore } from '../stores/standardizerStore';
import { getMaterialDownloadUrl, getMaterialPreview } from '../services/api';

export function StepPreview() {
  const { materialId, reset } = useStandardizerStore();
  const [downloading, setDownloading] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);

  const { data: previews, isLoading: loadingPreviews } = useQuery({
    queryKey: ['material', materialId, 'preview'],
    queryFn: () => getMaterialPreview(materialId!),
    enabled: !!materialId,
    retry: 5,
    retryDelay: 3000,
    refetchInterval: (query) => {
      // Para de tentar quando tiver pelo menos 1 slide
      if ((query.state.data?.length ?? 0) > 0) return false;
      return 4000; // Tenta a cada 4s enquanto não tiver previews
    },
  });

  const downloadUrl = materialId ? getMaterialDownloadUrl(materialId) : null;
  const slide = previews?.[currentSlide];
  const total = previews?.length ?? 0;

  const handleDownload = async () => {
    if (!downloadUrl) return;
    setDownloading(true);
    try {
      const res = await fetch(downloadUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'padronizado.pptx';
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div>
      {loadingPreviews ? (
        <p style={{ textAlign: 'center', color: '#6b7280' }}>Gerando preview...</p>
      ) : slide ? (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <div>
              <p style={{ textAlign: 'center', fontWeight: 600, marginBottom: 8 }}>Original</p>
              <img
                src={slide.original}
                alt={`Slide ${currentSlide + 1} original`}
                style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 4 }}
              />
            </div>
            <div>
              <p style={{ textAlign: 'center', fontWeight: 600, marginBottom: 8 }}>Padronizado</p>
              <img
                src={slide.padronizado}
                alt={`Slide ${currentSlide + 1} padronizado`}
                style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 4 }}
              />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 24 }}>
            <button
              onClick={() => setCurrentSlide((s) => Math.max(0, s - 1))}
              disabled={currentSlide === 0}
              style={{ padding: '6px 16px', borderRadius: 6, border: '1px solid #d1d5db', cursor: 'pointer' }}
            >
              ‹
            </button>
            <span>
              {currentSlide + 1} / {total}
            </span>
            <button
              onClick={() => setCurrentSlide((s) => Math.min(total - 1, s + 1))}
              disabled={currentSlide === total - 1}
              style={{ padding: '6px 16px', borderRadius: 6, border: '1px solid #d1d5db', cursor: 'pointer' }}
            >
              ›
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{
            background: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: 8,
            padding: 24,
            marginBottom: 32,
            textAlign: 'center',
          }}
        >
          <p style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#166534' }}>
            ✓ Apresentação padronizada com sucesso!
          </p>
          <p style={{ margin: '8px 0 0', color: '#4b7c5a' }}>
            O preview estará disponível em breve (aguardando geração das imagens).
          </p>
        </div>
      )}

      <div style={{ display: 'flex', gap: 16 }}>
        <button
          onClick={handleDownload}
          disabled={downloading || !downloadUrl}
          style={{
            flex: 1,
            padding: '14px 0',
            borderRadius: 8,
            background: '#111',
            color: '#fff',
            border: 'none',
            cursor: downloading ? 'not-allowed' : 'pointer',
            fontSize: 16,
            fontWeight: 600,
          }}
        >
          {downloading ? 'Preparando...' : 'Baixar .pptx Padronizado'}
        </button>
        <button
          onClick={reset}
          style={{
            padding: '14px 24px',
            borderRadius: 8,
            background: '#fff',
            color: '#111',
            border: '1px solid #d1d5db',
            cursor: 'pointer',
            fontSize: 16,
          }}
        >
          Nova Padronização
        </button>
      </div>
    </div>
  );
}
