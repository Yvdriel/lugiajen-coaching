"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from "recharts";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";
import { INPUT_CRITERIA } from "@/features/scoring/criteria";
import { useMessages } from "@/i18n/client";
import type { ScoringCardRow } from "@/lib/queries/scoring";
import { cn } from "@/lib/utils";

/**
 * Radar of one card's 12 WKF criteria (technical and athletic, without the derived
 * overall impression), with the card before it as a dashed outline underneath.
 * Pure (props only); monochrome: ink outline and light ink fill, muted dashes for
 * the previous card, hairline grid.
 */
export function ScoreRadarChart({
  card,
  previous,
  className,
}: {
  card: ScoringCardRow;
  previous?: ScoringCardRow | null;
  className?: string;
}) {
  const nl = useMessages();
  const config = {
    score: { label: nl.scoring.charts.currentScores, color: "var(--foreground)" },
    before: { label: nl.scoring.charts.previousScores, color: "var(--muted-foreground)" },
  } satisfies ChartConfig;
  const data = INPUT_CRITERIA.map((c) => ({
    criterion: nl.scoring.criteria[c.key],
    score: card[c.key] as number,
    before: previous ? (previous[c.key] as number) : null,
  }));

  return (
    <ChartContainer config={config} className={cn("aspect-auto h-72 w-full md:h-80", className)}>
      <RadarChart data={data} outerRadius="68%">
        <PolarGrid stroke="var(--hairline)" />
        <PolarAngleAxis dataKey="criterion" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
        {previous ? (
          <Radar
            dataKey="before"
            stroke="var(--color-before)"
            strokeDasharray="4 3"
            fill="none"
            isAnimationActive={false}
          />
        ) : null}
        <Radar
          dataKey="score"
          stroke="var(--color-score)"
          strokeWidth={1.5}
          fill="var(--color-score)"
          fillOpacity={0.1}
          isAnimationActive={false}
        />
      </RadarChart>
    </ChartContainer>
  );
}
