import { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import { useMaterialStatus } from '../hooks/useMaterial';
import { useStandardizerStore } from '../stores/standardizerStore';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';

const STATUS_MESSAGES: Record<string, string> = {
  pendente: 'Aguardando processamento...',
  processando: 'Aplicando template institucional...',
  concluido: 'Padronização concluída!',
  erro: 'Erro no processamento.',
};

const STATUS_DESCRIPTIONS: Record<string, string> = {
  pendente: 'Seu arquivo está na fila de processamento',
  processando: 'Estamos padronizando o conteúdo do arquivo',
  concluido: 'O arquivo está pronto para download',
  erro: 'Ocorreu um problema ao processar o arquivo',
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
  const description = STATUS_DESCRIPTIONS[status] ?? '';
  const isErrorState = status === 'erro' || isError;

  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-6">
        {isErrorState ? (
          <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-destructive" />
          </div>
        ) : (
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 rounded-full border-4 border-border" />
            <div
              className="absolute inset-0 rounded-full border-4 border-transparent border-t-primary"
              style={{ animation: 'spin 0.9s linear infinite' }}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <p className="text-lg font-semibold text-foreground">{message}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
          {data?.erroMsg ? <p className="text-sm text-destructive font-medium mt-2">{data.erroMsg}</p> : null}
        </div>

        {isErrorState ? (
          <Button onClick={reset} variant="outline">
            Voltar e tentar novamente
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
