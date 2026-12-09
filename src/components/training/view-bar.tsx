import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The row under the athlete header on every training view: the view's own title
 * (week arrows, "Agenda", the plan) left, the Week / Agenda / Voortgang switch and
 * Print right. On the phone the switch comes first, above the title.
 */
export function ViewBar({
  title,
  views,
  line,
  className,
}: {
  title: ReactNode;
  views: ReactNode;
  line?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 max-md:w-full">{title}</div>
        <div className="print-hide flex items-center gap-4 max-md:order-first">{views}</div>
      </div>
      {line}
    </div>
  );
}
