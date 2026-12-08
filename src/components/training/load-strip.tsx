"use client";

import { num, weekRange } from "@/components/training/session-view";
import { Group, List } from "@/components/ui/grouped-list";
import { fill } from "@/features/training/day-view";
import type { WeekVli } from "@/features/training/progress";
import { planWeekOf } from "@/features/training/week-view";
import { useLocale, useMessages } from "@/i18n/client";
import type { PlanRow } from "@/lib/queries/training";
import { cn } from "@/lib/utils";

const LABEL_ROOM = "11rem";

/** Bar width as a share of the row, leaving room for its label. */
function barWidth(value: number, max: number): string {
  const f = max > 0 ? Math.max(value / max, 0.02) : 0;
  return `calc((100% - ${LABEL_ROOM}) * ${f.toFixed(3)})`;
}

/**
 * Load per week (K7): the plan's target as an outlined bar, the logged load as a
 * black bar. The target is per kata per session and the load is the whole week, so
 * each kind of bar is scaled against its own largest value, never against the other.
 */
export function LoadStrip({
  weeks,
  weekStart,
  plan,
  className,
}: {
  weeks: WeekVli[];
  weekStart: string;
  plan: PlanRow | null;
  className?: string;
}) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const x = t.screen;
  const maxTarget = Math.max(0, ...weeks.map((w) => w.target?.targetLoad ?? 0));
  const maxLoad = Math.max(0, ...weeks.map((w) => w.total.load));

  return (
    <Group heading={x.loadHeading} as="h3" className={className}>
      <List>
        {weeks.map((w) => {
          const index = planWeekOf(plan, w.weekStart)?.index;
          const current = w.weekStart === weekStart;
          const actualI = w.total.intensity;
          const targetI = w.target?.targetIntensity;
          const intensity =
            actualI != null && targetI != null
              ? fill(x.intensityLine, { actual: num(actualI, locale), target: num(targetI, locale) })
              : actualI != null
                ? fill(x.intensityOnly, { n: num(actualI, locale) })
                : targetI != null
                  ? fill(x.targetIntensityOnly, { n: num(targetI, locale) })
                  : null;
          const meta = [current ? t.thisWeek : null, w.target?.character, intensity].filter(Boolean).join(", ");
          return (
            <li key={w.weekStart} className="flex flex-col gap-2 px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
                  {index ? (
                    <>
                      <strong className="font-semibold">{`${t.planWeek} ${index}`}</strong>, {weekRange(w.weekStart, locale, t)}
                    </>
                  ) : (
                    <span className={cn(current && "font-semibold")}>{weekRange(w.weekStart, locale, t)}</span>
                  )}
                </span>
                {meta ? (
                  <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">{meta}</span>
                ) : null}
              </div>
              <div className="flex flex-col gap-1">
                {w.target ? (
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="h-[22px] flex-none rounded-md shadow-[inset_0_0_0_2px_var(--foreground)]"
                      style={{ width: barWidth(w.target.targetLoad, maxTarget) }}
                    />
                    <span className="text-[13px] leading-[18px] tabular-nums">
                      {fill(x.target, { n: num(w.target.targetLoad, locale) })}
                    </span>
                  </span>
                ) : null}
                {w.total.load > 0 ? (
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="h-[22px] flex-none rounded-md bg-primary"
                      style={{ width: barWidth(w.total.load, maxLoad) }}
                    />
                    <span className="text-[13px] leading-[18px] font-semibold tabular-nums">
                      {fill(x.actual, { n: num(w.total.load, locale) })}
                    </span>
                  </span>
                ) : (
                  <span className="text-[13px] leading-[18px] text-muted-foreground">{x.noActual}</span>
                )}
              </div>
            </li>
          );
        })}
      </List>
      <p className="px-4 pt-2 text-[13px] leading-[18px] text-muted-foreground">{x.loadNote}</p>
    </Group>
  );
}
