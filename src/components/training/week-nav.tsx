"use client";

import Link from "next/link";
import { weekRange } from "@/components/training/session-view";
import { textLinkClass } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { Chevron } from "@/components/ui/marks";
import { addDays, weekStartOf } from "@/features/training/vli";
import { useLocale, useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** Previous and next week around the week's dates; "Vandaag" when another week is shown. */
export function WeekNav({
  basePath,
  weekStart,
  today,
}: {
  basePath: string;
  weekStart: string;
  today: string;
}) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const href = (ws: string) => `${basePath}?view=week&week=${ws}`;
  const arrow = cn("print-hide flex size-11 flex-none items-center justify-center md:size-9", FOCUS);
  const current = weekStartOf(today);
  return (
    <div className="flex items-center max-md:justify-center md:-ml-3 print:ml-0">
      <Link href={href(addDays(weekStart, -7))} aria-label={t.prevWeek} className={arrow}>
        <Chevron back className="text-foreground" />
      </Link>
      <h2 className="min-w-33 text-center text-[15px] leading-5 font-semibold tabular-nums md:text-[17px] md:leading-[22px]">
        {weekRange(weekStart, locale, t)}
      </h2>
      <Link href={href(addDays(weekStart, 7))} aria-label={t.nextWeek} className={arrow}>
        <Chevron className="text-foreground" />
      </Link>
      {weekStart !== current ? (
        <Link href={href(current)} className={textLinkClass("print-hide ml-2 text-[15px]")}>
          {t.today}
        </Link>
      ) : null}
    </div>
  );
}
