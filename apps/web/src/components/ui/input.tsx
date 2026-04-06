import { type InputHTMLAttributes, forwardRef } from 'react';
import { cn } from '../../lib/utils';

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  isAutoFilled?: boolean;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(({ className, isAutoFilled, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-11 w-full rounded-lg border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-colors',
      'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1',
      'disabled:cursor-not-allowed disabled:opacity-50',
      isAutoFilled ? 'border-success ring-1 ring-success/30' : 'border-border hover:border-muted-foreground/40',
      className,
    )}
    {...props}
  />
));

Input.displayName = 'Input';
