import Link from "next/link";
import { AthleteFilters, AthleteSortHeader } from "@/components/athletes/athlete-filters";
import { FOCUS } from "@/components/ui/focus";
import { EmptyLine, groupClass } from "@/components/ui/grouped-list";
import { Chevron } from "@/components/ui/marks";
import { createAthlete } from "@/features/athletes/actions";
import { getLocale, getMessages } from "@/i18n/server";
import {
  type AthleteListFilters,
  type AthleteListItem,
  type AthleteSort,
  getAthletesList,
  getDistinctBelts,
} from "@/lib/queries/athletes";
import { cn } from "@/lib/utils";
import type { Locale, Messages } from "@/messages";
import { AthletesCreateScreen } from "./athletes-create-screen";
import { categoryList, fill, shortDate } from "./athletes-format";

type SearchParams = Record<string, string | string[] | undefined>;

const COLUMNS =
  "md:grid-cols-[minmax(0,1.3fr)_76px_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_104px_8px]";

/** Atleten (K14 / M14): the filtered list with the create sheet beside it. */
export async function AthletesScreen({
  searchParams,
  createOpen,
}: {
  searchParams: SearchParams;
  createOpen?: boolean;
}) {
  const [nl, locale] = await Promise.all([getMessages(), getLocale()]);
  const str = (k: string) => (typeof searchParams[k] === "string" ? searchParams[k] : undefined);

  const [athletes, everyone, belts] = await Promise.all([
    getAthletesList({
      q: str("q"),
      active: str("active") as AthleteListFilters["active"],
      belt: str("belt"),
      category: str("category"),
      sort: str("sort") as AthleteSort | undefined,
    }),
    getAthletesList(),
    getDistinctBelts(),
  ]);

  const t = nl.athletes;
  const total = everyone.length;
  const active = everyone.filter((a) => a.isActive).length;
  const caption =
    active === total
      ? fill(t.allActive, { n: total })
      : fill(t.someActive, { n: total, active });
  const countLine = fill(t.shown, { shown: athletes.length, total });

  return (
    <AthletesCreateScreen caption={caption} action={createAthlete} defaultOpen={createOpen}>
      {total === 0 ? (
        <EmptyLine>{t.empty}</EmptyLine>
      ) : (
        <div className="flex flex-col gap-2 md:gap-3">
          <AthleteFilters belts={belts} countLine={countLine} />
          <div className={groupClass("surface", "md:overflow-x-auto")}>
            <div className="flex flex-col md:min-w-[720px]">
              <div
                className={cn(
                  "grid min-h-10 items-center gap-3 border-b border-hairline pr-3 pl-4 text-[13px] leading-[18px] text-muted-foreground max-md:hidden",
                  COLUMNS,
                )}
              >
                <AthleteSortHeader sortKey="name" label={t.columns.name} />
                <AthleteSortHeader sortKey="age" label={t.columns.age} />
                <span>{t.columns.category}</span>
                <span>{t.columns.belt}</span>
                <AthleteSortHeader sortKey="lastFeedback" label={t.columns.lastFeedback} />
                <AthleteSortHeader
                  sortKey="competitions"
                  label={t.columns.competitions}
                  className="justify-self-end"
                />
                <span />
              </div>
              {athletes.length === 0 ? (
                <p className="min-h-[52px] px-4 py-[15px] text-muted-foreground md:min-h-12 md:py-3.5">
                  {t.noMatch}
                </p>
              ) : (
                <ul aria-label={t.title} className="flex flex-col divide-y divide-hairline">
                  {athletes.map((a) => (
                    <AthleteListRow key={a.id} athlete={a} nl={nl} locale={locale} />
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </AthletesCreateScreen>
  );
}

function AthleteListRow({
  athlete: a,
  nl,
  locale,
}: {
  athlete: AthleteListItem;
  nl: Messages;
  locale: Locale;
}) {
  const t = nl.athletes;
  const last = a.lastFeedbackDate ? shortDate(a.lastFeedbackDate, locale) : null;
  const competitions =
    a.competitionCount === 1 ? t.oneCompetition : fill(t.competitionCount, { n: a.competitionCount });
  const phoneMeta = [
    `${a.age} ${nl.common.year}`,
    categoryList(a.categories, locale),
    a.beltRank,
    last ? fill(t.meetingOn, { date: last }) : t.noMeetingLower,
    competitions,
  ].join(", ");

  return (
    <li>
      <Link
        href={`/athletes/${a.id}`}
        className={cn(
          "grid min-h-[60px] grid-cols-[minmax(0,1fr)_8px] items-center gap-3 py-2 pr-3 pl-4 md:min-h-12 md:py-2.5",
          COLUMNS,
          FOCUS,
          "focus-visible:-outline-offset-2",
        )}
      >
        <span className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5 md:font-semibold">
              {a.firstName} {a.lastName}
            </span>
            {a.isActive ? null : (
              <span className="text-[13px] leading-[18px] text-muted-foreground">
                {t.filters.inactive.toLocaleLowerCase(locale)}
              </span>
            )}
          </span>
          <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums md:hidden">
            {phoneMeta}
          </span>
        </span>
        <span className="tabular-nums max-md:hidden">{a.age}</span>
        <span className="max-md:hidden">{a.categories.join(", ")}</span>
        <span className="max-md:hidden">{a.beltRank}</span>
        <span className={cn("tabular-nums max-md:hidden", last && "text-muted-foreground")}>
          {last ?? t.noMeeting}
        </span>
        <span className="text-right tabular-nums max-md:hidden">{a.competitionCount}</span>
        <Chevron />
      </Link>
    </li>
  );
}
