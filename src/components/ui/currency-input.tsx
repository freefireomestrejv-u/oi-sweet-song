import * as React from "react";
import { cn } from "@/lib/utils";

interface CurrencyInputProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
  placeholder?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  id?: string;
  /** If true, shows "R$ " prefix inside the formatted value (default: true) */
  showPrefix?: boolean;
}

/**
 * Cash-register style currency input.
 * Digits enter from the right: 1 → R$ 0,01 → 12 → R$ 0,12 → 123 → R$ 1,23
 * Internally stores a pure number (e.g. 1234.56).
 */
const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  ({ value, onChange, className, placeholder, autoFocus, disabled, id, showPrefix = true }, ref) => {
    const formatDisplay = (val: number): string => {
      const formatted = val.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return showPrefix ? `R$ ${formatted}` : formatted;
    };

    const [display, setDisplay] = React.useState(() => formatDisplay(value));
    const innerRef = React.useRef<HTMLInputElement>(null);

    // Sync display when value changes externally
    React.useEffect(() => {
      setDisplay(formatDisplay(value));
    }, [value, showPrefix]);

    const handleFocus = () => {
      if (value === 0) {
        setDisplay(showPrefix ? "R$ " : "");
      }
    };

    const handleBlur = () => {
      setDisplay(formatDisplay(value));
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      // Allow navigation keys
      if (["Tab", "Escape", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;

      e.preventDefault();

      if (e.key === "Backspace" || e.key === "Delete") {
        // Remove last digit: shift right (divide by 10)
        const cents = Math.round(value * 100);
        const newCents = Math.floor(cents / 10);
        const newValue = newCents / 100;
        onChange(newValue);
        return;
      }

      // Only allow digits
      if (!/^\d$/.test(e.key)) return;

      const digit = parseInt(e.key, 10);
      const cents = Math.round(value * 100);
      const newCents = cents * 10 + digit;

      // Cap at 999,999,999.99
      if (newCents > 99999999999) return;

      const newValue = newCents / 100;
      onChange(newValue);
    };

    const handlePaste = (e: React.ClipboardEvent) => {
      e.preventDefault();
      const text = e.clipboardData.getData("text").replace(/[^\d]/g, "");
      if (!text) return;
      const cents = parseInt(text, 10);
      if (isNaN(cents)) return;
      const newValue = cents / 100;
      if (newValue > 999999999.99) return;
      onChange(newValue);
    };

    // Merge refs
    const mergedRef = React.useCallback(
      (node: HTMLInputElement | null) => {
        (innerRef as React.MutableRefObject<HTMLInputElement | null>).current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
      },
      [ref]
    );

    return (
      <input
        ref={mergedRef}
        id={id}
        type="text"
        inputMode="numeric"
        value={display}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onChange={() => {}} // controlled via keyDown
        placeholder={placeholder ?? "R$ 0,00"}
        autoFocus={autoFocus}
        disabled={disabled}
        className={cn(
          "flex h-12 w-full rounded-2xl border border-border bg-background px-4 py-2 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all tabular-nums",
          className
        )}
      />
    );
  }
);

CurrencyInput.displayName = "CurrencyInput";

export { CurrencyInput };
export type { CurrencyInputProps };
