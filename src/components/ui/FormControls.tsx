import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

const CONTROL_BASE =
  'block min-h-11 w-full rounded-xl border bg-bg ps-3.5 pe-3.5 text-sm text-ink placeholder:text-muted/75 transition-colors focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60';

interface FieldProps {
  label: ReactNode;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className = '',
}: FieldProps) {
  return (
    <div className={['space-y-1.5 text-start', className].filter(Boolean).join(' ')}>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-semibold text-ink"
      >
        {label}
      </label>
      {children}
      {hint && !error && (
        <p className="text-xs leading-relaxed text-muted">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export function Input({ invalid = false, className = '', ...rest }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={[
        CONTROL_BASE,
        invalid ? 'border-danger-border' : 'border-border-strong',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    />
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export function Select({
  invalid = false,
  className = '',
  children,
  ...rest
}: SelectProps) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={[
        CONTROL_BASE,
        invalid ? 'border-danger-border' : 'border-border-strong',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </select>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({
  invalid = false,
  className = '',
  ...rest
}: TextareaProps) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={[
        'block w-full rounded-xl border bg-bg p-3.5 text-sm text-ink placeholder:text-muted/75 transition-colors focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60',
        invalid ? 'border-danger-border' : 'border-border-strong',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    />
  );
}
