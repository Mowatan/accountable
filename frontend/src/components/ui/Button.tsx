import * as Tooltip from "@radix-ui/react-tooltip";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

type Variant = "primary" | "ghost" | "danger" | "outline";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-ink hover:brightness-95",
  ghost: "bg-wash text-ink hover:bg-line",
  danger: "bg-alert text-white hover:brightness-95",
  outline: "bg-transparent text-ink-muted shadow-[inset_0_0_0_1.5px_var(--line)] hover:bg-wash hover:text-ink",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: ReactNode }>(
  function Button({ variant = "primary", icon, className = "", children, type = "button", ...props }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
        {...props}
      >
        {icon}
        {children}
      </button>
    );
  },
);

/** A small icon-only button with a tooltip that says what it does. */
export function IconButton({
  label,
  children,
  tone = "default",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "default" | "danger" }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          className={`grid size-8 place-items-center rounded-lg text-ink-muted transition hover:bg-wash ${tone === "danger" ? "hover:text-alert-text" : "hover:text-ink"}`}
          {...props}
        >
          {children}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={4} className="rounded-md bg-ink px-2 py-1 text-xs text-white shadow-lift">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
