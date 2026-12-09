"use client";

import { type ReactNode, useState } from "react";
import { SheetClose, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  type DayPatch,
  donePatch,
  fill,
  repsPatch,
  repsUnit,
  shownReps,
  splitLabel,
  stepperLine,
} from "@/features/training/day-view";
import { isKataBlock } from "@/features/training/vli";
import { useMessages } from "@/i18n/client";
import type { BlockRow } from "@/lib/queries/training";
import { cn } from "@/lib/utils";

// Day flow colours the theme has no token for. Sheets render in a portal, so the
// root and every sheet carry the same variables.
export const DAY_VARS = "[--day-fill:#f2f2f7] [--day-muted:#5b5b60] [--day-done:#1a7f37]";
export const FOCUS =
  "outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-foreground";
const MUTED = "text-[15px] leading-5 text-(color:--day-muted)";

/** Leading cancel, centred title, trailing confirm. */
function SheetBar({
  leading,
  title,
  confirm,
  onConfirm,
}: {
  leading: string;
  title: string;
  confirm: string;
  onConfirm: () => void;
}) {
  return (
    <div className="grid h-11 grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-2">
      <SheetClose className={cn("h-11 justify-self-start text-[17px] whitespace-nowrap", FOCUS)}>
        {leading}
      </SheetClose>
      <SheetTitle className="truncate text-[17px]">{title}</SheetTitle>
      <button
        type="button"
        onClick={onConfirm}
        className={cn("flex h-11 items-center justify-self-end", FOCUS)}
      >
        <span className="flex h-9 items-center rounded-full bg-primary px-4 text-[17px] font-semibold text-primary-foreground">
          {confirm}
        </span>
      </button>
    </div>
  );
}

function Choice({
  pressed,
  className,
  ...props
}: { pressed?: boolean; className?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "rounded-xl text-center text-[17px]",
        pressed ? "bg-primary text-primary-foreground" : "bg-(--day-fill)",
        FOCUS,
        className,
      )}
      {...props}
    />
  );
}

/** One block's value: a reps stepper for a kata block, done / not done otherwise. */
export function BlockSheet({
  block: b,
  onConfirm,
}: {
  block: BlockRow;
  onConfirm: (p: DayPatch) => void;
}) {
  const t = useMessages().athlete.training;
  const kata = isKataBlock(b);
  const [value, setValue] = useState(shownReps(b));
  const [done, setDone] = useState(!b.skipped);
  const { name, detail } = splitLabel(b.label);
  const round = "size-16 rounded-full bg-(--day-fill) text-center text-[32px] leading-none";

  return (
    <>
      <SheetBar
        leading={t.day.cancel}
        title={kata ? (b.kataName ?? "") : name}
        confirm={t.day.confirm}
        onConfirm={() => onConfirm(kata ? repsPatch(b, value) : donePatch(b, done))}
      />
      {kata ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col items-center gap-2 pt-2">
            <SheetDescription className={MUTED}>
              {fill(t.day.repsUnit, { per: repsUnit(b, t) })}
            </SheetDescription>
            <div className="flex items-center gap-5">
              <button
                type="button"
                aria-label={t.day.oneLess}
                onClick={() => setValue((v) => Math.max(0, v - 1))}
                className={cn(round, FOCUS)}
              >
                −
              </button>
              <output
                aria-live="polite"
                className="w-24 text-center text-[64px] leading-[72px] font-bold tabular-nums"
              >
                {value}
              </output>
              <button
                type="button"
                aria-label={t.day.oneMore}
                onClick={() => setValue((v) => Math.min(99, v + 1))}
                className={cn(round, FOCUS)}
              >
                +
              </button>
            </div>
            <p className={MUTED}>{stepperLine(b, value, t)}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Choice className="h-12" onClick={() => setValue(0)}>
              {t.day.notDone}
            </Choice>
            <Choice className="h-12" onClick={() => setValue(b.reps ?? 0)}>
              {t.day.asPlanned}
            </Choice>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pt-2">
          <SheetDescription className={cn(MUTED, "text-center")}>
            {[detail, b.minutes == null ? null : fill(t.day.minutes, { n: b.minutes })]
              .filter((x) => x != null)
              .join(", ")}
          </SheetDescription>
          <div className="grid grid-cols-2 gap-2">
            <Choice className="h-14 font-semibold" pressed={!done} onClick={() => setDone(false)}>
              {t.day.notDone}
            </Choice>
            <Choice className="h-14 font-semibold" pressed={done} onClick={() => setDone(true)}>
              {t.done}
            </Choice>
          </div>
        </div>
      )}
    </>
  );
}

/** Athlete notes: right after finishing (`first`) or reopened from the logged day. */
export function NotesSheet({
  first,
  reps,
  value,
  onSave,
}: {
  first: boolean;
  reps: number;
  value: string;
  onSave: (text: string) => void;
}) {
  const t = useMessages().athlete.training;
  const [draft, setDraft] = useState(value);
  return (
    <>
      <SheetBar
        leading={first ? t.day.noNote : t.day.cancel}
        title={first ? t.saved : t.day.notesTitle}
        confirm={t.day.keep}
        onConfirm={() => onSave(draft)}
      />
      <SheetDescription className={MUTED}>
        {first
          ? `${reps > 0 ? `${fill(t.day.repsLogged, { n: reps })} ` : ""}${t.day.coachSeesIt}`
          : t.day.notesLine}
      </SheetDescription>
      <label htmlFor="day-notes" className="text-[17px] font-semibold">
        {t.day.howDidItGo}
      </label>
      <textarea
        id="day-notes"
        rows={4}
        maxLength={2000}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={t.day.notesPlaceholder}
        className={cn(
          "w-full resize-none rounded-xl bg-(--day-fill) p-3 text-[17px] leading-[22px] placeholder:text-(color:--day-muted)",
          FOCUS,
        )}
      />
    </>
  );
}
