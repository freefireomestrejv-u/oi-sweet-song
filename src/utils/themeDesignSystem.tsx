import React from "react";
import { X } from "lucide-react";

/**
 * Shared themed "design system" components used across multiple pages.
 * Replaces hardcoded dark colors with semantic tokens.
 */

export const CardOS = ({
  children,
  className = "",
  variant = "dark",
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "dark" | "green" | "orange" | "outline" | "dashed" | "danger";
  onClick?: () => void;
}) => {
  const variants: Record<string, string> = {
    dark: "bg-card border border-border text-card-foreground",
    green: "bg-[#a3e635] text-zinc-950",
    orange: "bg-[#fb923c] text-zinc-950",
    outline: "bg-transparent border border-border text-foreground",
    dashed: "bg-transparent border border-dashed border-border text-foreground hover:bg-accent transition-colors",
    danger: "bg-red-500/10 border border-red-500/20 text-foreground",
  };
  return (
    <div
      onClick={onClick}
      className={`rounded-[2rem] p-6 flex flex-col relative overflow-hidden w-full min-w-0 ${variants[variant] ?? variants.dark} ${className}`}
    >
      {children}
    </div>
  );
};

export const ButtonOS = ({
  children,
  variant = "default",
  size = "default",
  className = "",
  ...props
}: any) => {
  const base =
    "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes: Record<string, string> = {
    default: "h-12 px-6 py-2 text-sm",
    sm: "h-9 px-5 text-xs",
    icon: "h-10 w-10",
  };
  const variants: Record<string, string> = {
    default:
      "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_hsl(var(--primary)/0.2)]",
    outline:
      "border border-border bg-transparent text-foreground hover:bg-accent",
    ghost: "text-muted-foreground hover:text-foreground hover:bg-accent",
    danger: "bg-red-500 text-white hover:bg-red-600",
  };
  return (
    <button
      className={`${base} ${sizes[size]} ${variants[variant] ?? variants.default} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const InputOS = ({ className = "", ...props }: any) => (
  <input
    className={`flex h-12 w-full rounded-2xl border border-border bg-background px-4 py-2 text-sm font-bold text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all ${className}`}
    {...props}
  />
);

export const TextareaOS = ({ className = "", ...props }: any) => (
  <textarea
    className={`flex w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm font-medium text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all resize-none ${className}`}
    {...props}
  />
);

export const LabelOS = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <label
    className={`text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 block ${className}`}
  >
    {children}
  </label>
);

export const BadgeOS = ({
  children,
  variant = "default",
  className = "",
}: {
  children: React.ReactNode;
  variant?: string;
  className?: string;
}) => {
  const variants: Record<string, string> = {
    default: "bg-muted text-muted-foreground",
    success:
      "bg-primary/20 text-primary border border-primary/30",
    danger: "bg-red-500/20 text-red-400 border border-red-500/30",
    warning: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
  };
  return (
    <span
      className={`px-2.5 py-1 text-[10px] uppercase tracking-widest font-bold rounded-md ${variants[variant] ?? variants.default} ${className}`}
    >
      {children}
    </span>
  );
};

export const ModalOS = ({
  open,
  onClose,
  title,
  children,
  footer,
  headerIcon: HeaderIcon,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  headerIcon?: React.ElementType;
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-[2rem] w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="p-6 border-b border-border flex items-center justify-between bg-muted/30 shrink-0">
          <div className="flex items-center gap-3">
            {HeaderIcon && (
              <HeaderIcon className="h-5 w-5 text-primary" />
            )}
            <h2 className="text-xl font-extrabold text-foreground tracking-tight">
              {title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-full hover:bg-accent shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 space-y-6 overflow-y-auto">{children}</div>
        {footer && (
          <div className="p-6 border-t border-border bg-muted/30 flex flex-col sm:flex-row justify-end gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const SwitchOS = ({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onCheckedChange(!checked)}
    className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${
      checked ? "bg-primary" : "bg-muted"
    }`}
  >
    <span
      className={`w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${
        checked ? "translate-x-6" : "translate-x-0"
      }`}
    />
  </button>
);

export const SelectOS = ({
  value,
  onChange,
  options,
  disabled = false,
  placeholder = "Selecione",
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) => {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className="flex h-12 w-full items-center justify-between rounded-2xl border border-border bg-background px-4 py-2 text-sm font-bold text-foreground focus:outline-none focus:border-primary transition-all cursor-pointer disabled:opacity-50"
      >
        <span className="truncate">
          {selected?.label ?? placeholder}
        </span>
        <svg
          className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 20 20"
        >
          <path
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M6 8l4 4 4-4"
          />
        </svg>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-2xl border border-border bg-popover shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`w-full text-left px-4 py-3 text-sm font-bold transition-colors hover:bg-accent ${
                opt.value === value
                  ? "text-primary bg-primary/5"
                  : "text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
