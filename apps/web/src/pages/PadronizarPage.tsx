import { useStandardizerStore } from '../stores/standardizerStore';
import { StepUploadForm } from '../components/StepUploadForm';
import { StepProcessing } from '../components/StepProcessing';
import { StepPreview } from '../components/StepPreview';
import { cn } from '../lib/utils';
import { Check } from 'lucide-react';

const STEPS = [
  { number: 1, label: 'Dados do Arquivo' },
  { number: 2, label: 'Processando' },
  { number: 3, label: 'Download' },
];

export function PadronizarPage() {
  const step = useStandardizerStore((s) => s.step);

  return (
    <div className="min-h-screen bg-background py-10 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10 animate-fade-in">
          <div className="inline-flex items-center justify-center mb-5">
            <span className="text-2xl font-bold tracking-tight text-foreground">MBX</span>
            <span className="ml-1.5 text-xs font-semibold tracking-widest text-muted-foreground uppercase mt-0.5">
              Padroniza
            </span>
          </div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">Padronização de Slides</h1>
          <p className="mt-2 text-muted-foreground text-base">
            Preencha os dados para processar o arquivo de apresentação
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center mb-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          {STEPS.map((s, i) => {
            const isCompleted = step > s.number;
            const isActive = step === s.number;

            return (
              <div key={s.number} className="flex items-center flex-1 last:flex-none">
                {/* Step Circle + Label */}
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300',
                      isCompleted ? 'bg-success text-success-foreground shadow-sm' : null,
                      isActive ? 'bg-primary text-primary-foreground shadow-md ring-4 ring-primary/10' : null,
                      !isCompleted && !isActive ? 'bg-muted text-muted-foreground border border-border' : null,
                    )}
                  >
                    {isCompleted ? <Check className="w-4 h-4" /> : s.number}
                  </div>
                  <span
                    className={cn(
                      'text-xs font-medium whitespace-nowrap',
                      isActive ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {s.label}
                  </span>
                </div>

                {/* Connector Line */}
                {i < STEPS.length - 1 ? (
                  <div className="flex-1 h-px mx-3 mb-5 relative">
                    <div className="absolute inset-0 bg-border rounded-full" />
                    <div
                      className={cn(
                        'absolute inset-0 rounded-full transition-all duration-500',
                        isCompleted ? 'bg-success' : 'bg-border',
                      )}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
          {step === 1 ? <StepUploadForm /> : null}
          {step === 2 ? <StepProcessing /> : null}
          {step === 3 ? <StepPreview /> : null}
        </div>
      </div>
    </div>
  );
}
