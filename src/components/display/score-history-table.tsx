"use client";

import { Fragment } from "react";
import { TrendSparkline } from "@/components/charts/trend-sparkline";
import {
  CRITERION_GROUPS_SHOWN,
  deltaSaid,
  shortDate,
} from "@/components/kata/scoring-view";
import { Delta } from "@/components/ui/marks";
import { criteriaForGroup, type NumericCriterionKey } from "@/features/scoring/criteria";
import { useLocale, useMessages } from "@/i18n/client";
import type { ScoringCardRow } from "@/lib/queries/scoring";
import { cn } from "@/lib/utils";

/**
 * Every criterion (rows) across every assessment date (columns, newest first), with
 * each value's delta against the next older card (green up, red down) and, with two or
 * more cards, a sparkline per criterion. A white box that scrolls sideways when the
 * dates do not fit; the phone shows the criteria as rows instead (see the Kata tab).
 */
export type ScoreHistoryTableProps = {
  history: ScoringCardRow[]; // newest-first (see lib/queries/scoring)
  className?: string;
};

export function ScoreHistoryTable({ history, className }: ScoreHistoryTableProps) {
  const nl = useMessages();
  const locale = useLocale();
  const s = nl.scoring;
  if (history.length === 0) {
    return <p className="px-4 text-muted-foreground">{s.noCards}</p>;
  }
  const spark = history.length >= 2;
  const cols = history.length + (spark ? 2 : 1);

  const row = (key: NumericCriterionKey, strong?: boolean) => {
    const series = [...history].reverse().map((card) => card[key] as number);
    return (
      <tr key={key} className={cn("h-8 border-b border-hairline last:border-0", strong && "font-semibold")}>
        <th
          scope="row"
          className={cn("py-1.5 pr-2 pl-4 text-left whitespace-nowrap", strong ? "font-semibold" : "font-normal")}
        >
          {s.criteria[key]}
        </th>
        {spark ? (
          <td className="px-2">
            <TrendSparkline values={series} width={64} height={20} className="text-muted-foreground" />
          </td>
        ) : null}
        {history.map((card, i) => {
          const value = card[key] as number;
          const older = history[i + 1];
          const delta = older ? value - (older[key] as number) : 0;
          return (
            <td key={card.id} className="py-1.5 pl-2 text-right last:pr-4">
              <span className="inline-flex items-baseline justify-end gap-1.5">
                <span>{value}</span>
                <span className="w-[30px] text-left text-[13px]">
                  <Delta value={delta} label={deltaSaid(delta, nl)} />
                </span>
              </span>
            </td>
          );
        })}
      </tr>
    );
  };

  return (
    <div className={cn("overflow-x-auto rounded-[14px] bg-card", className)}>
      <table aria-label={s.tableLabel} className="w-full min-w-[380px] border-collapse tabular-nums">
        <thead>
          <tr className="h-9 border-b border-hairline text-[13px] leading-[18px] text-muted-foreground">
            <th scope="col" className="pr-2 pl-4 text-left font-normal">
              {s.criterion}
            </th>
            {spark ? (
              <th scope="col" className="w-20 px-2 text-left font-normal">
                <span className="sr-only">{nl.kata.trend}</span>
              </th>
            ) : null}
            {history.map((card) => (
              <th
                key={card.id}
                scope="col"
                className="w-[104px] pr-9 pl-2 text-right font-normal whitespace-nowrap last:pr-[52px]"
              >
                {shortDate(card.assessmentDate, locale)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CRITERION_GROUPS_SHOWN.map((group) => (
            <Fragment key={group}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={cols}
                  className="px-4 pt-2 pb-0.5 text-left text-[13px] leading-[18px] font-normal text-muted-foreground"
                >
                  {s.groups[group]}
                </th>
              </tr>
              {criteriaForGroup(group).map((c) => row(c.key))}
            </Fragment>
          ))}
          {row("overallImpression", true)}
        </tbody>
      </table>
    </div>
  );
}
