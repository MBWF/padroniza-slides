# Design: Regra de Tamanho Mínimo de Fonte (20pt)

**Data:** 2026-04-07  
**Status:** Aprovado

## Problema

O processador aplicava `ajusteTexto: true` para forçar todos os textos dos slides do professor a 18pt — um tamanho fixo abaixo do mínimo aceitável de legibilidade. A regra foi removida e substituída por uma abordagem mais conservadora: **elevar apenas os textos abaixo de 20pt, sem tocar nos demais**.

## Decisões

| Decisão | Escolha | Motivo |
|---|---|---|
| Ativação | Sempre automática | Não requer flag extra; é uma regra de qualidade universal |
| Interação com ajusteTitulo | Min-20 roda após | Título (28pt) nunca é afetado; body < 20pt sobe para 20pt |
| Remoção de ajusteTexto | Sim, removido | A regra de 18pt não deve mais existir |

## Implementação

### Nova função em `processor.ts`

```ts
function enforceMinFontSize(xml: string, minPt = 20): string {
  return xml.replace(/\bsz="(\d+)"/g, (_, val) => {
    const sz = parseInt(val, 10);
    return sz < minPt * 100 ? `sz="${minPt * 100}"` : `sz="${val}"`;
  });
}
```

### Pipeline do slide do professor (após mudança)

```ts
if (formatting.ajusteTitulo) {
  slideXml = applyFontAdjustment(slideXml, true, 28);
}
slideXml = enforceMinFontSize(slideXml); // sempre
```

### Interface `ProcessOptions.formatting` (após mudança)

```ts
formatting: {
  ajusteTitulo: boolean;      // mantido
  // ajusteTexto removido
  footerImagens: boolean;
  slidesExcluidos: number[];
}
```

## Comportamento Esperado

| sz original | ajusteTitulo | Resultado |
|---|---|---|
| 1500 (15pt) | false | **2000 (20pt)** — elevado |
| 2400 (24pt) | false | **2400 (24pt)** — intocado |
| 800 (8pt) | false | **2000 (20pt)** — elevado |
| 1500 (15pt) | true | **2800 (28pt)** — título vence |
| 2400 (24pt) | true | **2800 (28pt)** — título vence |

## Arquivos Afetados

| Arquivo | Mudança |
|---|---|
| `apps/api/src/services/processor.ts` | Adiciona `enforceMinFontSize`, remove ajusteTexto do pipeline, atualiza `ProcessOptions` |
| `apps/api/src/services/processor.test.ts` | Novos casos de teste para min-20pt, remove testes de ajusteTexto |
| `apps/api/src/routes/materials.ts` | Remove `ajusteTexto` do schema Zod |
| `apps/web/` | Remove campo ajusteTexto dos formulários/componentes |
| `packages/shared/` | Remove `ajusteTexto` dos tipos compartilhados (se existir) |

## Casos de Teste

1. `sz` único abaixo de 20 → sobe para 20
2. `sz` único acima de 20 → permanece inalterado
3. Múltiplos runs: mistura de < 20 e >= 20 → só os pequenos sobem
4. `ajusteTitulo=true` com body < 20 → título=28pt, body=20pt
5. Slide sem nenhum `sz` → sem alteração (regex não bate)
