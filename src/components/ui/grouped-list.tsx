import Link from "next/link";
import type { ReactNode } from "react";
import { FOCUS } from "@/components/ui/focus";
import { Chevron } from "@/components/ui/marks";
import { cn } from "@/lib/utils";

export type Tone = "surface" | "ground";

/** White radius-14 group on the ground; `tone="ground"` is the radius-12 ground box used inside a sheet. */
export function groupClass(tone: Tone = "surface", className?: string) {
  return cn(
    "flex flex-col overflow-hidden",
    tone === "surface" ? "rounded-[14px] bg-card" : "rounded-xl bg-ground",
    className,
  );
}

/** Muted 13/18 group heading. */
export const groupHeadingClass = "text-[13px] leading-[18px] font-normal text-muted-foreground";

/**
 * A group: muted heading over its content. `action` sits at the right of the
 * heading line (an underlined 13px link such as "Bewerken"). `flush` drops the
 * heading's 16px inset, for groups inside a side sheet.
 */
export function Group({
  heading,
  action,
  as: Tag = "h2",
  flush,
  id,
  children,
  className,
}: {
  heading?: ReactNode;
  action?: ReactNode;
  as?: "h2" | "h3";
  flush?: boolean;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={heading && id ? id : undefined} className={cn("flex flex-col", className)}>
      {heading || action ? (
        <div
          className={cn(
            "flex items-baseline justify-between gap-3 pb-1.5",
            !flush && "px-4",
          )}
        >
          {heading ? (
            <Tag id={id} className={groupHeadingClass}>
              {heading}
            </Tag>
          ) : (
            <span />
          )}
          {action ? <div className="flex-none text-[13px] leading-[18px]">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** The list inside a group: hairlines between rows. Children are `Row`s (each renders an `li`). */
export function List({
  tone,
  label,
  children,
  className,
}: {
  tone?: Tone;
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <ul aria-label={label} className={groupClass(tone, cn("divide-y divide-hairline", className))}>
      {children}
    </ul>
  );
}

/** A white (or ground) box for content that is not a list of rows. */
export function Surface({
  tone,
  as: Tag = "div",
  children,
  className,
}: {
  tone?: Tone;
  as?: "div" | "section" | "article";
  children: ReactNode;
  className?: string;
}) {
  return <Tag className={groupClass(tone, cn("px-4 py-3.5", className))}>{children}</Tag>;
}

/** New value in weight 600 with the old or planned value under it (13px muted). */
export function Changed({
  value,
  was,
  inverted,
  className,
}: {
  value: ReactNode;
  was?: ReactNode;
  /** On a black selected row from `md`. */
  inverted?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("flex flex-none flex-col items-end tabular-nums", className)}>
      <span className={cn(was != null && "font-semibold")}>{value}</span>
      {was != null ? (
        <span
          className={cn(
            "text-[13px] leading-[18px] font-normal text-muted-foreground",
            inverted && "md:text-primary-foreground",
          )}
        >
          {was}
        </span>
      ) : null}
    </span>
  );
}

type RowBase = {
  /** Primary text (17/22 on the phone, 15/20 from `md`). */
  label: ReactNode;
  /** Muted 13/18 line under the label. */
  secondary?: ReactNode;
  /** Left of the text: a `Mark`, `DoneBadge`, `NumberBadge`. */
  leading?: ReactNode;
  /** Right-hand value. With `was` it becomes a change-from-plan value (`Changed`). */
  value?: ReactNode;
  was?: ReactNode;
  /** Value colour: `muted` for counts and "Nog niet beoordeeld"; `strong` for weight 600. */
  valueTone?: "default" | "muted" | "strong";
  /** Anything else on the right, before the value (a `Meter`, a `Delta`). */
  trailing?: ReactNode;
  /** Extra lines under the main line (a note, a deviation), indented with the text. */
  children?: ReactNode;
  /** Black fill from `md` (the row whose detail fills the side sheet). Never drawn on the phone. */
  selected?: boolean;
  /** Defaults to true for links and buttons. */
  chevron?: boolean;
  className?: string;
  "aria-label"?: string;
};

type RowProps =
  | (RowBase & { href: string; onClick?: never })
  | (RowBase & { onClick: () => void; href?: never })
  | (RowBase & { href?: undefined; onClick?: undefined });

/**
 * One row of a `List`. A link with `href`, a button with `onClick`, static otherwise.
 * `onClick` only works from a client component.
 */
export function Row(props: RowProps) {
  const {
    label,
    secondary,
    leading,
    value,
    was,
    valueTone = "default",
    trailing,
    children,
    selected,
    className,
  } = props;
  const interactive = props.href != null || props.onClick != null;
  const chevron = props.chevron ?? interactive;
  const ariaCurrent = selected ? ("true" as const) : undefined;

  const body = (
    <>
      <span className="flex w-full items-center gap-3">
        {leading}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[17px] leading-[22px] break-words md:text-[15px] md:leading-5">
            {label}
          </span>
          {secondary ? (
            <span
              className={cn(
                "text-[13px] leading-[18px] text-muted-foreground",
                selected && "md:text-primary-foreground",
              )}
            >
              {secondary}
            </span>
          ) : null}
        </span>
        {trailing || value != null || chevron ? (
          <span className="flex max-w-[55%] flex-none items-center gap-2.5">
            {trailing}
            {value != null ? (
              was != null ? (
                <Changed
                  value={value}
                  was={was}
                  inverted={selected}
                  className="text-[17px] leading-[22px] md:text-[15px] md:leading-5"
                />
              ) : (
                <span
                  className={cn(
                    "min-w-0 text-right text-[15px] tabular-nums",
                    valueTone === "muted" && "text-muted-foreground",
                    valueTone === "strong" && "font-semibold",
                    selected && "md:text-primary-foreground",
                  )}
                >
                  {value}
                </span>
              )
            ) : null}
            {chevron ? <Chevron className={cn(selected && "md:text-primary-foreground")} /> : null}
          </span>
        ) : null}
      </span>
      {children ? (
        <span className={cn("flex w-full flex-col", leading && "pl-10")}>{children}</span>
      ) : null}
    </>
  );

  const cls = cn(
    "flex w-full flex-col justify-center gap-2 py-2 pr-3 pl-4 text-left md:py-2.5",
    secondary || was != null ? "min-h-[60px]" : "min-h-[52px] md:min-h-11",
    selected && "md:bg-primary md:text-primary-foreground",
    interactive && FOCUS,
    interactive && "focus-visible:-outline-offset-2",
    className,
  );

  return (
    <li>
      {props.href != null ? (
        <Link href={props.href} aria-current={ariaCurrent} aria-label={props["aria-label"]} className={cls}>
          {body}
        </Link>
      ) : props.onClick != null ? (
        <button
          type="button"
          onClick={props.onClick}
          aria-current={ariaCurrent}
          aria-label={props["aria-label"]}
          className={cls}
        >
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

/** A muted line as the last row of a `List` ("5 atleten hebben deze week geen trainingsplan."). */
export function ListNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <li className={cn("min-h-11 px-4 py-3 text-muted-foreground", className)}>{children}</li>
  );
}

/** Empty state: one muted line saying what is missing and what to do. */
export function EmptyLine({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("px-4 text-muted-foreground", className)}>{children}</p>;
}

/** Stat tile: 22/28 bold tabular value over a 13px muted label, on a radius-12 box. */
export function StatTile({
  value,
  label,
  tone = "ground",
  className,
}: {
  value: ReactNode;
  label: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-xl px-3 py-2.5",
        tone === "ground" ? "bg-ground" : "bg-card",
        className,
      )}
    >
      <span className="text-[22px] leading-7 font-bold tabular-nums">{value}</span>
      <span className="text-[13px] leading-[18px] text-muted-foreground">{label}</span>
    </div>
  );
}
