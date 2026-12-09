import Link from "next/link";
import type { ComponentProps } from "react";
import { FOCUS } from "@/components/ui/focus";
import { cn } from "@/lib/utils";

/**
 * Header action pill: white 36px pill, weight 600. On the phone the tap area
 * grows to 44px without changing the look.
 */
export function pillClass(className?: string) {
  return cn(
    "relative inline-flex h-9 flex-none items-center gap-1.5 rounded-full bg-card px-4 text-[15px] font-semibold whitespace-nowrap text-foreground disabled:opacity-50",
    "before:absolute before:inset-x-0 before:-inset-y-1 md:before:hidden",
    "has-[>svg]:pl-3 [&_svg]:flex-none",
    FOCUS,
    className,
  );
}

/**
 * The one black button of a screen. `responsive` (default) is the full-width 56px
 * phone button below `md` and the 36px pill from `md`; `pill` and `block` keep one shape.
 */
export function primaryClass(
  size: "responsive" | "pill" | "block" = "responsive",
  className?: string,
) {
  const pill = "h-9 w-auto rounded-full px-[18px] text-[15px]";
  const block = "h-14 w-full rounded-2xl px-4 text-[17px]";
  return cn(
    "inline-flex flex-none items-center justify-center bg-primary font-semibold whitespace-nowrap text-primary-foreground disabled:opacity-50",
    size === "pill" && pill,
    size === "block" && block,
    size === "responsive" &&
      cn(block, "md:h-9 md:w-auto md:rounded-full md:px-[18px] md:text-[15px]"),
    FOCUS,
    className,
  );
}

/** Underlined weight-600 text link or text button; 44px tall on the phone. */
export function textLinkClass(className?: string) {
  return cn(
    "inline-flex min-h-11 items-center font-semibold underline underline-offset-2 md:min-h-0",
    FOCUS,
    className,
  );
}

type LinkProps = ComponentProps<typeof Link>;
type ButtonProps = ComponentProps<"button">;

export function PillLink({ className, ...props }: LinkProps) {
  return <Link className={pillClass(className)} {...props} />;
}

export function PillButton({ className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={pillClass(className)} {...props} />;
}

/** Black button. Defaults to `type="submit"` because it usually sends the form. */
export function PrimaryButton({
  size,
  className,
  type = "submit",
  ...props
}: ButtonProps & { size?: "responsive" | "pill" | "block" }) {
  return <button type={type} className={primaryClass(size, className)} {...props} />;
}

export function PrimaryLink({
  size,
  className,
  ...props
}: LinkProps & { size?: "responsive" | "pill" | "block" }) {
  return <Link className={primaryClass(size, className)} {...props} />;
}

export function TextLink({ className, ...props }: LinkProps) {
  return <Link className={textLinkClass(className)} {...props} />;
}

export function TextButton({ className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={textLinkClass(cn("disabled:opacity-50", className))}
      {...props}
    />
  );
}

/** Red text button for delete, remove, skip. Never filled. Put it last in its sheet or group. */
export function DestructiveButton({ className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-11 flex-none items-center self-start text-[17px] text-destructive disabled:opacity-50 md:text-[15px]",
        FOCUS,
        className,
      )}
      {...props}
    />
  );
}

/** Plus glyph for pills such as "Nieuwe wedstrijd". */
export function PlusIcon({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className={cn("flex-none", className)}>
      <path d="M7 2v10M2 7h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

