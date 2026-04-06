---
paths:
  - "apps/web/**"
---

# Forms and Validation

This document defines the required patterns for forms and validation.

## Schema First

- Always use React Hook Form with Zod validation
- Create the Zod schema first, then use it with zodResolver

## Form Setup

- Define defaultValues for all fields
- Keep form values typed with `z.infer`

## Controlled Components

- Use controlled components with proper TypeScript typing
- Use Controller or useController for external inputs

## Submit Handling

- Transform payloads in the submit function when needed
- Keep submit handlers typed and focused

## Examples

```tsx
const formSchema = z.object({
  name: z.string().min(1),
  email: z.email(),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

const { control, handleSubmit } = useForm<FormValues>({
  resolver: zodResolver(formSchema),
  defaultValues: { name: "", email: "", isActive: false },
});

const handleSubmitForm = (values: FormValues) => {
  const payload = { ...values, email: values.email.trim() };
};
```

```tsx
<Controller
  name="email"
  control={control}
  render={({ field }) => <Input {...field} />}
/>
```
