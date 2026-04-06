import { useEffect } from 'react';
import { useMaterialStatus } from '../hooks/useMaterial';
import { useStandardizerStore } from '../stores/standardizerStore';

const STATUS_MESSAGES: Record<string, string> = {
  pendente: 'Aguardando processamento...',
  processando: 'Aplicando template institucional...',
  concluido: 'Padronização concluída!',
  erro: 'Erro no processamento.',
};

export function StepProcessing() {
  const { materialId, setStep, reset } = useStandardizerStore();
  const { data, isError } = useMaterialStatus(materialId, true);

  useEffect(() => {
    if (data?.status === 'concluido') {
      setTimeout(() => setStep(3), 800);
    }
  }, [data?.status, setStep]);

  const status = data?.status ?? 'processando';
  const message = STATUS_MESSAGES[status] ?? 'Processando...';

  return (
    <div style={{ textAlign: 'center', padding: '48px 0' }}>
      {status !== 'erro' && (
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            border: '4px solid #e5e7eb',
            borderTopColor: '#111',
            animation: 'spin 0.8s linear infinite',
            margin: '0 auto 24px',
          }}
        />
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <p style={{ fontSize: 18, fontWeight: 500 }}>{message}</p>
      {data?.erroMsg && <p style={{ color: '#dc2626', marginTop: 8, fontSize: 14 }}>{data.erroMsg}</p>}
      {(status === 'erro' || isError) && (
        <button
          onClick={reset}
          style={{
            marginTop: 24,
            padding: '10px 24px',
            borderRadius: 8,
            background: '#111',
            color: '#fff',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Voltar e tentar novamente
        </button>
      )}
    </div>
  );
}
