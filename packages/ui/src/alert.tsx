import type { HTMLAttributes } from 'react';
import { cn } from './cn';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
  title?: string;
}

const variantClasses: Record<AlertVariant, string> = {
  info: 'border-info/30 bg-info/5 text-info',
  success: 'border-success/30 bg-success/5 text-success',
  warning: 'border-warning/30 bg-warning/5 text-warning',
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
};

export function Alert({ variant = 'info', title, className, children, ...props }: AlertProps) {
  const isUrgent = variant === 'error' || variant === 'warning';
  return (
    <div
      role={isUrgent ? 'alert' : 'status'}
      className={cn('rounded-md border px-3 py-2 text-sm', variantClasses[variant], className)}
      {...props}
    >
      {title ? <p className="font-medium">{title}</p> : null}
      {children ? <div className={cn('text-foreground/90', title && 'mt-1')}>{children}</div> : null}
    </div>
  );
}
