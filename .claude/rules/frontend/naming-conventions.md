---
paths:
  - "apps/web/**"
---

# Naming Conventions

This document outlines our project's naming standards to ensure consistency and readability across the codebase.

## File Naming

### Kebab Case for Files

- All filenames **must** follow kebab-case format: `component-name.tsx`
- Never use snake_case or camelCase for filenames
- Examples:
  - ✅ `button-group.tsx`
  - ✅ `auth-provider.tsx`
  - ❌ `buttonGroup.tsx`
  - ❌ `button_group.tsx`

## Variable Naming

### Constants

- All constants must be declared in UPPERCASE using snake_case format when outside of a function
- Examples:
  - ✅ `const MAX_RETRY_COUNT = 3;`
  - ✅ `export const API_ENDPOINTS = { ... };`
  - ❌ `const maxRetryCount = 3;`
  - ❌ `const MaxRetryCount = 3;`

## Type Definitions

### Export Type Pattern

- All type definitions must be declared using `export type`
- Example:

```tsx
export type ButtonSize = 'sm' | 'md' | 'lg';
```

### Component Props Naming

- If a type defines props for a component, it must be named with the `Props` suffix
- The name should match the component name followed by `Props`
- Examples:

```tsx
export type ButtonProps = {
  size?: ButtonSize;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
};

// Used in component:
export const Button = ({ variant = 'primary', size = 'md', disabled = false }: ButtonProps) => {
  return (
    // Component implementation
  );
};
```
