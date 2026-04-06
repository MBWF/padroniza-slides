# Design: Footer Injection e Exclusão por Slide

**Data:** 2026-04-06  
**Escopo:** Corrigir problemas de rodapé na padronização de slides e adicionar controle por slide

---

## Contexto

O sistema processa PPTX de professores, inserindo slides de capa/encerramento de um template e adicionando um rodapé institucional (texto de direitos autorais + logos pecege/MBI/USP/ESALQ) nos slides do professor.

**Problemas identificados:**

1. **Footer duplo:** Slides do professor com rodapé próprio ficam com dois sobrepostos — o nativo + o do layout do template
2. **Imagem cobrindo footer:** O rodapé vem do master/layout do template, que renderiza *atrás* do conteúdo do slide. Imagens ficam na frente.
3. **Sem controle por slide:** Não há como excluir slides específicos do rodapé (ex: slides full-bleed, slides de seção)

**Causa raiz:** O footer atualmente não é injetado via código — ele vem da herança de master/layout do template. A solução é injetar o footer diretamente no XML de cada slide.

---

## Decisões de Design

| Decisão | Escolha | Motivo |
|---|---|---|
| Onde o usuário configura exclusões | Step 3 (Preview), depois de processar | Usuário decide vendo o resultado real |
| UX do toggle | Checkbox inline abaixo de cada slide no carrossel | Simples, contextual, sem mudar o layout |
| Auto-detecção de candidatos | Não — só manual | Evita falsos positivos e complexidade |
| Reprocessamento | Sim — `PATCH /api/materials/:id/reprocess` | Aceito pelo usuário; possibilita decisão informada |

---

## Arquitetura

### Frontend — `StepPreview.tsx`

- Adicionar `useState<Set<number>>` local para `excludedSlides` (índices 0-based dos slides do professor)
- Renderizar toggle `☐ Incluir rodapé` abaixo de cada slide **do professor** (não na capa nem no encerramento)
- Quando `excludedSlides` não-vazio: mostrar `[Baixar original] [Reprocessar (N)]`
- Quando `excludedSlides` vazio: mostrar apenas `[Baixar]`
- Ao clicar Reprocessar: `PATCH /api/materials/:id/reprocess` com `{ slidesExcluidos: [...excludedSlides] }`, polling até `concluido`, reset do set e reload do preview

### API — novo endpoint

```
PATCH /api/materials/:id/reprocess
Body: { slidesExcluidos: number[] }
```

- Seta `status = "processando"` no banco
- Relê o arquivo original do professor do storage
- Chama `processPresentation()` com `slidesExcluidos`
- Sobrescreve `storage/output/:id.pptx`
- Seta `status = "concluido"` e persiste `slidesExcluidos` como JSON string no banco

### ProcessOptions — nova propriedade

```ts
formatting: {
  ajusteTitulo: boolean;
  ajusteTexto: boolean;
  footerImagens: boolean;    // existente (renomear ou manter)
  slidesExcluidos: number[]; // novo — índices 0-based dos slides do professor
}
```

### Processor — `processor.ts`

Para cada slide do professor, na ordem de processamento:

**1. Detectar e remover footers pré-existentes**
- Varrer `<p:sp>` no `<p:spTree>` do slide
- Identificar shapes com posição Y > 90% da altura do slide (EMU: Y > ~6172200 em slide 16:9 de 6858000 EMU de altura)
- Remover esses shapes do XML antes de injetar o novo footer

**2. Injetar footer (se índice não estiver em `slidesExcluidos`)**
- Criar `<p:sp>` com o conteúdo do footer institucional
- Inserir ao **final** do `<p:spTree>` — garante z-order máximo (renderiza sobre tudo)
- Footer: dois blocos de texto posicionados no rodapé (esquerda: texto legal; direita: logos como imagem ou texto)

**3. Z-order garantido**
- Em PPTX/DrawingML, a ordem dos elementos no `<p:spTree>` define o z-order
- Último elemento = mais ao frente
- Appending ao final resolve Issue 2 definitivamente

### Banco de dados — schema Prisma

```prisma
model Material {
  // ... campos existentes ...
  slidesExcluidos String @default("[]") // JSON array de índices
}
```

---

## Fluxo de dados (reprocessamento)

```
Usuário toggle slide professor index 1
  → excludedSlides = Set([1])
  → botão: "Reprocessar (1)"

Usuário clica Reprocessar
  → PATCH /api/materials/:id/reprocess
     { slidesExcluidos: [1] }
  → status = "processando"
  → processPresentation() com slidesExcluidos=[1]
      slide professor 0 → detecta/remove footer existente → injeta footer
      slide professor 1 → detecta/remove footer existente → PULA injeção
      slide professor 2+ → detecta/remove footer existente → injeta footer
  → output.pptx sobrescrito
  → status = "concluido", slidesExcluidos = "[1]" no banco
  → frontend polling detecta "concluido"
  → preview recarregado, excludedSlides = Set()
```

---

## Indexação de slides

O índice em `slidesExcluidos` é **0-based, relativo aos slides do professor** — não ao índice global do carrossel (que inclui capa e encerramento do template). Isso desacopla a feature de mudanças no número de slides de template.

**Mapeamento no preview:**
- Slide carrossel 0 → capa (sem toggle)
- Slide carrossel 1 → segundo slide de template (sem toggle)
- Slides carrossel 2..N+1 → slides professor 0..N-1 (com toggle, índice = carrosselIndex - 2)
- Slides carrossel N+2, N+3 → encerramento (sem toggle)

---

## Arquivos a criar/modificar

| Arquivo | Ação | Descrição |
|---|---|---|
| `apps/api/src/services/processor.ts` | Modificar | Injeção de footer, remoção de footer pré-existente, respeito a `slidesExcluidos` |
| `apps/api/src/routes/materials.ts` | Modificar | Novo endpoint `PATCH /:id/reprocess` |
| `apps/api/prisma/schema.prisma` | Modificar | Campo `slidesExcluidos String @default("[]")` |
| `apps/web/src/components/StepPreview.tsx` | Modificar | Toggle por slide, botão Reprocessar |
| `apps/web/src/services/api.ts` | Modificar | Função `reprocessMaterial(id, slidesExcluidos)` |

---

## O que não muda

- O campo `footerImagens` existente (pode ser reproveitado ou renomeado numa iteração futura)
- A lógica de assembly de slides (ordem template[1,2] + professor[1..N] + template[4,5])
- O polling de status no `StepProcessing.tsx` (o reprocessamento usa o mesmo mecanismo)
- A lógica de ajuste de fontes (`applyFontAdjustment`)
