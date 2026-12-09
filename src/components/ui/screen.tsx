import Link from "next/link";
import type { ReactNode } from "react";
import { FOCUS } from "@/components/ui/focus";
import { Chevron } from "@/components/ui/marks";
import { cn } from "@/lib/utils";

/**
 * A coach screen: the main column and, optionally, a side sheet (`SidePanel`,
 * `DetailSheet` or `CreateSheet`) as the second child. From `lg` the sheet sits
 * on the right; at `md` it follows the column; below `md` it folds as the sheet decides.
 */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col lg:flex-row lg:items-start", className)}>
      {children}
    </div>
  );
}

/** The main column: page padding and the vertical rhythm between groups. */
export function ScreenMain({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col gap-3.5 px-4 pt-6 pb-6 md:gap-6 md:px-8 md:pt-7 md:pb-10",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Top-level screen header: muted caption, 34/41 title, optional muted line, action pills. */
export function PageHeader({
  caption,
  title,
  description,
  actions,
  className,
}: {
  caption?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5", className)}
    >
      <div className="flex min-w-0 flex-col">
        {caption ? <p className="text-muted-foreground">{caption}</p> : null}
        <h1 className="text-[34px] leading-[41px] font-bold tracking-[-0.02em] break-words">
          {title}
        </h1>
        {description ? <p className="text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

/**
 * Back link. `phone` is the 17px link with the large chevron at the top left of
 * a phone screen (hidden from `md`); `inline` is the underlined "Terug naar ..." link.
 */
export function BackLink({
  href,
  children,
  variant = "inline",
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: "phone" | "inline";
  className?: string;
}) {
  if (variant === "phone") {
    return (
      <Link
        href={href}
        className={cn(
          "-ml-2.5 flex h-11 items-center gap-1.5 self-start px-2.5 text-[17px] leading-[22px] md:hidden",
          FOCUS,
          className,
        )}
      >
        <svg width="12" height="20" viewBox="0 0 12 20" aria-hidden className="flex-none">
          <path
            d="M10 2L2 10l8 8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {children}
      </Link>
    );
  }
  return (
    <Link
      href={href}
      className={cn(
        "flex min-h-11 items-center gap-2 self-start font-semibold md:min-h-9",
        FOCUS,
        className,
      )}
    >
      <Chevron back className="text-foreground" />
      <span className="underline underline-offset-2">{children}</span>
    </Link>
  );
}

/**
 * Sub-heading inside a screen (17/22, weight 600) with an optional muted line,
 * for example the title of the form below the athlete header. `size="sheet"` is 22/28 bold.
 */
export function SectionTitle({
  title,
  description,
  as: Tag = "h2",
  size = "section",
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  as?: "h2" | "h3";
  size?: "section" | "sheet";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col px-4", size === "sheet" && "px-0", className)}>
      <Tag
        className={
          size === "sheet"
            ? "text-[22px] leading-7 font-bold tracking-[-0.01em]"
            : "text-[17px] leading-[22px] font-semibold"
        }
      >
        {title}
      </Tag>
      {description ? <p className="text-muted-foreground">{description}</p> : null}
    </div>
  );
}
