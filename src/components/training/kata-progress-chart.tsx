"use client";

import { Bar, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { day, num } from "@/components/training/session-view";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { EmptyLine, Group, List } from "@/components/ui/grouped-list";
import type { SessionWithVli } from "@/features/training/context";
import { fill, sessionStatus } from "@/features/training/day-view";
import type { KataProgressData } from "@/features/training/page-data";
import { blockVolume, isKataBlock, weekStartOf } from "@/features/training/vli";
import { useLocale, useMessages } from "@/i18n/client";
import { formatDate } from "@/i18n/format";

type T = ReturnType<typeof useMessages>["athlete"]["training"];

/** Planned reps per kata over the week's sessions that are not skipped, largest first. */
export function plannedVolumePerKata(
  sessions: SessionWithVli[],
): { kataId: string; kataName: string; volume: number }[] {
  const out = new Map<
    string,
    { kataId: string; kataName: string; volume: number }
  >();
  for (const s of sessions) {
    if (sessionStatus(s) === "skipped") continue;
    for (const b of s.blocks) {
      if (!isKataBlock(b) || !b.kataId) continue;
      const row = out.get(b.kataId) ?? {
        kataId: b.kataId,
        kataName: b.kataName ?? "",
        volume: 0,
      };
      row.volume += blockVolume({ ...b, actualReps: null, actualRounds: null, skipped: false });
      out.set(b.kataId, row);
    }
  }
  return [...out.values()].sort((a, b) => b.volume - a.volume);
}

function scoreLine(kata: KataProgressData | undefined, t: T): string {
  const cards = kata?.cards ?? [];
  const last = cards[cards.length - 1];
  const prev = cards[cards.length - 2];
  if (!last) return t.screen.notScored;
  return prev
    ? fill(t.screen.scoreWas, {
        score: last.overallImpression,
        prev: prev.overallImpression,
      })
    : fill(t.screen.scoreOnly, { score: last.overallImpression });
}

/** Volume per kata in the shown week (K7), each with its latest scoring-card score. */
export function KataVolumeList({
  sessions,
  kata,
  weekStart,
  className,
}: {
  sessions: SessionWithVli[];
  kata: KataProgressData[];
  weekStart: string;
  className?: string;
}) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const rows = plannedVolumePerKata(sessions);
  const total = rows.reduce((n, r) => n + r.volume, 0);
  const max = Math.max(0, ...rows.map((r) => r.volume));
  const byId = new Map(kata.map((k) => [k.kataId, k]));

  return (
    <Group
      as="h3"
      className={className}
      heading={fill(t.screen.volumeHeading, {
        date: day(weekStart, locale, { day: "numeric", month: "long" }),
        n: total,
      })}
    >
      {rows.length === 0 ? (
        <EmptyLine>{t.screen.noVolume}</EmptyLine>
      ) : (
        <>
          <List>
            {rows.map((r) => (
              <li
                key={r.kataId}
                className="grid min-h-[52px] grid-cols-[148px_minmax(0,1fr)] items-center gap-3 px-4 py-1.5 md:min-h-14 md:grid-cols-[136px_minmax(0,1fr)] md:py-2"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-[17px] leading-[22px] break-words md:text-[15px] md:leading-5">
                    {r.kataName}
                  </span>
                  <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
                    {scoreLine(byId.get(r.kataId), t)}
                  </span>
                </span>
                <span className="flex">
                  <span
                    className="flex h-6 min-w-9 items-center justify-end rounded-md bg-primary px-2 text-[13px] leading-[18px] font-semibold text-primary-foreground tabular-nums"
                    style={{
                      width: `${max > 0 ? (r.volume / max) * 100 : 0}%`,
                    }}
                  >
                    {num(r.volume, locale)}
                  </span>
                </span>
              </li>
            ))}
          </List>
          <p className="px-4 pt-2 text-[13px] leading-[18px] text-muted-foreground">
            {t.screen.volumeNote}
          </p>
        </>
      )}
    </Group>
  );
}

/** Weekly load bars for one kata with scoring-card overall as dots on a 0 to 100 axis. */
export function KataProgressChart({ kata }: { kata: KataProgressData }) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const config = {
    load: { label: t.load, color: "var(--foreground)" },
    score: { label: t.progress.score, color: "var(--muted-foreground)" },
  } satisfies ChartConfig;
  const scoreByWeek = new Map<string, number>();
  for (const c of kata.cards)
    scoreByWeek.set(weekStartOf(c.assessmentDate), c.overallImpression);
  const data = kata.weeks.map((w) => ({
    label: formatDate(w.weekStart, locale, {
      day: "2-digit",
      month: "2-digit",
      timeZone: "UTC",
    }),
    load: w.load,
    score: scoreByWeek.get(w.weekStart) ?? null,
  }));
  const empty = data.every((d) => !d.load && d.score == null);

  return (
    <li className="flex flex-col gap-1 px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h4 className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
          {kata.kataName}
        </h4>
        {kata.cards.length === 0 ? (
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            {t.progress.noCards}
          </span>
        ) : null}
      </div>
      {empty ? (
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          {t.screen.noHistory}
        </p>
      ) : (
        <ChartContainer
          config={config}
          className="aspect-[2/1] w-full md:aspect-[4/1]"
        >
          <ComposedChart
            data={data}
            margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
          >
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              fontSize={11}
              minTickGap={24}
            />
            <YAxis
              yAxisId="load"
              tickLine={false}
              axisLine={false}
              width={28}
              fontSize={11}
              allowDecimals={false}
            />
            <YAxis yAxisId="score" orientation="right" domain={[0, 100]} hide />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar
              yAxisId="load"
              dataKey="load"
              fill="var(--color-load)"
              radius={3}
              isAnimationActive={false}
            />
            <Line
              yAxisId="score"
              dataKey="score"
              stroke="var(--color-score)"
              strokeWidth={1}
              strokeDasharray="3 3"
              connectNulls
              dot={{ r: 4, fill: "var(--color-score)" }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ChartContainer>
      )}
    </li>
  );
}
