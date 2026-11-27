import React from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'gold' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  children,
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#0F5B46] hover:bg-[#147359] text-[#F5F1E7] border border-[#D6B45C]/30 shadow-md shadow-black/25',
    gold:
      'bg-gradient-to-r from-[#C8A143] via-[#DFC06C] to-[#C8A143] hover:brightness-110 text-[#111714] font-semibold shadow-lg shadow-[#D6B45C]/20 border border-[#F5E2A8]/50',
    outline:
      'bg-transparent hover:bg-[#0F5B46]/30 text-[#F5F1E7] border border-[#D6B45C]/35 hover:border-[#D6B45C]/70',
    ghost: 'bg-transparent hover:bg-white/5 text-[#F5F1E7]/80 hover:text-[#F5F1E7]',
    danger:
      'bg-red-900/60 hover:bg-red-800/80 text-red-100 border border-red-500/35',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-4 py-2.5 text-sm rounded-xl',
    lg: 'px-6 py-3.5 text-base rounded-2xl',
  };

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 cursor-pointer active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn('luxury-card rounded-2xl p-5', className)}>{children}</div>;
}

export function Badge({
  className,
  variant = 'gold',
  children,
}: {
  className?: string;
  variant?: 'gold' | 'emerald' | 'muted' | 'danger';
  children: React.ReactNode;
}) {
  const styles = {
    gold: 'bg-[#D6B45C]/15 text-[#E8CA7A] border-[#D6B45C]/35',
    emerald: 'bg-[#0F5B46]/45 text-[#8BE3C4] border-[#1D8C6D]/45',
    muted: 'bg-white/5 text-[#F5F1E7]/65 border-white/10',
    danger: 'bg-red-500/15 text-red-300 border-red-500/30',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full rounded-xl bg-[#0B1411] border border-[#D6B45C]/25 px-3.5 py-2.5 text-sm text-[#F5F1E7] placeholder:text-[#F5F1E7]/35 focus:outline-none focus:border-[#D6B45C] focus:ring-1 focus:ring-[#D6B45C]/40 transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-xl bg-[#0B1411] border border-[#D6B45C]/25 px-3.5 py-2.5 text-sm text-[#F5F1E7] placeholder:text-[#F5F1E7]/35 focus:outline-none focus:border-[#D6B45C] focus:ring-1 focus:ring-[#D6B45C]/40 transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full rounded-xl bg-[#0B1411] border border-[#D6B45C]/25 px-3.5 py-2.5 text-sm text-[#F5F1E7] focus:outline-none focus:border-[#D6B45C] focus:ring-1 focus:ring-[#D6B45C]/40 transition-colors',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  label?: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      {(label || description) && (
        <div>
          {label && <div className="text-sm font-medium text-[#F5F1E7]">{label}</div>}
          {description && <div className="text-xs text-[#F5F1E7]/55 mt-0.5">{description}</div>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200',
          checked
            ? 'bg-[#D6B45C] border-[#F2DC9B]'
            : 'bg-[#0B1411] border-[#D6B45C]/30',
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 transform rounded-full shadow transition duration-200 mt-[1px]',
            checked ? 'translate-x-5 bg-[#111714]' : 'translate-x-0.5 bg-[#F5F1E7]/70',
          )}
        />
      </button>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div
        className={cn(
          'w-full luxury-card rounded-2xl border border-[#D6B45C]/35 p-6 shadow-2xl max-h-[90vh] overflow-y-auto',
          maxWidth,
        )}
      >
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#D6B45C]/15">
          <h3 className="text-lg font-semibold text-[#F5F1E7]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#F5F1E7]/60 hover:text-[#F5F1E7] hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

