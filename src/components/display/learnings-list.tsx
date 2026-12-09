import type { ReactNode } from "react";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";
import type { LearningRow } from "@/lib/queries/training";
import { cn } from "@/lib/utils";

/**
 * Pure presentational learnings list (convention 3). Coach-only in practice: the
 * portal never loads learnings. `actions` injects the delete button. Entries are
 * separated by hairlines, for use inside a sheet or a white card.
 */
export async function LearningsList({
  items,
  actions,
  className,
}: {
  items: LearningRow[];
  actions?: (item: LearningRow) => ReactNode;
  className?: string;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const t = nl.athlete.learnings;
  if (items.length === 0) {
    return <p className={cn("text-muted-foreground", className)}>{t.empty}</p>;
  }
  return (
    <ul className={cn("flex flex-col", className)}>
      {items.map((l) => {
        const meta = [
          formatDate(l.createdAt, locale, { day: "numeric", month: "short", year: "numeric" }),
          l.author === "ai" ? t.byAi : t.byCoach,
          l.athleteId === null ? t.global : null,
          ...l.tags,
        ]
          .filter(Boolean)
          .join(", ");
        return (
          <li
            key={l.id}
            className="flex flex-col gap-1 border-t border-hairline py-3 first:border-t-0 first:pt-0 last:pb-0"
          >
            <p className="text-[13px] leading-[18px] text-muted-foreground">{meta}</p>
            <p className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
              {l.body}
            </p>
            {actions ? <div className="-mb-2 flex md:mb-0">{actions(l)}</div> : null}
          </li>
        );
      })}
    </ul>
  );
}
