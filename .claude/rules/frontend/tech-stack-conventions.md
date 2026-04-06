---
paths:
  - "apps/web/**"
---

# Tech Stack Conventions

This document outlines the core technologies used in our project and how they should be implemented.

## UI and Styling

### Tailwind CSS

- Used for utility-first styling throughout the application
- Should be the primary approach for component styling

### Class Name Utilities

- Use the `cn` utility for merging class names
- **Always use ternary operators (`? :`) instead of `&&` for conditional expressions**
- Example:

```tsx
import { cn } from 'lib/cn';

const Component = ({ className, variant }: ComponentProps) => {
  return (
    <div className={cn(
        "w-full",
        variant === 'primary' ? "bg-primary" : undefined,
        className
      )}
    >
      Content
    </div>
  );
};
```

Benefits:

- Properly merges Tailwind classes
- Handles conditional classes cleanly
- Resolves class conflicts automatically
- Allows component class extension

### Conditional Rendering

- **Never use `&&` for conditional rendering or expressions**
- Always prefer ternary operators (`? :`) for clarity and to avoid unexpected falsy value issues
- Examples:

```tsx
// ❌ Avoid
{isVisible && <Component />}
{count && <span>{count}</span>}

// ✅ Preferred
{isVisible ? <Component /> : null}
{count ? <span>{count}</span> : null}
```
