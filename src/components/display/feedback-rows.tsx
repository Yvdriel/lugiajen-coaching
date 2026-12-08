import type { ReactNode } from "react";
import { Mark, type MarkKind } from "@/components/ui/marks";
import {
  currentSeason,
  type FormType,
  maxMeetingNumber,
} from "@/features/feedback/form-type";
import { cn } from "@/lib/utils";

/** Pure view helpers shared by the gesprek list, detail and check. Server-friendly. */

export type Claim = "done" | "partly" | "not_done";

/** Done is the green tick, partly the ink dot, not done the muted dash. */
export const CLAIM_MARK: Record<Claim, MarkKind> = {
  done: "tick",
  partly: "dot",
  not_done: "dash",
};

/** Text or null when empty, so rows without an answer drop out. */
export function filled(value: string | null | undefined): string | null {
  return value != null && value.trim() !== "" ? value : null;
}

/** "Gesprek 2, 25 juni 2026": the long date used in titles. */
export const LONG_DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "long",
  year: "numeric",
};

/** "2 december": the short date used inside sentences. */
export const SHORT_DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "long",
};

/**
 * One answer inside a `List`: the question as a muted line above the text. Answers are
 * long and multi-line, so this is not a `Row` (label left, value right).
 */
export function AnswerRow({
  label,
  children,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <li className={cn("flex flex-col gap-0.5 px-4 py-2.5", className)}>
      <span className="text-[13px] leading-[18px] text-muted-foreground">{label}</span>
      <span className="text-[17px] leading-[22px] break-words whitespace-pre-wrap md:text-[15px] md:leading-5">
        {children}
      </span>
    </li>
  );
}

/** The athlete's own claim on a goal or action: mark, the word in 600, the quoted reason. */
export function ClaimLine({
  claim,
  word,
  reason,
}: {
  claim: Claim;
  word: string;
  reason?: string | null;
}) {
  return (
    <>
      <span className="mt-1 flex items-center gap-1.5">
        <Mark kind={CLAIM_MARK[claim]} />
        <span className="text-[15px] leading-5 font-semibold">{word}</span>
      </span>
      {filled(reason) ? (
        <span className="text-[15px] leading-5 whitespace-pre-wrap text-muted-foreground">
          “{reason}”
        </span>
      ) : null}
    </>
  );
}

/**
 * The number the next gesprek of this season gets ("Gesprek 3 voorbereiden"), or null
 * when the season's last number for the template is already taken.
 */
export function nextMeetingNumber(
  items: { meetingNumber: number; season: string }[],
  formType: FormType,
): number | null {
  const season = currentSeason();
  const last = Math.max(
    0,
    ...items.filter((it) => it.season === season).map((it) => it.meetingNumber),
  );
  return last + 1 <= maxMeetingNumber(formType) ? last + 1 : null;
}
