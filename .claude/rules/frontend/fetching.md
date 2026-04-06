---
paths:
  - "apps/web/**"
---

# Data Fetching

This document defines the required patterns for data fetching in this project.

## Core Rules

- Always use TanStack Query for all API requests
- Use useQuery for GET requests, useMutation for POST/PUT/DELETE
- Implement proper query invalidation after mutations

## Context7 Usage

- Always consult the Context7 MCP server for project context and existing patterns
- Always use the Context7 MCP server to learn more about TanStack Query, Zod, and React Hook Form

## TanStack Query Function Style

### No Parameters

- When a useQuery or useMutation has a single function without parameters, prefer `mutationFn: deleteSomething` instead of `mutationFn: () => deleteSomething()`
- Example:

```tsx
useMutation({
  mutationFn: deleteSomething,
});
```

### With Parameters

- When a useQuery or useMutation has parameters, prefer `mutationFn: (userId: number) => deleteSomething(userId)` instead of `mutationFn: (userId: number) => return deleteSomething(userId)` or using braces just to return it
- Example:

```tsx
useMutation({
  mutationFn: (userId: number) => deleteSomething(userId),
});
```

## Submit Handling

- Prefer handling object transformation in the submit function when needed
