"use client";

import type { ReactNode } from "react";
import { SegmentedNav } from "@/components/ui/segmented";
import { BackLink } from "@/components/ui/screen";
import { useLocale, useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { ATHLETE_TABS, type AthleteTab, athleteTabHref } from "./athlete-tabs";

export type AthleteShellAthlete = {
  id: string;
  firstName: string;
  lastName: string;
  beltRank: string;
  age: number;
  categories: readonly string[];
  isActive: boolean;
};

/**
 * Header of every athlete screen: name, caption (categories, belt, age), action
 * pills and the five athlete tabs. On the phone: a back link on top, the caption
 * under the name, the pills in a row, the tabs as a sideways-scrolling row (left out
 * with `phoneTabs={false}` on screens one level deeper, which pass their own `back`).
 */
export function AthleteShell({
  athlete,
  tab,
  actions,
  back,
  phoneTabs = true,
  className,
}: {
  athlete: AthleteShellAthlete;
  /** The selected tab; `null` selects none. Use `athleteTabFromParam` on the profile page. */
  tab: AthleteTab | null;
  /** Header pills (`PillLink`, `PillButton`, existing share-link button). */
  actions?: ReactNode;
  /** Phone back link. Default: Atleten, to the athlete list. */
  back?: { href: string; label: string };
  phoneTabs?: boolean;
  className?: string;
}) {
  const nl = useMessages();
  const locale = useLocale();
  const t = nl.nav.athleteTabs;

  const categories = new Intl.ListFormat(locale, { type: "conjunction" }).format(athlete.categories);
  const caption = [
    categories,
    athlete.beltRank,
    `${athlete.age} ${nl.common.year}`,
    athlete.isActive ? null : nl.athletes.filters.inactive.toLocaleLowerCase(locale),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <header className={cn("flex flex-col md:gap-4", className)}>
      <BackLink variant="phone" href={back?.href ?? "/athletes"} className="-mt-4">
        {back?.label ?? nl.nav.athletes}
      </BackLink>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5">
        <div className="flex min-w-0 flex-col">
          <h1 className="text-[34px] leading-[41px] font-bold tracking-[-0.02em] break-words">
            {athlete.firstName} {athlete.lastName}
          </h1>
          <p className="text-muted-foreground md:-order-1">{caption}</p>
        </div>
        {actions ? <div className="flex flex-wrap gap-2 max-md:pt-1.5">{actions}</div> : null}
      </div>
      <SegmentedNav
        label={nl.nav.athleteSections.replace("{name}", athlete.firstName)}
        scroll
        className={cn("max-md:mt-1 md:self-start", !phoneTabs && "max-md:hidden")}
        items={ATHLETE_TABS.map((key) => ({
          href: athleteTabHref(athlete.id, key),
          label: t[key],
          current: key === tab,
        }))}
      />
    </header>
  );
}
