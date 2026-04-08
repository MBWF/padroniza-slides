# slide-standardizer

Monorepo with `apps/web` (Vite, React 19) and `apps/api`. Use **Bun** at the repo root (`bun run format`, `bun dev`, etc.).

Frontend coding standards for `apps/web/**` are defined as modular rules under `.claude/rules/frontend/`. The same content is mirrored for Cursor in `.cursor/rules/frontend/*.mdc`.

**Regras de negócio (API + processor + fluxo web):** quando alterar comportamento ou contratos nesses eixos, atualize também `docs/superpowers/plans/2026-04-07-regras-negocio-slide-standardizer.md` — ver `.claude/rules/business-rules-docs.md` (e `.cursor/rules/business-rules-docs.mdc` no Cursor).
