"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { useLocale, useMessages } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import type { ScoringCardRow } from "@/lib/queries/scoring";
import { cn } from "@/lib/utils";

/**
 * Overall-impression trend over assessment dates (oldest to newest). Pure (props only);
 * monochrome: an ink line on hairline grid lines.
 */
export function ScoreTrendChart({
  history,
  className,
}: {
  history: ScoringCardRow[];
  className?: string;
}) {
  const nl = useMessages();
  const locale = useLocale();
  const config = {
    overall: {
      label: nl.scoring.criteria.overallImpression,
      color: "var(--foreground)",
    },
  } satisfies ChartConfig;

  // history is newest-first; the chart reads left to right, oldest to newest.
  const data = [...history].reverse().map((c) => ({
    date: formatDate(c.assessmentDate, locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }),
    overall: c.overallImpression,
  }));

  return (
    <ChartContainer config={config} className={cn("aspect-[3/1] w-full", className)}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--hairline)" />
        <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          domain={[0, 100]}
          ticks={[0, 50, 100]}
          tickLine={false}
          axisLine={false}
          width={28}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line
          dataKey="overall"
          type="monotone"
          stroke="var(--color-overall)"
          strokeWidth={2}
          dot={{ r: 3, fill: "var(--color-overall)" }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
