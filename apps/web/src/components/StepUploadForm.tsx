/** biome-ignore-all lint/a11y/noStaticElementInteractions: dropzone container usa interação por clique para abrir input oculto */
/** biome-ignore-all lint/a11y/useKeyWithClickEvents: comportamento de teclado será tratado em componente dedicado depois */
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState, useRef } from 'react';
import { Upload, Sparkles, FileText, Check, ChevronsUpDown } from 'lucide-react';
import { useTemplates } from '../hooks/useTemplates';
import { extractMetadata, createMaterial } from '../services/api';
import { useStandardizerStore } from '../stores/standardizerStore';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Checkbox } from './ui/checkbox';
import { Card, CardContent, CardHeader } from './ui/card';

const schema = z.object({
  file: z.custom<File>((v) => v instanceof File, {
    message: 'Selecione um arquivo .pptx',
  }),
  cursoSelecionado: z.string().min(1, 'Selecione o curso'),
  disciplina: z.string().min(1, 'Campo obrigatório'),
  temaAula: z.string().min(1, 'Campo obrigatório'),
  nomeProfessor: z.string().min(1, 'Campo obrigatório'),
  linkedin: z.string().min(1, 'Campo obrigatório'),
  agradecimento: z.enum(['Obrigado!', 'Obrigada!']),
  ajusteTitulo: z.boolean(),
  ajusteContraste: z.boolean(),
  footerImagens: z.boolean(),
});

type FormData = z.infer<typeof schema>;

const ErrorMessage = ({ message }: { message?: string }) =>
  message ? <p className="mt-1 text-xs text-destructive font-medium">{message}</p> : null;

const AutoFilledBadge = () => (
  <span className="inline-flex items-center gap-1 text-xs font-semibold text-success bg-success/10 px-2 py-0.5 rounded-full ml-2">
    <Sparkles className="w-3 h-3" />
    sugerido
  </span>
);

export function StepUploadForm() {
  const { data: templates, isLoading } = useTemplates();
  const { setStep, setMaterialId } = useStandardizerStore();
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [cursoOpen, setCursoOpen] = useState(false);
  const [extractedFields, setExtractedFields] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      ajusteTitulo: false,
      ajusteContraste: false,
      footerImagens: false,
    },
  });

  const watchedFile = watch('file') as File | undefined;

  const handleFile = async (file: File) => {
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
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const transfer = e.dataTransfer as unknown as { files?: ArrayLike<File> };
    const file = transfer.files?.[0];
    if (file?.name.endsWith('.pptx')) handleFile(file);
  };

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const result = await createMaterial({
        file: data.file,
        curso: data.cursoSelecionado,
        disciplina: data.disciplina,
        temaAula: data.temaAula,
        nomeProfessor: data.nomeProfessor,
        linkedin: data.linkedin,
        agradecimento: data.agradecimento,
        ajusteTitulo: data.ajusteTitulo,
        ajusteContraste: data.ajusteContraste,
        footerImagens: data.footerImagens,
      });
      setMaterialId(result.id);
      setStep(result.status === 'concluido' ? 3 : 2);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {/* Upload Area */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center cursor-pointer transition-all duration-200',
          dragOver
            ? 'border-accent bg-accent/5 scale-[1.01]'
            : watchedFile
              ? 'border-success bg-success/5'
              : 'border-border bg-card hover:border-muted-foreground/40 hover:bg-muted/30',
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pptx"
          className="hidden"
          onChange={(e) => {
            const input = e.target as unknown as { files?: ArrayLike<File> };
            const f = input.files?.[0];
            if (f) handleFile(f);
          }}
        />
        <div
          className={cn(
            'w-12 h-12 rounded-xl flex items-center justify-center transition-colors',
            watchedFile ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground',
          )}
        >
          {watchedFile ? <FileText className="w-6 h-6" /> : <Upload className="w-6 h-6" />}
        </div>
        {extracting ? (
          <>
            <p className="text-sm font-medium text-foreground">Extraindo metadados...</p>
            <p className="text-xs text-muted-foreground">Aguarde um momento</p>
          </>
        ) : watchedFile ? (
          <>
            <p className="text-sm font-semibold text-success">{watchedFile.name}</p>
            <p className="text-xs text-muted-foreground">Clique para trocar o arquivo</p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-foreground">Arraste o .pptx aqui ou clique para selecionar</p>
            <p className="text-xs text-muted-foreground">Somente arquivos PowerPoint (.pptx)</p>
          </>
        )}
      </div>
      {errors.file ? <ErrorMessage message={errors.file.message} /> : null}

      {/* Curso */}
      <div className="space-y-2">
        <Label>Curso</Label>
        <Controller
          name="cursoSelecionado"
          control={control}
          render={({ field }) => (
            <Popover open={cursoOpen} onOpenChange={setCursoOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  role="combobox"
                  aria-expanded={cursoOpen}
                  className={cn(
                    'flex h-11 w-full items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-sm',
                    'hover:border-muted-foreground/40 transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1',
                    field.value ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {field.value ? field.value : 'Selecione o curso'}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="w-[var(--radix-popover-trigger-width)] p-0"
                side="bottom"
                avoidCollisions={false}
              >
                <Command>
                  <CommandInput placeholder="Buscar curso..." />
                  <CommandList>
                    <CommandEmpty>Nenhum curso encontrado.</CommandEmpty>
                    <CommandGroup>
                      {isLoading ? (
                        <CommandItem disabled>Carregando...</CommandItem>
                      ) : (
                        templates?.map((t) => (
                          <CommandItem
                            key={t.curso}
                            value={t.curso}
                            onSelect={(value) => {
                              field.onChange(value);
                              setCursoOpen(false);
                            }}
                          >
                            <Check
                              className={cn('mr-2 h-4 w-4', field.value === t.curso ? 'opacity-100' : 'opacity-0')}
                            />
                            {t.curso}
                          </CommandItem>
                        ))
                      )}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          )}
        />
        {errors.cursoSelecionado ? <ErrorMessage message={errors.cursoSelecionado.message} /> : null}
      </div>

      {/* Disciplina + Tema */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="disciplina">
            Disciplina
            {extractedFields.includes('disciplina') ? <AutoFilledBadge /> : null}
          </Label>
          <Input
            id="disciplina"
            {...register('disciplina')}
            isAutoFilled={extractedFields.includes('disciplina')}
            placeholder="Ex: Gestão de Crédito"
          />
          {errors.disciplina ? <ErrorMessage message={errors.disciplina.message} /> : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="temaAula">
            Tema da Aula
            {extractedFields.includes('temaAula') ? <AutoFilledBadge /> : null}
          </Label>
          <Input
            id="temaAula"
            {...register('temaAula')}
            isAutoFilled={extractedFields.includes('temaAula')}
            placeholder="Ex: Risco de Crédito"
          />
          {errors.temaAula ? <ErrorMessage message={errors.temaAula.message} /> : null}
        </div>
      </div>

      {/* Professor + LinkedIn */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="nomeProfessor">
            Nome do(a) Professor(a)
            {extractedFields.includes('nomeProfessor') ? <AutoFilledBadge /> : null}
          </Label>
          <Input
            id="nomeProfessor"
            {...register('nomeProfessor')}
            isAutoFilled={extractedFields.includes('nomeProfessor')}
            placeholder="Ex: Fabiano Guasti Lima"
          />
          {errors.nomeProfessor ? <ErrorMessage message={errors.nomeProfessor.message} /> : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="linkedin">LinkedIn</Label>
          <Input id="linkedin" {...register('linkedin')} placeholder="https://linkedin.com/in/..." />
          {errors.linkedin ? <ErrorMessage message={errors.linkedin.message} /> : null}
        </div>
      </div>

      {/* Agradecimento */}
      <div className="space-y-2">
        <Label>Agradecimento</Label>
        <Controller
          name="agradecimento"
          control={control}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Obrigado!">Obrigado!</SelectItem>
                <SelectItem value="Obrigada!">Obrigada!</SelectItem>
              </SelectContent>
            </Select>
          )}
        />
      </div>

      {/* Configurações de Formatação (oculto) */}
      <div className="hidden">
        <Card>
          <CardHeader className="pb-3">
            <p className="text-sm font-semibold text-foreground">Configurações de Formatação</p>
            <p className="text-xs text-muted-foreground">Ajustes automáticos aplicados ao processar o arquivo</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Controller
              name="ajusteTitulo"
              control={control}
              render={({ field }) => (
                <div className="flex items-start gap-3">
                  <Checkbox id="ajusteTitulo" checked={field.value} onCheckedChange={field.onChange} />
                  <div className="space-y-0.5">
                    <Label htmlFor="ajusteTitulo" className="cursor-pointer">
                      Ajuste automático de título
                    </Label>
                    <p className="text-xs text-muted-foreground">Fonte Arial, Negrito, Tamanho 28</p>
                  </div>
                </div>
              )}
            />
            <Controller
              name="ajusteContraste"
              control={control}
              render={({ field }) => (
                <div className="flex items-start gap-3">
                  <Checkbox id="ajusteContraste" checked={field.value} onCheckedChange={field.onChange} />
                  <div className="space-y-0.5">
                    <Label htmlFor="ajusteContraste" className="cursor-pointer">
                      Ajuste automático de contraste (WCAG AA)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Preserva a cor base do texto e ajusta luminosidade quando possível
                    </p>
                  </div>
                </div>
              )}
            />
            <Controller
              name="footerImagens"
              control={control}
              render={({ field }) => (
                <div className="flex items-start gap-3">
                  <Checkbox id="footerImagens" checked={field.value} onCheckedChange={field.onChange} />
                  <div className="space-y-0.5">
                    <Label htmlFor="footerImagens" className="cursor-pointer">
                      Sobreposição de rodapé em imagens
                    </Label>
                    <p className="text-xs text-muted-foreground">Aplica o rodapé sobre slides com imagem</p>
                  </div>
                </div>
              )}
            />
          </CardContent>
        </Card>
      </div>

      <Button type="submit" size="lg" disabled={submitting || extracting} className="w-full">
        {submitting ? 'Processando...' : 'Processar Arquivo'}
      </Button>
    </form>
  );
}
