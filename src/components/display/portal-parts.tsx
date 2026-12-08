import type { MouseEventHandler, ReactNode } from "react";
import { LanguageToggle } from "@/components/layout/language-toggle";
import { FOCUS } from "@/components/ui/focus";
import { groupClass } from "@/components/ui/grouped-list";
import { Chevron, DoneBadge } from "@/components/ui/marks";
import { cn } from "@/lib/utils";

/**
 * Page widths of the public pages (portal, prepare, consent), from `md`. Every page
 * sits in one centered container and the brand line follows it:
 * - `read` (default): a 760px column, 48px from the edge at `md`.
 * - `pair`: a form column (760) and its side panel, as one block of 1180/1200px.
 * - `wide`: the training views (week grid, agenda, progress), 1400px.
 * A page other than `read` marks its root with `data-public-width`; the header picks
 * that up through `:has()`, so the layouts need not know which page they hold.
 */
export type PublicWidth = "pair" | "wide";

/** The brand line of a public page: brand left, NL / EN right, on the page's container. */
function PublicHeader({ brand }: { brand: ReactNode }) {
  return (
    <header
      className={cn(
        "px-4 pt-4 md:px-12 md:pt-10",
        "md:[body:has([data-public-width=pair])_&]:px-0 md:[body:has([data-public-width=wide])_&]:px-0",
        // The day flow is a full-height screen with its own back link.
        "[body:has([data-day-flow])_&]:hidden",
      )}
    >
      <div
        className={cn(
          "mx-auto flex w-full max-w-[760px] items-center justify-between gap-3",
          // pair: left edge of the form column (32), right edge of the side panel (16).
          "md:[body:has([data-public-width=pair])_&]:max-w-none md:[body:has([data-public-width=pair])_&]:pr-4 md:[body:has([data-public-width=pair])_&]:pl-8",
          "lg:[body:has([data-public-width=pair])_&]:max-w-[1180px] xl:[body:has([data-public-width=pair])_&]:max-w-[1200px]",
          // wide: the training page's own 1400px box and its 32px inset; 16px on the
          // right when a side sheet closes the row (week, agenda, a picked progress row).
          "md:[body:has([data-public-width=wide])_&]:max-w-[1400px] md:[body:has([data-public-width=wide])_&]:px-8",
          "md:[body:has([data-public-width=wide]_aside)_&]:pr-4",
        )}
      >
        <span className="text-[15px] leading-5 font-bold tracking-[-0.01em] md:text-[17px] md:leading-[22px]">
          {brand}
        </span>
        <LanguageToggle />
      </div>
    </header>
  );
}

/** The frame of every public page: ground, brand line, then the page. No sidebar, no login. */
export function PublicFrame({
  brand,
  children,
  className,
}: {
  brand: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "min-h-full bg-ground pb-(--dock-h) text-foreground print:pb-0",
        className,
      )}
    >
      <PublicHeader brand={brand} />
      {children}
    </div>
  );
}

/** The `read` column of a public page: centered under the brand line, 760px wide from `md`. */
export function PortalColumn({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="px-4 pt-2 pb-10 md:px-12 md:pt-6 md:pb-12">
      <div className={cn("mx-auto flex w-full max-w-[760px] flex-col gap-4 md:gap-8", className)}>
        {children}
      </div>
    </div>
  );
}

/** The `pair` block: a form column and its side panel, centered together (pass to `Screen`). */
export const pairScreenClass = "lg:mx-auto lg:w-full lg:max-w-[1180px] xl:max-w-[1200px]";

export type PortalTrackItem = {
  href: string;
  label: ReactNode;
  current?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

/**
 * The kit's segmented navigation drawn with plain `<a>` links: no Next prefetch,
 * so the rate-limited portal is not hit once per visible link. Scrolls sideways
 * inside its own box on the phone; wraps from `md`.
 */
export function PortalTrack({
  label,
  items,
  className,
}: {
  label: string;
  items: PortalTrackItem[];
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "-mx-4 flex max-w-none overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:max-w-full md:overflow-visible md:px-0",
        className,
      )}
    >
      <div className="flex w-max flex-none items-center gap-0.5 rounded-xl bg-track px-[3px] md:w-auto md:flex-wrap md:py-[3px]">
        {items.map((item) => (
          <a
            key={item.href}
            href={item.href}
            onClick={item.onClick}
            aria-current={item.current ? "page" : undefined}
            className={cn("flex h-11 flex-none items-center rounded-[9px] md:h-auto", FOCUS)}
          >
            <span
              className={cn(
                "flex h-[38px] items-center rounded-[9px] px-3.5 text-[15px] whitespace-nowrap md:h-8",
                item.current &&
                  "bg-primary font-semibold text-primary-foreground md:bg-card md:text-foreground",
              )}
            >
              {item.label}
            </span>
          </a>
        ))}
      </div>
    </nav>
  );
}

/**
 * A read-only disclosure: a white row that opens its content on the ground
 * below it (the content brings its own groups). Native `<details>`, no script.
 */
export function PortalDisclosure({
  label,
  secondary,
  children,
  className,
}: {
  label: ReactNode;
  secondary?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={cn("group flex flex-col", className)}>
      <summary
        className={groupClass(
          "surface",
          cn(
            "min-h-[60px] cursor-pointer list-none flex-row items-center gap-3 py-2 pr-4 pl-4 md:min-h-11 md:py-2.5 [&::-webkit-details-marker]:hidden",
            FOCUS,
          ),
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[17px] leading-[22px] font-semibold break-words md:text-[15px] md:leading-5">
            {label}
          </span>
          {secondary ? (
            <span className="text-[13px] leading-[18px] text-muted-foreground">
              {secondary}
            </span>
          ) : null}
        </span>
        <Chevron className="rotate-90 group-open:-rotate-90" />
      </summary>
      <div className="flex flex-col gap-3.5 pt-3.5 md:gap-6 md:pt-6">{children}</div>
    </details>
  );
}

/**
 * Read-only disclosures as one grouped list: white rows with hairlines between them.
 * An open row's content sits on the ground under it, so the list parts there and
 * closes again (rounded corners) on both sides of the content.
 */
export function PortalDisclosureList({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col",
        "[&>details>summary]:rounded-none",
        "[&>details:first-child>summary]:rounded-t-[14px] [&>details:last-child>summary]:rounded-b-[14px]",
        "[&>details[open]>summary]:rounded-b-[14px] [&>details[open]+details>summary]:rounded-t-[14px]",
        "[&>details+details>summary]:border-t [&>details+details>summary]:border-hairline [&>details[open]+details>summary]:border-t-0",
        "[&>details[open]:not(:last-child)]:pb-3.5 md:[&>details[open]:not(:last-child)]:pb-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Neutral notice for a public end state that is not "done" (link expired, link
 * unknown): a white box with a title and a muted line. The sibling of `PortalStatus`,
 * without the tick.
 */
export function PortalNotice({
  title,
  children,
  className,
}: {
  title: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={groupClass("surface", cn("gap-0.5 px-4 py-3.5", className))}>
      <p className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
        {title}
      </p>
      {children ? <p className="text-muted-foreground">{children}</p> : null}
    </div>
  );
}

/** Green-tick status box: "Bedankt! ..." with muted lines under it. */
export function PortalStatus({
  title,
  children,
  className,
}: {
  title: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={groupClass("surface", cn("flex-row items-start gap-3 px-4 py-3.5", className))}
    >
      <DoneBadge />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
          {title}
        </span>
        {children ? <span className="flex flex-col text-muted-foreground">{children}</span> : null}
      </span>
    </div>
  );
}
