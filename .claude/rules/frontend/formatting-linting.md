---
paths:
  - "apps/web/**"
---

# Formatting and Linting

This document outlines the formatting and linting requirements for the project using Biome.

## Biome Configuration

The project uses Biome for code formatting and linting. Configuration is defined in `biome.json` at the root of the project.

## Mandatory Rule

When creating or modifying files in the project, you MUST execute the Biome formatting command to ensure code follows project standards.

### Command

After creating or modifying any file (especially test files), ALWAYS execute:

```bash
bun run format
```

This command runs `biome format --write .` at the monorepo root as configured in `package.json` / `biome.json`.

## When to Execute

- After creating new files
- After modifying existing files
- Especially important after writing or modifying test files (`*.test.ts`, `*.test.tsx`)
- Before finalizing any task that involves writing code

## Configuration Details

The project's Biome configuration includes:

- Formatter enabled with line width 120, spaces, single quotes for JS/TS, trailing commas, semicolons
- Linter enabled with recommended rules plus project-specific overrides

Always maintain code formatted according to these rules to ensure consistency across the codebase.
