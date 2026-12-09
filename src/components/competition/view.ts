import { ENTRY_ROUNDS } from "@/features/competitions/schema";
import type { Messages } from "@/messages";

type Ui = Messages["competition"]["ui"];

/** Fill `{key}` placeholders in a message. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) =>
    key in vars ? String(vars[key]) : m,
  );
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function placeText(ui: Ui, placement: number | null | undefined): string {
  return placement != null ? fill(ui.place, { n: placement }) : ui.noPlace;
}

export function entriesCount(ui: Ui, n: number): string {
  return n === 0 ? ui.noEntriesYet : n === 1 ? ui.entriesOne : fill(ui.entriesMany, { n });
}

export type RoundView = {
  key: string;
  label: string;
  kata: string;
  result: "win" | "loss" | null;
};

/** The rounds an entry has a kata for, in round order, with display names. */
export function entryRounds(
  entry: Record<string, unknown>,
  roundLabels: Record<(typeof ENTRY_ROUNDS)[number]["labelKey"], string>,
  kataName: (id: string) => string,
): RoundView[] {
  const out: RoundView[] = [];
  for (const r of ENTRY_ROUNDS) {
    const id = entry[r.kata];
    if (typeof id !== "string" || !id) continue;
    const res = entry[r.result];
    out.push({
      key: r.kata,
      label: roundLabels[r.labelKey],
      kata: kataName(id),
      result: res === "win" || res === "loss" ? res : null,
    });
  }
  return out;
}

export const FEEDBACK_FIELDS = [
  "feedbackBefore",
  "feedbackPerformance",
  "feedbackImprovement",
  "feedbackLesson",
] as const;

export function feedbackStatus(ui: Ui, filled: number): string {
  if (filled >= FEEDBACK_FIELDS.length) return ui.feedbackComplete;
  if (filled === 0) return ui.feedbackNone;
  return fill(ui.feedbackPartial, { n: filled });
}

/**
 * A past competition's result for its list row: the best placement with the athlete's
 * name, then the next one (without the name when it is the same athlete) or a count.
 */
export function resultLines(
  ui: Ui,
  placements: { athleteId: string; firstName: string; place: number; category: string }[],
): [string, string | null] | null {
  const [first, second, ...rest] = placements;
  if (!first) return null;
  const line = (p: typeof first) => fill(ui.resultLine, { name: p.firstName, n: p.place, category: p.category });
  if (!second) return [line(first), null];
  const next =
    second.athleteId === first.athleteId
      ? fill(ui.resultLineSame, { n: second.place, category: second.category })
      : line(second);
  return [line(first), rest.length > 0 ? `${next} ${fill(ui.moreResults, { n: rest.length })}` : next];
}
