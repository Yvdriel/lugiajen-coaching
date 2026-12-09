"use client";

import { SegmentedChoice } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { ResultMark } from "./result-mark";

type Result = "win" | "loss";

/**
 * Win or loss for one round as two pressed pills over the full width. Pressing
 * the pressed one again clears it. With `name` the value ("" when cleared) is in
 * the form data.
 */
export function ResultChoice({
  value,
  onChange,
  label,
  name,
  winLabel,
  lossLabel,
  className,
}: {
  value: string | null | undefined;
  onChange: (value: "" | Result) => void;
  label: string;
  name?: string;
  winLabel: string;
  lossLabel: string;
  className?: string;
}) {
  const current: Result | null = value === "win" || value === "loss" ? value : null;
  const option = (result: Result, text: string) => ({
    value: result,
    label: (
      <span className="inline-flex items-center gap-1.5">
        <ResultMark result={result} inverted={current === result} />
        {text}
      </span>
    ),
  });
  return (
    <SegmentedChoice
      label={label}
      name={name}
      value={current}
      onChange={(next) => onChange(next === current ? "" : next)}
      options={[option("win", winLabel), option("loss", lossLabel)]}
      className={cn("w-full md:grid", className)}
    />
  );
}
