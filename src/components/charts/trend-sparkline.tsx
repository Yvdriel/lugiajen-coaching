"use client";

import { Line, LineChart, YAxis } from "recharts";

/**
 * Tiny axis-less sparkline (pure, props only). Fixed size so it SSRs and stays cheap
 * in rows. Ink via `currentColor`. The Y domain is pinned 0 to 100 so sparklines are
 * comparable across criteria and kata. Fewer than two values draw nothing.
 */
export type TrendSparklineProps = {
  values: number[]; // oldest → newest
  width?: number;
  height?: number;
  className?: string;
};

export function TrendSparkline({
  values,
  width = 96,
  height = 32,
  className = "text-foreground",
}: TrendSparklineProps) {
  if (values.length < 2) return null;
  const data = values.map((v, i) => ({ i, v }));
  return (
    <LineChart
      width={width}
      height={height}
      data={data}
      margin={{ top: 4, right: 2, bottom: 4, left: 2 }}
      className={className}
      aria-hidden
    >
      <YAxis hide domain={[0, 100]} />
      <Line
        dataKey="v"
        type="monotone"
        stroke="currentColor"
        strokeWidth={1.5}
        dot={false}
        isAnimationActive={false}
      />
    </LineChart>
  );
}
