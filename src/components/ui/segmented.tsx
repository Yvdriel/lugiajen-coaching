import Link from "next/link";
import type { ReactNode } from "react";
import { FOCUS } from "@/components/ui/focus";
import { ScrollCurrentIntoView } from "@/components/ui/scroll-current";
import { cn } from "@/lib/utils";

export type SegmentedNavItem = { href: string; label: ReactNode; current?: boolean };

/**
 * Segmented links on the track (athlete tabs, the Week / Agenda / Voortgang switch).
 * Current item: white from `md`, black on the phone (as the boards draw it).
 * `size="sm"` is the smaller view switch. `scroll` lets the row scroll sideways inside
 * its own box when it does not fit (always on the phone, and from `md` in a narrow
 * column); without it the track wraps from `md`.
 */
export function SegmentedNav({
  label,
  items,
  size = "md",
  scroll,
  className,
}: {
  label: string;
  items: SegmentedNavItem[];
  size?: "md" | "sm";
  scroll?: boolean;
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "flex max-w-full",
        scroll &&
          "overflow-x-auto [scrollbar-width:none] max-md:-mx-4 max-md:max-w-none max-md:px-4 md:-m-1 md:max-w-[calc(100%+0.5rem)] md:p-1",
        className,
      )}
    >
      <div
        className={cn(
          "flex w-max flex-none items-center gap-0.5 bg-track px-[3px] md:py-[3px]",
          !scroll && "md:w-auto md:flex-initial md:flex-wrap",
          size === "md" ? "rounded-xl" : "h-9 rounded-[11px] md:h-auto md:rounded-xl",
        )}
      >
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.current ? "page" : undefined}
            className={cn("flex h-11 flex-none items-center rounded-[9px] md:h-auto", FOCUS)}
          >
            <span
              className={cn(
                "flex items-center whitespace-nowrap",
                size === "md"
                  ? "h-[38px] rounded-[9px] px-3.5 text-[15px] md:h-8"
                  : "h-[30px] rounded-lg px-3 text-[13px] md:rounded-[9px] md:text-[15px]",
                item.current &&
                  "bg-primary font-semibold text-primary-foreground md:bg-card md:text-foreground",
              )}
            >
              {item.label}
            </span>
          </Link>
        ))}
      </div>
      {scroll ? <ScrollCurrentIntoView /> : null}
    </nav>
  );
}

export type SegmentedOption<T extends string> = { value: T; label: ReactNode };

/**
 * One choice from a few options as pressed pills (black when pressed).
 * Controlled: `value` and `onChange`; with `name` it also renders a hidden input so
 * the choice is in the form data. On the phone the options fill the width (`fill`).
 * Use it inside a client component; with react-hook-form wrap it in a `Controller`.
 */
export function SegmentedChoice<T extends string>({
  options,
  value,
  onChange,
  label,
  labelledBy,
  name,
  disabled,
  fill = true,
  className,
}: {
  options: SegmentedOption<T>[];
  value: T | null | undefined;
  onChange: (value: T) => void;
  label?: string;
  labelledBy?: string;
  name?: string;
  disabled?: boolean;
  fill?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      aria-labelledby={labelledBy}
      className={cn(
        "max-w-full gap-0.5 bg-track",
        fill
          ? "grid auto-cols-fr grid-flow-col rounded-[13px] px-[3px] md:inline-flex md:flex-wrap md:rounded-xl md:py-[3px]"
          : "inline-flex flex-wrap rounded-xl p-[3px] max-md:py-0",
        className,
      )}
    >
      {options.map((o) => {
        const pressed = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={pressed}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex h-11 min-w-0 items-center rounded-[10px] disabled:opacity-50 md:h-auto md:rounded-[9px]",
              FOCUS,
            )}
          >
            <span
              className={cn(
                "flex h-[38px] min-w-0 flex-1 items-center justify-center rounded-[10px] px-2 text-center text-[15px] leading-5 md:h-8 md:rounded-[9px] md:px-3",
                pressed && "bg-primary font-semibold text-primary-foreground",
              )}
            >
              {o.label}
            </span>
          </button>
        );
      })}
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
    </div>
  );
}
