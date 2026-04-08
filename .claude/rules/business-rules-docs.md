# Documentação de regras de negócio (obrigatória quando regras mudam)

**Fonte de verdade:** `docs/superpowers/plans/2026-04-07-regras-negocio-slide-standardizer.md`

Espelha o conteúdo de `.cursor/rules/business-rules-docs.mdc` (mesmas instruções). Ao editar uma regra, mantenha os dois arquivos alinhados.

## Quando atualizar o documento

Sempre que o diff ou a tarefa alterar **comportamento de produto** ou **contratos** em qualquer um destes eixos:

- **API / persistência:** `apps/api/src/routes/materials.ts`, `apps/api/src/routes/templates.ts`, `apps/api/prisma/schema.prisma`, storage.
- **Processamento PPTX:** `apps/api/src/services/processor.ts`, `extractor.ts`, `contrast-adjustment.ts`, `institutional-footer.ts`.
- **Frontend do fluxo:** `apps/web/src/components/StepUploadForm.tsx`, `StepProcessing.tsx`, `StepPreview.tsx`, `apps/web/src/services/api.ts`, stores/hooks do padronizador.

## O que fazer no mesmo turno de alteração

1. Abrir o markdown acima e editar as seções afetadas (fluxo, endpoints, processor, front, matriz de paridade, lacunas).
2. Se uma flag ou campo deixar de ter efeito no código (ex.: não usada no processor), documentar como **lacuna** ou corrigir código — não deixar doc contraditória ao comportamento real.
3. Se novos testes provarem regras (ex.: `processor.test.ts`), mencionar na seção de evidências ou checklist de manutenção.
4. Não usar placeholders (`TODO`, `TBD`); descrever o estado atual com precisão.

## O que não exige atualização da doc

Refactors puramente internos, renomeação sem mudança de comportamento, ou mudanças só de estilo/lint sem impacto em regra de negócio.
