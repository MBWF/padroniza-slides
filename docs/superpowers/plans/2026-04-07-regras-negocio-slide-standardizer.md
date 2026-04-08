# Regras de Negocio do Slide Standardizer

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Documentar, em um unico lugar, as regras de negocio que governam o fluxo de padronizacao de PPTX no backend e no frontend.

**Architecture:** Este documento acompanha o fluxo ponta a ponta (upload -> processamento -> preview/download), detalha contratos da API, regras de transformacao do PPTX e comportamentos da interface. As regras sao vinculadas aos arquivos de origem no repositorio para manter rastreabilidade e facilitar manutencao.

**Tech Stack:** Bun, Elysia, Prisma/PostgreSQL, JSZip + XML processing no backend; React 19, Zustand, React Hook Form + Zod e TanStack Query no frontend.

---

## Indice

1. [Fluxo ponta a ponta](#fluxo-ponta-a-ponta)
2. [Backend: endpoints, contratos e estado](#backend-endpoints-contratos-e-estado)
3. [Processador PPTX: regras de transformacao](#processador-pptx-regras-de-transformacao)
4. [Extracao automatica de metadados](#extracao-automatica-de-metadados)
5. [Frontend: validacao, passos e UX](#frontend-validacao-passos-e-ux)
6. [Matriz de paridade front x API x processor](#matriz-de-paridade-front-x-api-x-processor)
7. [Anexo: convencoes de engenharia frontend](#anexo-convencoes-de-engenharia-frontend)
8. [Evidencias e testes relacionados](#evidencias-e-testes-relacionados)

---

## Fluxo ponta a ponta

```mermaid
flowchart LR
  usuario[Usuario envia arquivo PPTX]
  webUpload[Web StepUploadForm]
  apiExtract[POST /materials/extract]
  apiCreate[POST /materials]
  dbMaterial[(Tabela Material)]
  diskUpload[storage uploads]
  processor[processPresentation]
  diskOutput[arquivo padronizado]
  webPolling[Web StepProcessing polling]
  webPreview[Web StepPreview parsePPTX]
  apiReprocess[PATCH /materials/:id/reprocess]
  apiDownload[GET /materials/:id/download]

  usuario --> webUpload
  webUpload --> apiExtract
  webUpload --> apiCreate
  apiCreate --> dbMaterial
  apiCreate --> diskUpload
  apiCreate --> processor
  processor --> diskOutput
  processor --> dbMaterial
  webUpload --> webPolling
  webPolling --> apiDownload
  apiDownload --> webPreview
  webPreview --> apiReprocess
  apiReprocess --> processor
```

### Regras globais do fluxo

- O fluxo principal e orientado a um registro `Material`, que acumula estado, metadados e caminhos de arquivo.
- O processamento ocorre no backend de forma sincronizada dentro da requisicao de criacao/reprocessamento.
- O frontend trata erros por endpoint e exibe mensagens de status com polling enquanto o material esta em processamento.

---

## Backend: endpoints, contratos e estado

Arquivos de referencia:
- [apps/api/src/routes/templates.ts](apps/api/src/routes/templates.ts)
- [apps/api/src/routes/materials.ts](apps/api/src/routes/materials.ts)
- [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma)
- [apps/api/src/lib/storage.ts](apps/api/src/lib/storage.ts)

### GET `/templates`

- Retorna cursos unicos de templates com `ativo = true`.
- Regra de negocio implicita: o front escolhe curso, nao turma.
- Ordenacao por `curso asc`.

### POST `/materials/extract`

- Entrada: `multipart/form-data` com `file`.
- Saida: `{ nomeProfessor, disciplina, temaAula }`.
- Regra: endpoint apenas sugere valores; nao bloqueia envio caso extração falhe no front.

### POST `/materials`

- Entrada: arquivo + campos de formulario + flags (`ajusteTitulo`, `ajusteContraste`, `footerImagens`).
- Pipeline:
  1. Busca template ativo por curso (`findFirst`).
  2. Cria `Material` com `status = processando`.
  3. Escreve upload em disco.
  4. Atualiza `arquivoOriginal`.
  5. Valida existencia fisica do template.
  6. Executa `processPresentation`.
  7. Atualiza material para `concluido` com `arquivoPadronizado`.
- Erros e codigos:
  - `404`: template nao encontrado.
  - `422`: arquivo de template ausente no servidor.
  - `500`: falha de escrita/registro/processamento.
- Regra de consistencia: em falhas de escrita/registro, o endpoint limpa arquivo e/ou registro criado.

### GET `/materials/:id`

- Retorna status operacional do material para polling e UI de erro.
- Campos retornados sao limitados por `select` (nao expõe tudo do banco).
- `404` quando material inexistente.

### GET `/materials/:id/download`

- Serve o `.pptx` padronizado.
- `404` se caminho de output nao existir ou arquivo nao estiver em disco.
- Nome do arquivo e sanitizado para evitar caracteres invalidos no header de download.

### PATCH `/materials/:id/reprocess`

- Entrada: `{ slidesExcluidos: number[] }` com validacao `integer >= 0`.
- Pre-condicoes:
  - material existe;
  - template associado existe;
  - upload original existe em disco.
- Concorrencia:
  - claim atomico por `updateMany` com `status != processando`;
  - retorna `409` quando ja existe processamento em andamento.
- Atualiza:
  - reexecuta `processPresentation` com `slidesExcluidos`;
  - persiste `slidesExcluidos` como JSON string;
  - limpa `previewDir`.

### Modelo de estado do material

Em [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma):
- `status` default em banco: `pendente`.
- Estados usados no fluxo atual:
  - `processando` no create/reprocess;
  - `concluido` quando output gerado;
  - `erro` quando excecao no processamento.

---

## Processador PPTX: regras de transformacao

Arquivo principal: [apps/api/src/services/processor.ts](apps/api/src/services/processor.ts)
Complementares:
- [apps/api/src/services/contrast-adjustment.ts](apps/api/src/services/contrast-adjustment.ts)
- [apps/api/src/services/institutional-footer.ts](apps/api/src/services/institutional-footer.ts)

### Ordem dos slides no deck final

```mermaid
flowchart LR
  template1[Template slide 1 capa]
  template2[Template slide 2 disclaimer]
  prof[Todos slides do professor]
  template4[Template slide 4 referencias]
  template5[Template slide 5 encerramento]
  out[Deck de saida]

  template1 --> out
  template2 --> out
  prof --> out
  template4 --> out
  template5 --> out
```

### Regras estruturais

- O total de slides de saida e `2 + N + 2`.
- O template precisa conter obrigatoriamente os slides `1, 2, 4, 5`; caso contrario o processamento falha.
- O arquivo de saida reconstrói:
  - `ppt/presentation.xml`;
  - `ppt/_rels/presentation.xml.rels`;
  - `[Content_Types].xml`.

### Regras de placeholders em slides do template

- Slide 1:
  - substitui titulo por `disciplina — temaAula`;
  - substitui nome do professor.
- Slide 5:
  - substitui agradecimento;
  - substitui nome + separador;
  - substitui LinkedIn.

### Regras aplicadas aos slides do professor

1. **Ajuste de titulo (opcional):**
   - se `ajusteTitulo = true`, aplica fonte Arial, bold em runs e tamanho 28pt (`sz=2800`) para `a:rPr`.
2. **Fonte minima (sempre):**
   - qualquer `sz` explicito abaixo de 20pt e elevado para 20pt;
   - valores acima de 20pt nao sao reduzidos.
3. **Ajuste de contraste (opcional):**
   - se `ajusteContraste = true`, calcula contraste por shape com base no preenchimento e ajusta cor de texto para atingir minimo WCAG-like:
     - texto grande: minimo 3:1;
     - texto comum: minimo 4.5:1.
4. **Rodape institucional por slide do professor:**
   - remove rodape previo no slide;
   - injeta overlay institucional quando o slide nao esta em `slidesExcluidos`;
   - garante relacionamento de imagem para logo e remapeia IDs de shape.
5. **Rels e midias:**
   - remove relacionamento de notes;
   - reescreve targets de midia para prefixo `prof_`;
   - força `slideLayout1` para slides do professor.

### Regras de heranca de layout/master

- Antes de montar o output, o processor sanitiza layout e slide master relacionados para evitar rodape duplicado (herdado + injetado).

### Regra explicitamente nao aplicada

- `enforceMinFontSize` e `applyContrastAdjustmentToSlideXml` nao sao aplicadas aos slides institucionais copiados do template.

---

## Extracao automatica de metadados

Arquivo de referencia: [apps/api/src/services/extractor.ts](apps/api/src/services/extractor.ts)

### Fontes usadas

- `docProps/core.xml` para `dc:creator`.
- `ppt/slides/slide1.xml` para textos visiveis.

### Heuristicas de negocio

- `nomeProfessor`:
  - prioridade para `creator`;
  - fallback para texto iniciando com "Prof";
  - fallback final por posicao no conjunto extraido.
- `disciplina`:
  - primeiro texto relevante (comprimento > 5, sem "prof").
- `temaAula`:
  - texto relevante diferente de disciplina e nome.

### Normalizacao

- Remove prefixo `Prof.` de `nomeProfessor`.
- Faz `trim` dos campos.

### Limitacoes conhecidas

- Heuristica depende da estrutura textual do slide 1.
- Falha de extracao nao impede fluxo: operador pode preencher manualmente no frontend.

---

## Frontend: validacao, passos e UX

Arquivos de referencia:
- [apps/web/src/components/StepUploadForm.tsx](apps/web/src/components/StepUploadForm.tsx)
- [apps/web/src/components/StepProcessing.tsx](apps/web/src/components/StepProcessing.tsx)
- [apps/web/src/components/StepPreview.tsx](apps/web/src/components/StepPreview.tsx)
- [apps/web/src/stores/standardizerStore.ts](apps/web/src/stores/standardizerStore.ts)
- [apps/web/src/hooks/useMaterial.ts](apps/web/src/hooks/useMaterial.ts)
- [apps/web/src/services/api.ts](apps/web/src/services/api.ts)
- [apps/web/src/pages/PadronizarPage.tsx](apps/web/src/pages/PadronizarPage.tsx)

### Passo 1: upload e formulario

- Schema Zod exige:
  - arquivo `File`;
  - `cursoSelecionado`, `disciplina`, `temaAula`, `nomeProfessor`, `linkedin`;
  - `agradecimento` em enum (`Obrigado!` ou `Obrigada!`);
  - toggles booleanos.
- Drag-and-drop aceita arquivo por extensao `.pptx` no cliente.
- A extração (`/materials/extract`) preenche campos sugeridos e marca badge visual.

### Passo 2: processamento

- Polling via TanStack Query a cada 1500ms ate status terminal (`concluido` ou `erro`).
- Mensagens de status mapeadas localmente por valor de `status`.
- Ao concluir, avanca automaticamente para passo 3 apos 800ms.

### Passo 3: preview, exclusao de rodape por slide e download

- Faz fetch do download para renderizar preview com `@kandiforge/pptx-renderer`.
- Considera que slides do professor estao entre os 2 primeiros e os 2 ultimos (`TEMPLATE_SLIDE_COUNT = 2`).
- Toggle "Incluir rodape neste slide":
  - checked = slide incluso;
  - unchecked = indice entra em `excludedSlides`.
- Botao "Reprocessar" envia `slidesExcluidos` para PATCH.
- Download valida `content-type` de PPTX antes de criar blob e link temporario.

---

## Matriz de paridade front x API x processor

| Campo/Regra | Frontend | API/DB | Processor | Observacao |
|---|---|---|---|---|
| `cursoSelecionado` | obrigatorio no form | usado em lookup de template ativo por `curso` | indireto | selecao de template nao usa `turma` |
| `file` | obrigatorio | salvo em upload path | lido como `professorPath` | arquivo original necessario para reprocess |
| `disciplina` | obrigatorio | persistido em `Material` | usado em placeholder capa | idem `temaAula` |
| `temaAula` | obrigatorio | persistido | usado em placeholder capa | - |
| `nomeProfessor` | obrigatorio + sugestao extract | persistido | placeholders capa/encerramento | - |
| `linkedin` | obrigatorio | persistido | placeholder encerramento | - |
| `agradecimento` | enum no form | persistido | placeholder encerramento | - |
| `ajusteTitulo` | toggle | persistido | aplicado nos slides do professor | 28pt + Arial + bold |
| `ajusteContraste` | toggle | persistido | aplicado nos slides do professor | ajuste por contraste minimo |
| `slidesExcluidos` | calculado no preview | recebido no PATCH + salvo no DB | controla injecao de rodape por slide | indice relativo aos slides do professor |
| `footerImagens` | toggle no form | persistido e repassado | **nao e lido atualmente** | lacuna de paridade |

### Lacuna funcional: `footerImagens`

- O frontend exibe e envia `footerImagens`.
- O backend persiste e repassa em `ProcessOptions`.
- O processor atual nao consulta `formatting.footerImagens`.
- Resultado pratico: o comportamento de rodape depende de `slidesExcluidos`, nao da flag `footerImagens`.

---

## Anexo: convencoes de engenharia frontend

Diretorio base: [.cursor/rules/frontend](.cursor/rules/frontend)

### Principios que impactam desenvolvimento do front

- Formularios e validacoes:
  - RHF + Zod como padrao (`validations.mdc`).
- Fetching:
  - TanStack Query para chamadas HTTP (`fetching.mdc`).
- UI:
  - shadcn + Tailwind com tokens (`styling.mdc`).
- Expressoes condicionais:
  - preferencia por ternario, evitar `&&` conforme convencao (`tech-stack-conventions.mdc`).
- React 19:
  - evitar memoizacao prematura (`react-19.mdc`).
- Qualidade:
  - formatacao/lint via Biome (`formatting-linting.mdc`).

### Recomendacao editorial

- Ao atualizar este documento, manter links para as regras em vez de copiar texto integral das `.mdc`.

---

## Evidencias e testes relacionados

Arquivo de testes principal: [apps/api/src/services/processor.test.ts](apps/api/src/services/processor.test.ts)

Coberturas relevantes:
- Regra de fonte minima (`enforceMinFontSize`) com cenarios:
  - abaixo de 20pt -> sobe para 20pt;
  - acima de 20pt -> mantem;
  - mistura de runs -> ajusta apenas os abaixo;
  - sem `sz` -> nao altera.
- Cenario com `ajusteTitulo` garantindo `sz=2800` sem regressao para 20pt.

### Checklist de manutencao deste documento

- Revisar sempre que mudar:
  - contratos em [apps/api/src/routes/materials.ts](apps/api/src/routes/materials.ts);
  - estado/modelo em [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma);
  - regras de processamento em [apps/api/src/services/processor.ts](apps/api/src/services/processor.ts);
  - comportamento de passos no frontend em [apps/web/src/components](apps/web/src/components).

