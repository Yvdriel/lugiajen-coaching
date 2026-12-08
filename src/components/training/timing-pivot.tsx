"use client";

import { useActionState, useState } from "react";
import { PrimaryButton } from "@/components/ui/actions";
import { ErrorLine, FieldRow, Fields, StatusLine } from "@/components/ui/form-rows";
import { FOCUS } from "@/components/ui/focus";
import { Group } from "@/components/ui/grouped-list";
import { Stepper } from "@/components/ui/stepper";
import { saveTimings, type TrainingFormState } from "@/features/training/actions";
import { fill } from "@/features/training/day-view";
import { SPLIT_SIZE, type Split } from "@/features/training/vli";
import { useMessages } from "@/i18n/client";
import type { TimingRow } from "@/lib/queries/training";
import { cn } from "@/lib/utils";

type T = ReturnType<typeof useMessages>["athlete"]["training"];

export type TimingKata = { kataId: string; kataName: string; splits: Split[] };
export type TimingKey = { kataId: string; split: Split };
type Cell = { seconds: number; isDefault: boolean } | null;

export const keyOf = (k: TimingKey) => `${k.kataId}:${k.split}`;

/** Seconds per section of one kata under one split: the athlete's own, else the default. */
export function timingCells(timings: TimingRow[], kataId: string, split: Split): Cell[] {
  const rows = timings.filter((r) => r.kataId === kataId && r.split === split);
  return Array.from({ length: SPLIT_SIZE[split] }, (_, i) => {
    const own = rows.find((r) => !r.isDefault && r.sectionIndex === i + 1);
    const def = rows.find((r) => r.isDefault && r.sectionIndex === i + 1);
    return own ? { seconds: own.seconds, isDefault: false } : def ? { seconds: def.seconds, isDefault: true } : null;
  });
}

export function splitLabel(split: Split, t: T): string {
  return split === "full" ? t.day.fullKata : `1/${SPLIT_SIZE[split]}`;
}

function totalOf(cells: (number | null)[], t: T): { text: string; whole: boolean } {
  const filled = cells.filter((c): c is number => c != null);
  if (filled.length === 0) return { text: t.screen.noTimings, whole: false };
  if (filled.length < cells.length) return { text: t.screen.incomplete, whole: false };
  return { text: fill(t.screen.seconds, { n: filled.reduce((a, b) => a + b, 0) }), whole: true };
}

const COLUMNS = "grid grid-cols-[minmax(120px,1.5fr)_72px_repeat(4,minmax(40px,1fr))_minmax(max-content,1.2fr)] items-center gap-x-2";

/**
 * Section timings (K7): one row per kata and split. Desktop: a table with a column
 * per section; phone: name, split and seconds on two lines with the total right.
 * The coach picks a row to edit it in the side sheet; the athlete only reads.
 */
export function TimingList({
  repertoire,
  timings,
  selected,
  onPick,
}: {
  repertoire: TimingKata[];
  timings: TimingRow[];
  selected: string | null;
  onPick?: (key: TimingKey) => void;
}) {
  const t = useMessages().athlete.training;
  const x = t.screen;
  const rows = repertoire.flatMap((k) => k.splits.map((split) => ({ ...k, split })));

  return (
    <Group heading={x.timingsHeading} as="h3">
      <div className="overflow-hidden rounded-[14px] bg-card">
        <div className="md:overflow-x-auto">
          <ul className="flex flex-col divide-y divide-hairline md:min-w-[560px]">
            <li
              aria-hidden
              className={cn(COLUMNS, "h-9 px-4 text-[13px] leading-[18px] text-muted-foreground max-md:hidden")}
            >
              <span>{x.kataColumn}</span>
              <span>{x.splitColumn}</span>
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className="text-right">
                  {fill(x.sectionColumn, { n })}
                </span>
              ))}
              <span className="text-right">{x.total}</span>
            </li>
            {rows.map((r) => {
              const key = keyOf(r);
              const on = key === selected;
              const cells = timingCells(timings, r.kataId, r.split);
              const total = totalOf(cells.map((c) => c?.seconds ?? null), t);
              const split = splitLabel(r.split, t);
              const cell = (c: Cell) => (
                <span className={cn(c?.isDefault && "text-muted-foreground", c?.isDefault && on && "md:text-primary-foreground")}>
                  {c ? c.seconds : ""}
                </span>
              );
              const body = (
                <>
                  <span className={cn(COLUMNS, "min-h-11 w-full max-md:hidden")}>
                    <span className="break-words">{r.kataName}</span>
                    <span className={cn("text-[13px] leading-[18px]", on ? "text-primary-foreground" : "text-muted-foreground")}>
                      {split}
                    </span>
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className="text-right">
                        {i < cells.length ? cell(cells[i]) : null}
                      </span>
                    ))}
                    <span
                      className={cn(
                        "text-right",
                        total.whole ? "font-semibold" : on ? "text-primary-foreground" : "text-muted-foreground",
                      )}
                    >
                      {total.text}
                    </span>
                  </span>
                  <span className="flex min-h-[52px] w-full items-center justify-between gap-3 md:hidden">
                    <span className="flex min-w-0 flex-col">
                      <span className="text-[17px] leading-[22px]">{r.kataName}</span>
                      <span className="text-[13px] leading-[18px] text-muted-foreground">
                        {[split, ...cells.map((c) => (c ? String(c.seconds) : ""))].filter(Boolean).join(", ")}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "flex-none text-[17px] leading-[22px]",
                        total.whole ? "font-semibold" : "text-muted-foreground",
                      )}
                    >
                      {total.text}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={key} className="tabular-nums">
                  {onPick ? (
                    <button
                      type="button"
                      onClick={() => onPick(r)}
                      aria-current={on ? "true" : undefined}
                      aria-label={fill(x.timingRowAria, { kata: r.kataName, split, total: total.text })}
                      className={cn(
                        "flex w-full px-4 py-1 text-left max-md:pr-3",
                        on && "md:bg-primary md:text-primary-foreground",
                        FOCUS,
                        "focus-visible:-outline-offset-2",
                      )}
                    >
                      {body}
                    </button>
                  ) : (
                    <div className="flex w-full px-4 py-1">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p className="px-4 pt-2 text-[13px] leading-[18px] text-muted-foreground">
        {onPick ? `${x.pickToEdit} ${x.defaultsNote}` : x.defaultsNote}
      </p>
    </Group>
  );
}

const INIT: TrainingFormState = { ok: false };

/** The coach's editor for one kata and split: a stepper per section, saved with `saveTimings`. */
export function TimingEditor({
  athleteId,
  kata,
  split,
  timings,
}: {
  athleteId: string;
  kata: TimingKata;
  split: Split;
  timings: TimingRow[];
}) {
  const t = useMessages().athlete.training;
  const x = t.screen;
  const cells = timingCells(timings, kata.kataId, split);
  const own = cells.map((c) => (c && !c.isDefault ? c.seconds : null));
  const [draft, setDraft] = useState<(number | null)[]>(own);
  const [state, formAction, pending] = useActionState(saveTimings, INIT);
  const dirty = draft.some((v, i) => v !== own[i]);
  const shown = draft.map((v, i) => v ?? cells[i]?.seconds ?? null);
  const total = totalOf(shown, t);
  const sum = shown.reduce<number>((a, b) => a + (b ?? 0), 0);
  const formId = `timings-${kata.kataId}-${split}`;

  return (
    <form id={formId} action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="athleteId" value={athleteId} />
      <input type="hidden" name="kataId" value={kata.kataId} />
      <Group heading={x.secondsPerSection} as="h3" flush>
        <Fields tone="ground">
          {draft.map((v, i) => {
            const n = i + 1;
            const c = cells[i];
            const changed = v !== own[i];
            const hint = changed
              ? own[i] == null
                ? x.wasEmpty
                : fill(x.was, { n: own[i]! })
              : v == null && c?.isDefault
                ? fill(x.standard, { n: c.seconds })
                : undefined;
            return (
              <FieldRow
                key={n}
                label={fill(x.sectionColumn, { n })}
                labelId={`${formId}-${n}`}
                hint={hint}
                control="auto"
                className="pl-3"
              >
                <Stepper
                  labelledBy={`${formId}-${n}`}
                  name={`s:${split}:${n}`}
                  value={v}
                  onChange={(next) => setDraft(draft.map((d, j) => (j === i ? next : d)))}
                  min={1}
                  max={600}
                  start={c?.seconds ?? 10}
                  emptyLabel={x.none}
                  format={(s) => fill(x.seconds, { n: s })}
                  emphasis={changed}
                  decrementLabel={fill(x.shorter, { n, kata: kata.kataName })}
                  incrementLabel={fill(x.longer, { n, kata: kata.kataName })}
                  tone="surface"
                />
              </FieldRow>
            );
          })}
          <div className="flex min-h-14 items-center justify-between gap-3 px-3 py-2">
            <span className="font-semibold">{x.total}</span>
            <span className="flex flex-col items-end tabular-nums">
              <span className="font-semibold">{total.whole ? total.text : sum > 0 ? fill(x.seconds, { n: sum }) : total.text}</span>
              <span className="text-[13px] leading-[18px] text-muted-foreground">
                {total.whole
                  ? sum >= 60
                    ? fill(x.minSec, { m: Math.floor(sum / 60), s: sum % 60 })
                    : x.underMinute
                  : sum > 0
                    ? x.notAllFilled
                    : x.fillAll}
              </span>
            </span>
          </div>
        </Fields>
      </Group>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-end md:gap-3">
        <StatusLine className="md:mr-auto">{dirty ? x.unsaved : state.ok ? t.saved : null}</StatusLine>
        <ErrorLine alert>{state.message}</ErrorLine>
        <PrimaryButton disabled={pending || !dirty}>{t.save}</PrimaryButton>
      </div>
    </form>
  );
}
