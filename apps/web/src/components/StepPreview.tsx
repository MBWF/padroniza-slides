import { useState, useEffect } from 'react';
import { parsePPTX, PPTXViewer } from '@kandiforge/pptx-renderer';
import type { PPTXData } from '@kandiforge/pptx-renderer';
import { useStandardizerStore } from '../stores/standardizerStore';
import { getMaterialDownloadUrl } from '../services/api';

export function StepPreview() {
  const { materialId, reset } = useStandardizerStore();
  const [pptxData, setPptxData] = useState<PPTXData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const downloadUrl = materialId ? getMaterialDownloadUrl(materialId) : null;

  useEffect(() => {
    if (!downloadUrl) return;
    setLoading(true);
    setError(null);
    fetch(downloadUrl)
      .then((res) => {
        if (!res.ok) throw new Error('Erro ao buscar arquivo');
        return res.arrayBuffer();
      })
      .then((buf) => parsePPTX(buf))
      .then(setPptxData)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [downloadUrl]);

  const handleDownload = async () => {
    if (!downloadUrl) return;
    setDownloading(true);
    try {
      const res = await fetch(downloadUrl);
      const blob = (await res.blob()) as Blob;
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
      {loading ? (
        <p className="text-center text-gray-500 py-8">Carregando preview...</p>
      ) : error ? (
        <p className="text-center text-red-600 py-8">Erro ao carregar preview: {error}</p>
      ) : pptxData ? (
        <div className="mb-6 border border-gray-200 rounded-lg overflow-hidden">
          <PPTXViewer pptxData={pptxData} showFilmstrip />
        </div>
      ) : null}

      <div className="flex gap-4">
        <button
          onClick={handleDownload}
          disabled={downloading ? true : !downloadUrl}
          className="flex-1 py-3.5 rounded-lg bg-gray-900 text-white text-base font-semibold disabled:cursor-not-allowed disabled:bg-gray-400"
        >
          {downloading ? 'Preparando...' : 'Baixar .pptx Padronizado'}
        </button>
        <button
          onClick={reset}
          className="px-6 py-3.5 rounded-lg bg-white text-gray-900 border border-gray-300 text-base cursor-pointer"
        >
          Nova Padronização
        </button>
      </div>
    </div>
  );
}
