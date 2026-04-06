import { useStandardizerStore } from '../stores/standardizerStore';
import { StepUploadForm } from '../components/StepUploadForm';
import { StepProcessing } from '../components/StepProcessing';
import { StepPreview } from '../components/StepPreview';

export function PadronizarPage() {
  const step = useStandardizerStore((s) => s.step);

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: 24 }}>
      <h1>MBX Padroniza</h1>
      <p style={{ color: '#666' }}>Etapa {step} de 3</p>
      {step === 1 && <StepUploadForm />}
      {step === 2 && <StepProcessing />}
      {step === 3 && <StepPreview />}
    </div>
  );
}
