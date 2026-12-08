"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { FOCUS } from "@/components/ui/focus";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { AthletesIcon, CompetitionsIcon, TodayIcon } from "./nav-icons";
import { isUnder, NAV_LINKS, type NavLink } from "./nav-links";

const ICONS: Record<NavLink["key"], ReactNode> = {
  today: <TodayIcon size={22} />,
  athletes: <AthletesIcon />,
  competitions: <CompetitionsIcon size={22} />,
};

/**
 * Phone tab bar (below `md`): Vandaag, Atleten, Wedstrijden, fixed to the bottom.
 * Its height is `--tab-bar-h`, which the coach shell reserves under the page.
 */
export function TabBar() {
  const nl = useMessages();
  const pathname = usePathname();
  return (
    <nav
      aria-label={nl.nav.mainMenu}
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-hairline bg-card px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden print:hidden"
    >
      {NAV_LINKS.map((link) => {
        const current = isUnder(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex min-h-[46px] flex-col items-center justify-center gap-[3px] rounded-lg text-[11px] leading-[13px]",
              current ? "font-semibold text-foreground" : "text-muted-foreground",
              FOCUS,
            )}
          >
            {ICONS[link.key]}
            {nl.nav[link.key]}
          </Link>
        );
      })}
    </nav>
  );
}
