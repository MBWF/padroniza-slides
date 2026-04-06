---
paths:
  - "apps/web/**"
---

# Styling and Design System

This document defines the required styling patterns for this project.

## Component Sources

- Always use shadcnUi in the project for components

## Tokens and Scale

- Always use tokens for colors, typography, and spacing
- Prefer token classes like `text-sm` instead of `text-[14px]`
- Prefer token classes like `bg-primary` instead of `bg-[#007acc]`
- Avoid arbitrary values when a token exists

## Tailwind Usage

- Use Tailwind classes exclusively; no inline CSS or style tags
- Prefer utility composition over custom CSS

## Conditional Classes

- Use class: directive instead of ternary operators for conditional classes

## Examples

```tsx
<div className="bg-ctx-layout-base ts-paragraph-xxs" />
```
