import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState, useRef, useCallback } from 'react';
import { useTemplates } from '../hooks/useTemplates';
import { extractMetadata, createMaterial } from '../services/api';
import { useStandardizerStore } from '../stores/standardizerStore';

const schema = z.object({
  file: z.custom<File>((v) => v instanceof File, {
    message: 'Selecione um arquivo .pptx',
  }),
  templateId: z.string().min(1, 'Selecione a turma'),
  cursoSelecionado: z.string().min(1, 'Selecione o curso'),
  disciplina: z.string().min(1, 'Campo obrigatório'),
  temaAula: z.string().min(1, 'Campo obrigatório'),
  nomeProfessor: z.string().min(1, 'Campo obrigatório'),
  linkedin: z.string().min(1, 'Campo obrigatório'),
  agradecimento: z.enum(['Obrigado!', 'Obrigada!']),
  ajusteTitulo: z.boolean(),
  ajusteTexto: z.boolean(),
  footerImagens: z.boolean(),
});

type FormData = z.infer<typeof schema>;

export function StepUploadForm() {
  const { data: templates, isLoading } = useTemplates();
  const { setStep, setMaterialId } = useStandardizerStore();
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [extractedFields, setExtractedFields] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      agradecimento: 'Obrigado!',
      ajusteTitulo: true,
      ajusteTexto: true,
      footerImagens: true,
    },
  });

  const cursoSelecionado = watch('cursoSelecionado');
  const turmasDisponiveis = templates?.find((t) => t.curso === cursoSelecionado)?.turmas ?? [];

  const handleFile = useCallback(
    async (file: File) => {
      setValue('file', file);
      setExtracting(true);
      try {
        const meta = await extractMetadata(file);
        const filled: string[] = [];
        if (meta.nomeProfessor) {
          setValue('nomeProfessor', meta.nomeProfessor);
          filled.push('nomeProfessor');
        }
        if (meta.disciplina) {
          setValue('disciplina', meta.disciplina);
          filled.push('disciplina');
        }
        if (meta.temaAula) {
          setValue('temaAula', meta.temaAula);
          filled.push('temaAula');
        }
        setExtractedFields(filled);
      } catch {
        // extração falhou — campos ficam vazios para o operador preencher
      } finally {
        setExtracting(false);
      }
    },
    [setValue],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file?.name.endsWith('.pptx')) handleFile(file);
    },
    [handleFile],
  );

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const result = await createMaterial({
        file: data.file,
        templateId: data.templateId,
        disciplina: data.disciplina,
        temaAula: data.temaAula,
        nomeProfessor: data.nomeProfessor,
        linkedin: data.linkedin,
        agradecimento: data.agradecimento,
        ajusteTitulo: data.ajusteTitulo,
        ajusteTexto: data.ajusteTexto,
        footerImagens: data.footerImagens,
      });
      setMaterialId(result.id);
      setStep(result.status === 'concluido' ? 3 : 2);
    } finally {
      setSubmitting(false);
    }
  };

  const fieldStyle = (name: string): React.CSSProperties => ({
    border: extractedFields.includes(name) ? '1px solid #22c55e' : '1px solid #d1d5db',
    padding: '8px 12px',
    borderRadius: 6,
    width: '100%',
    boxSizing: 'border-box',
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* Upload Area */}
      <div
        onDrop={onDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${dragOver ? '#3b82f6' : '#d1d5db'}`,
          borderRadius: 8,
          padding: 32,
          textAlign: 'center',
          cursor: 'pointer',
          background: dragOver ? '#eff6ff' : '#fafafa',
          marginBottom: 24,
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pptx"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        {extracting ? (
          <p>Extraindo metadados...</p>
        ) : watch('file') ? (
          <p>✓ {(watch('file') as File).name}</p>
        ) : (
          <p>Arraste o .pptx do professor aqui ou clique para selecionar</p>
        )}
      </div>
      {errors.file && <p style={{ color: 'red' }}>{errors.file.message}</p>}

      {/* Curso */}
      <div style={{ marginBottom: 16 }}>
        <label>Curso</label>
        <select
          {...register('cursoSelecionado')}
          onChange={(e) => {
            register('cursoSelecionado').onChange(e);
            setValue('templateId', '');
          }}
          style={{
            display: 'block',
            width: '100%',
            padding: '8px 12px',
            borderRadius: 6,
            border: '1px solid #d1d5db',
          }}
        >
          <option value="">Selecione o curso</option>
          {isLoading ? (
            <option>Carregando...</option>
          ) : (
            templates?.map((t) => (
              <option key={t.curso} value={t.curso}>
                {t.curso}
              </option>
            ))
          )}
        </select>
        {errors.cursoSelecionado && <p style={{ color: 'red' }}>{errors.cursoSelecionado.message}</p>}
      </div>

      {/* Turma */}
      <div style={{ marginBottom: 16 }}>
        <label>Turma</label>
        <select
          {...register('templateId')}
          disabled={!cursoSelecionado}
          style={{
            display: 'block',
            width: '100%',
            padding: '8px 12px',
            borderRadius: 6,
            border: '1px solid #d1d5db',
          }}
        >
          <option value="">Selecione a turma</option>
          {turmasDisponiveis.map((t) => (
            <option key={t.id} value={t.id}>
              {t.turma}
            </option>
          ))}
        </select>
        {errors.templateId && <p style={{ color: 'red' }}>{errors.templateId.message}</p>}
      </div>

      {/* Disciplina */}
      <div style={{ marginBottom: 16 }}>
        <label>
          Disciplina{' '}
          {extractedFields.includes('disciplina') && <span style={{ color: '#22c55e', fontSize: 12 }}>✓ sugerido</span>}
        </label>
        <input {...register('disciplina')} style={fieldStyle('disciplina')} placeholder="Ex: Gestão de Crédito" />
        {errors.disciplina && <p style={{ color: 'red' }}>{errors.disciplina.message}</p>}
      </div>

      {/* Tema da Aula */}
      <div style={{ marginBottom: 16 }}>
        <label>
          Tema da Aula{' '}
          {extractedFields.includes('temaAula') && <span style={{ color: '#22c55e', fontSize: 12 }}>✓ sugerido</span>}
        </label>
        <input {...register('temaAula')} style={fieldStyle('temaAula')} placeholder="Ex: Risco de Crédito Bancário" />
        {errors.temaAula && <p style={{ color: 'red' }}>{errors.temaAula.message}</p>}
      </div>

      {/* Nome do Professor */}
      <div style={{ marginBottom: 16 }}>
        <label>
          Nome do(a) Professor(a){' '}
          {extractedFields.includes('nomeProfessor') && (
            <span style={{ color: '#22c55e', fontSize: 12 }}>✓ sugerido</span>
          )}
        </label>
        <input
          {...register('nomeProfessor')}
          style={fieldStyle('nomeProfessor')}
          placeholder="Ex: Fabiano Guasti Lima"
        />
        {errors.nomeProfessor && <p style={{ color: 'red' }}>{errors.nomeProfessor.message}</p>}
      </div>

      {/* LinkedIn */}
      <div style={{ marginBottom: 16 }}>
        <label>LinkedIn</label>
        <input {...register('linkedin')} style={fieldStyle('linkedin')} placeholder="https://linkedin.com/in/..." />
        {errors.linkedin && <p style={{ color: 'red' }}>{errors.linkedin.message}</p>}
      </div>

      {/* Agradecimento */}
      <div style={{ marginBottom: 16 }}>
        <label>Agradecimento</label>
        <Controller
          name="agradecimento"
          control={control}
          render={({ field }) => (
            <select
              {...field}
              style={{
                display: 'block',
                width: '100%',
                padding: '8px 12px',
                borderRadius: 6,
                border: '1px solid #d1d5db',
              }}
            >
              <option value="Obrigado!">Obrigado!</option>
              <option value="Obrigada!">Obrigada!</option>
            </select>
          )}
        />
      </div>

      {/* Checkboxes de Formatação */}
      <div
        style={{
          background: '#f9fafb',
          border: '1px solid #e5e7eb',
          borderRadius: 8,
          padding: 16,
          marginBottom: 24,
        }}
      >
        <p style={{ margin: '0 0 12px', fontWeight: 600 }}>Configurações de Formatação</p>
        <label
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <input type="checkbox" {...register('ajusteTitulo')} />
          Ajuste automático de título (Arial, Negrito, 28pt)
        </label>
        <label
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <input type="checkbox" {...register('ajusteTexto')} />
          Ajuste automático de texto (Arial, 18pt)
        </label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" {...register('footerImagens')} />
          Sobreposição de rodapé em imagens
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting || extracting}
        style={{
          width: '100%',
          padding: '12px 0',
          borderRadius: 8,
          background: submitting ? '#9ca3af' : '#111',
          color: '#fff',
          border: 'none',
          cursor: submitting ? 'not-allowed' : 'pointer',
          fontSize: 16,
        }}
      >
        {submitting ? 'Processando...' : 'Processar Arquivo'}
      </button>
    </form>
  );
}
