"use client";

import Link from "next/link";
import { type ReactNode, useRef, useState } from "react";
import { ScoreRadarChart } from "@/components/charts/score-radar-chart";
import { ScoreTrendChart } from "@/components/charts/score-trend-chart";
import { primaryClass } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { FieldSelect } from "@/components/ui/form-rows";
import { Group, groupClass, Surface, type Tone } from "@/components/ui/grouped-list";
import { Chevron, Delta } from "@/components/ui/marks";
import { SegmentedChoice } from "@/components/ui/segmented";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { SheetBar } from "@/components/ui/side-sheet";
import { criteriaForGroup, type InputCriterionKey } from "@/features/scoring/criteria";
import { useLocale, useMessages } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import type { ScoringCardRow } from "@/lib/queries/scoring";
import { cn } from "@/lib/utils";
import type { Locale, Messages } from "@/messages";

/** Fills `{name}` style holes in a message. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (hole, key: string) =>
    key in vars ? String(vars[key]) : hole,
  );
}

// Assessment dates are date-only strings: read them in UTC so server and phone agree.
export function shortDate(d: string, locale: Locale) {
  return formatDate(d, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export function longDate(d: string, locale: Locale) {
  return formatDate(d, locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
export function dayDate(d: string, locale: Locale) {
  return formatDate(d, locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Free text written one point per line, as a list of points. */
export function lines(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
}

/** Aria text for a change against last time ("2 hoger dan de vorige keer"). */
export function deltaSaid(delta: number, nl: Messages): string | undefined {
  if (delta > 0) return fill(nl.kata.higher, { n: delta });
  if (delta < 0) return fill(nl.kata.lower, { n: Math.abs(delta) });
  return undefined;
}

export const CRITERION_GROUPS_SHOWN = ["technical", "athletic"] as const;

/**
 * Pick one of the cards (newest first). Up to three dates are a segmented control;
 * more become a select, so the control never wraps on a phone.
 */
export function CardSwitch({
  history,
  index,
  onChange,
  tone = "ground",
}: {
  history: ScoringCardRow[];
  index: number;
  onChange: (index: number) => void;
  /** Fill of the select used for more than three cards: ground in a sheet, surface on the page. */
  tone?: Tone;
}) {
  const nl = useMessages();
  const locale = useLocale();
  if (history.length > 3) {
    return (
      <FieldSelect
        tone={tone}
        aria-label={nl.scoring.pickCard}
        value={String(index)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="self-start md:max-w-[220px]"
      >
        {history.map((card, i) => (
          <option key={card.id} value={i}>
            {shortDate(card.assessmentDate, locale)}
          </option>
        ))}
      </FieldSelect>
    );
  }
  return (
    <SegmentedChoice
      label={nl.scoring.pickCard}
      fill={false}
      className="self-start [&_span]:tabular-nums"
      options={history.map((card, i) => ({
        value: String(i),
        label: shortDate(card.assessmentDate, locale),
      }))}
      value={String(index)}
      onChange={(v) => onChange(Number(v))}
    />
  );
}

/** "Laatste beoordeling, vrijdag 4 december 2026" under the switch. */
export function CardWhen({ history, index, className }: { history: ScoringCardRow[]; index: number; className?: string }) {
  const nl = useMessages();
  const locale = useLocale();
  const card = history[index];
  if (!card) return null;
  return (
    <p className={cn("text-muted-foreground", className)}>
      {fill(index === 0 ? nl.scoring.latestOn : nl.scoring.earlierOn, {
        date: dayDate(card.assessmentDate, locale),
      })}
    </p>
  );
}

/** The 0 to 100 bar behind a score. */
function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <span aria-hidden className={cn("flex overflow-hidden rounded-full bg-hairline", className)}>
      <span
        className="rounded-full bg-primary"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </span>
  );
}

/**
 * The overall impression of one card against the card before it: big value, delta,
 * "was N op datum". `children` go under it inside the same white box (the phone's
 * strengths row). With two or more cards the trend of the overall impression follows.
 */
export function OverallSummary({
  history,
  index,
  children,
}: {
  history: ScoringCardRow[];
  index: number;
  children?: ReactNode;
}) {
  const nl = useMessages();
  const locale = useLocale();
  const card = history[index];
  if (!card) return null;
  const older = history[index + 1] ?? null;
  const delta = older ? card.overallImpression - older.overallImpression : 0;
  return (
    <div className={groupClass("surface", "divide-y divide-hairline")}>
      <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5">
        <span className="flex min-w-0 flex-col">
          <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
            {nl.scoring.criteria.overallImpression}
          </span>
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            {nl.scoring.overallHint}
          </span>
        </span>
        <span className="flex flex-none flex-col items-end tabular-nums">
          <span className="flex items-baseline gap-2">
            <span className="text-[22px] leading-7 font-bold">{card.overallImpression}</span>
            <Delta value={delta} label={deltaSaid(delta, nl)} className="text-[13px]" />
          </span>
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            {older
              ? fill(nl.scoring.wasOn, {
                  n: older.overallImpression,
                  date: shortDate(older.assessmentDate, locale),
                })
              : nl.scoring.firstCard}
          </span>
        </span>
      </div>
      {children}
      {history.length >= 2 ? (
        <div className="px-4 py-3">
          <p className="pb-1 text-[13px] leading-[18px] text-muted-foreground">
            {nl.scoring.charts.trend}
          </p>
          <ScoreTrendChart history={history} className="aspect-auto h-28" />
        </div>
      ) : null}
    </div>
  );
}

/**
 * One group per criterion family: label, bar, value (600 when it changed), delta
 * against the card before; on the phone the previous value sits under the value.
 */
export function CriteriaBars({ history, index }: { history: ScoringCardRow[]; index: number }) {
  const nl = useMessages();
  const card = history[index];
  if (!card) return null;
  const older = history[index + 1] ?? null;
  return (
    <>
      {CRITERION_GROUPS_SHOWN.map((group) => (
        <Group key={group} heading={nl.scoring.groups[group]} as="h3">
          <ul className={groupClass("surface", "divide-y divide-hairline")}>
            {criteriaForGroup(group).map((c) => {
              const key = c.key as InputCriterionKey;
              const value = card[key];
              const before = older ? older[key] : null;
              const delta = before == null ? 0 : value - before;
              return (
                <li key={key} className="flex min-h-[52px] items-center gap-3 px-4 py-1.5 md:min-h-11 md:py-2">
                  <span className="flex min-w-0 flex-1 flex-col gap-[5px] md:flex-row md:items-center md:gap-3">
                    <span className="text-[17px] leading-[22px] md:w-[148px] md:flex-none md:text-[15px] md:leading-5">
                      {nl.scoring.criteria[key]}
                    </span>
                    <Bar value={value} className="h-1 md:h-1.5 md:min-w-20 md:flex-1" />
                  </span>
                  <span className="flex flex-none items-start gap-1.5 tabular-nums md:items-center">
                    <span className="flex flex-col items-end">
                      <span
                        className={cn(
                          "text-[17px] leading-[22px] md:w-7 md:text-right md:text-[15px] md:leading-5",
                          delta !== 0 && "font-semibold",
                        )}
                      >
                        {value}
                      </span>
                      {before != null ? (
                        <span className="text-[13px] leading-[18px] text-muted-foreground md:hidden">
                          {fill(nl.scoring.was, { n: before })}
                        </span>
                      ) : null}
                    </span>
                    <span className="w-[30px] text-[13px] leading-[22px] md:leading-5">
                      <Delta value={delta} label={deltaSaid(delta, nl)} />
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Group>
      ))}
    </>
  );
}

function PointList({
  points,
  numbered,
  tone,
}: {
  points: string[];
  numbered?: boolean;
  tone: Tone;
}) {
  return (
    <ul className={groupClass(tone, "divide-y divide-hairline")}>
      {points.map((p, i) => (
        <li
          key={`${i}-${p}`}
          className={cn(
            "flex min-h-11 items-start gap-2 py-[11px] text-[17px] leading-[22px] md:min-h-10 md:py-2.5 md:text-[15px] md:leading-5",
            tone === "ground" ? "px-3" : "px-4",
          )}
        >
          {numbered ? (
            <span aria-hidden className="w-[18px] flex-none text-muted-foreground tabular-nums">
              {i + 1}
            </span>
          ) : null}
          <span className="min-w-0 break-words">{p}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * What was written on one card: strengths, numbered improvements and, for the coach,
 * the kata-specific and coach notes. `tone="ground"` (default) as inside a sheet;
 * `surface` for white boxes on the page.
 */
export function CardNotes({
  card,
  mode,
  tone = "ground",
  className,
}: {
  card: ScoringCardRow;
  mode: "coach" | "public";
  tone?: Tone;
  className?: string;
}) {
  const nl = useMessages();
  const s = nl.scoring;
  const inSheet = tone === "ground";
  const strengths = lines(card.strengths);
  const improvements = lines(card.priorityImprovements);
  const extra =
    mode === "coach"
      ? ([
          ["kataSpecificNotes", card.kataSpecificNotes],
          ["coachNotes", card.coachNotes],
        ] as const)
      : [];
  const empty = (text: string) => (
    <p className={cn("text-muted-foreground", !inSheet && "px-4")}>{text}</p>
  );
  return (
    <div className={cn("flex flex-col", inSheet ? "gap-4 md:gap-5" : "gap-3.5 md:gap-6", className)}>
      <Group heading={s.textFields.strengths} as="h3" flush={inSheet}>
        {strengths.length > 0 ? <PointList points={strengths} tone={tone} /> : empty(s.noStrengths)}
      </Group>
      <Group
        heading={
          improvements.length > 0
            ? `${s.textFields.priorityImprovements}, ${improvements.length}`
            : s.textFields.priorityImprovements
        }
        as="h3"
        flush={inSheet}
      >
        {improvements.length > 0 ? (
          <PointList points={improvements} numbered tone={tone} />
        ) : (
          empty(s.noImprovements)
        )}
      </Group>
      {extra.map(([key, text]) =>
        text ? (
          <Group key={key} heading={s.textFields[key]} as="h3" flush={inSheet}>
            <p
              className={cn(
                groupClass(tone, "whitespace-pre-wrap"),
                inSheet ? "px-3 py-2.5" : "px-4 py-3",
              )}
            >
              {text}
            </p>
          </Group>
        ) : null,
      )}
    </div>
  );
}

function countLine(n: number, forms: { zero: string; one: string; many: string }) {
  return n === 0 ? forms.zero : n === 1 ? forms.one : fill(forms.many, { n });
}

/**
 * Phone only: the white-box row "Sterke punten en verbeterpunten" that opens a bottom
 * sheet with the card switch, what was written and, for the coach, the black button.
 */
export function WrittenRow({
  history,
  index,
  onIndex,
  title,
  mode,
  newCardHref,
}: {
  history: ScoringCardRow[];
  index: number;
  onIndex: (index: number) => void;
  title: ReactNode;
  mode: "coach" | "public";
  newCardHref?: string;
}) {
  const nl = useMessages();
  const s = nl.scoring;
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(index);
  const done = useRef(false);
  const card = history[index];
  if (!card) return null;
  const summary = `${countLine(lines(card.strengths).length, s.strengthsCount)}, ${countLine(
    lines(card.priorityImprovements).length,
    s.improvementsCount,
  )}`;

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => {
          setFrom(index);
          setOpen(true);
        }}
        className={cn(
          "flex min-h-[60px] w-full items-center justify-between gap-3 py-2 pr-3 pl-4 text-left focus-visible:-outline-offset-2",
          FOCUS,
        )}
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-[17px] leading-[22px]">{s.writtenRow}</span>
          <span className="text-[13px] leading-[18px] text-muted-foreground">{summary}</span>
        </span>
        <Chevron />
      </button>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          // Annuleer and a tap outside go back to the card that was shown; Klaar keeps the pick.
          if (!next && !done.current) onIndex(from);
          done.current = false;
          setOpen(next);
        }}
      >
        <SheetContent className="max-h-[92dvh] overflow-hidden px-4 text-[15px] leading-5">
          <SheetBar
            cancelLabel={nl.common.cancel}
            title={title}
            doneLabel={nl.kata.done}
            onDone={() => {
              done.current = true;
            }}
          />
          <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-1">
            <div className="flex flex-col gap-1.5">
              <CardSwitch history={history} index={index} onChange={onIndex} />
              <CardWhen history={history} index={index} />
            </div>
            <CardNotes card={card} mode={mode} />
          </div>
          {newCardHref ? (
            <Link href={newCardHref} className={primaryClass("block")}>
              {s.newCard}
            </Link>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

/**
 * The history of one kata in the main column: card switch (phone, or desktop when no
 * side sheet holds it), the overall impression, the criteria of the picked card, on
 * desktop the written part when no side sheet shows it, and the table of every card.
 */
export function ScoringBody({
  history,
  index,
  onIndex,
  kataName,
  mode,
  newCardHref,
  sheetHoldsCard,
  table,
}: {
  history: ScoringCardRow[];
  index: number;
  onIndex: (index: number) => void;
  kataName?: string;
  mode: "coach" | "public";
  newCardHref?: string;
  /** From `md` a side sheet shows the card switch and what was written. */
  sheetHoldsCard: boolean;
  table: ReactNode;
}) {
  const nl = useMessages();
  const locale = useLocale();
  const s = nl.scoring;
  const card = history[index];
  if (!card) return null;
  const older = history[index + 1] ?? null;
  const date = longDate(card.assessmentDate, locale);
  const heading = kataName
    ? fill(s.assessedOn, { name: kataName, date })
    : fill(s.assessedOnShort, { date });

  return (
    <>
      <Group
        heading={
          sheetHoldsCard ? (
            fill(s.allCards, { n: history.length })
          ) : (
            <>
              <span className="md:hidden">{fill(s.allCards, { n: history.length })}</span>
              <span className="max-md:hidden">{s.pickCard}</span>
            </>
          )
        }
        as="h3"
        className={cn(sheetHoldsCard && "md:hidden")}
      >
        <div className="flex flex-col gap-1.5 md:px-4">
          <CardSwitch history={history} index={index} onChange={onIndex} tone="surface" />
          <CardWhen history={history} index={index} className="px-4 text-[13px] leading-[18px] md:px-0 md:text-[15px] md:leading-5" />
        </div>
      </Group>
      <Group heading={<span className="max-md:hidden">{heading}</span>} as="h3">
        <OverallSummary history={history} index={index}>
          <WrittenRow
            history={history}
            index={index}
            onIndex={onIndex}
            title={kataName ?? s.writtenRow}
            mode={mode}
            newCardHref={newCardHref}
          />
        </OverallSummary>
      </Group>
      <Group heading={s.charts.profile} as="h3">
        <Surface className="gap-1">
          <ScoreRadarChart card={card} previous={older} />
          {older ? (
            <p className="text-center text-[13px] leading-[18px] text-muted-foreground">
              {fill(s.charts.radarLegend, { date: shortDate(older.assessmentDate, locale) })}
            </p>
          ) : null}
        </Surface>
      </Group>
      <CriteriaBars history={history} index={index} />
      {sheetHoldsCard ? null : (
        <CardNotes card={card} mode={mode} tone="surface" className="max-md:hidden" />
      )}
      <Group heading={fill(s.allCards, { n: history.length })} as="h3" className="max-md:hidden">
        {table}
      </Group>
    </>
  );
}

/** The empty state of a kata without cards, with the hint to create one for the coach. */
export function NoCards({ mode, className }: { mode: "coach" | "public"; className?: string }) {
  const nl = useMessages();
  return (
    <Surface className={cn("text-[17px] leading-[22px] text-muted-foreground md:text-[15px] md:leading-5", className)}>
      {mode === "coach" ? `${nl.scoring.noCards} ${nl.scoring.createFirst}` : nl.scoring.noCards}
    </Surface>
  );
}
