---
paths:
  - "apps/web/**"
---

# Component and Page Structure

This document outlines the required patterns for structuring components and pages in our application.

## Component Architecture

### Declaration Format

- Components must be declared as functions using PascalCase
- Example:

```tsx
export const Button = ({ variant, size }: ButtonProps) => {
  return (
    // Component implementation
  );
};
```

### Props Typing

- Props passed to components must be typed explicitly
- Must follow the naming convention with the `Props` suffix
- Example:

```tsx
export type CardProps = {
  title: string;
  description?: string;
  image?: string;
  onClick?: () => void;
};

export const Card = ({ title, description, image, onClick }: CardProps) => {
  return (
    // Component implementation
  );
};
```

## Page Structure

### Export Format

- Pages must be declared using the default export structure
- Example:

```tsx
export default function HomePage() {
  return (
    // Page implementation
  );
};
```

### Page-Specific Components

- Components that are only used within a specific page should be placed in that page's directory inside a folder called elements
- These components should follow the same naming and structure patterns as global components
