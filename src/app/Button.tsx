import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger";
type Size = "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center rounded-xl border font-semibold shadow-sm select-none " +
  "transition active:scale-[0.97] active:shadow-none disabled:pointer-events-none disabled:opacity-40 " +
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";

const variants: Record<Variant, string> = {
  primary: "border-accent bg-accent text-white active:bg-accent/90",
  secondary: "border-line bg-white text-ink active:bg-panel",
  danger: "border-danger/40 bg-white text-danger active:bg-danger/10",
};

const sizes: Record<Size, string> = {
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-16 w-full px-6 text-lg",
  icon: "size-11 shrink-0",
};

export const buttonStyles = (
  variant: Variant = "secondary",
  size: Size = "md",
  extra = "",
) => `${base} ${variants[variant]} ${sizes[size]} ${extra}`;

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
}) {
  return <button {...p} className={buttonStyles(variant, size, className)} />;
}
