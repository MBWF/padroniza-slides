---
paths:
  - "apps/web/**"
---

# React 19

This document defines the required React 19 patterns for this project.

## React Compiler

- Prefer relying on the React Compiler for memoization
- Do not add useCallback or useMemo by default
- Use useCallback or useMemo only as an explicit escape hatch when needed

## When Memoization Is Acceptable

- When required to stabilize dependencies that would otherwise trigger repeated effects
- When profiling shows a real performance issue that cannot be addressed by simpler changes

## Component Patterns

- Keep components small and focused
- Prefer composition over large components
- Keep state colocated and minimal

## Examples

```tsx
const handleSubmit = (values: FormValues) => {
  mutate(values);
};
```
