"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PlusIcon } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { CompetitionsIcon, TodayIcon } from "./nav-icons";
import { isUnder } from "./nav-links";
import { NavUser } from "./nav-user";

export type RosterAthlete = {
  id: string;
  name: string;
  category: string | null;
  trainsToday?: boolean;
};

function Item({
  href,
  current,
  className,
  children,
}: {
  href: string;
  current: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-[10px] px-3",
        current && "bg-primary font-semibold text-primary-foreground",
        FOCUS,
        className,
      )}
    >
      {children}
    </Link>
  );
}

/** Desktop sidebar on the ground: brand, Vandaag, Wedstrijden, the roster, Nieuwe atleet, account. */
export function Sidebar({
  userName,
  userEmail,
  athletes,
  className,
}: {
  userName: string;
  userEmail: string;
  athletes: RosterAthlete[];
  className?: string;
}) {
  const nl = useMessages();
  const pathname = usePathname();

  return (
    <nav
      aria-label={nl.nav.mainMenu}
      className={cn(
        "sticky top-0 h-dvh w-62 flex-none flex-col gap-6 overflow-y-auto px-3 pt-6 pb-4 print:hidden",
        className,
      )}
    >
      <div className="flex flex-col px-3">
        <span className="text-[17px] leading-[22px] font-bold tracking-[-0.01em]">{nl.app.name}</span>
        <span className="text-[13px] leading-[18px] text-muted-foreground">{nl.app.tagline}</span>
      </div>

      <div className="flex flex-col gap-0.5">
        <Item href="/dashboard" current={isUnder(pathname, "/dashboard")} className="h-10">
          <TodayIcon />
          {nl.nav.today}
        </Item>
        <Item href="/competitions" current={isUnder(pathname, "/competitions")} className="h-10">
          <CompetitionsIcon />
          {nl.nav.competitions}
        </Item>
      </div>

      <div className="flex flex-col gap-0.5">
        <h2 className="px-3 pb-1.5 text-[13px] leading-[18px] font-normal text-muted-foreground">
          <Link
            href="/athletes"
            aria-current={pathname === "/athletes" ? "page" : undefined}
            className={cn("underline-offset-2 hover:underline aria-[current=page]:font-semibold aria-[current=page]:text-foreground", FOCUS)}
          >
            {nl.nav.athletes}
          </Link>
        </h2>
        {athletes.map((a) => {
          const current = isUnder(pathname, `/athletes/${a.id}`);
          return (
            <Item key={a.id} href={`/athletes/${a.id}`} current={current} className="h-9 justify-between gap-2">
              <span className="min-w-0 truncate">{a.name}</span>
              {a.category || a.trainsToday ? (
                <span
                  className={cn(
                    "flex flex-none items-center gap-2 text-[13px] font-normal",
                    current ? "text-primary-foreground" : "text-muted-foreground",
                  )}
                >
                  {a.trainsToday ? (
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 10 10"
                      role="img"
                      aria-label={nl.nav.trainsToday}
                      className={current ? "text-primary-foreground" : "text-foreground"}
                    >
                      <circle cx="5" cy="5" r="3" fill="currentColor" />
                    </svg>
                  ) : null}
                  {a.category}
                </span>
              ) : null}
            </Item>
          );
        })}
        <Item
          href="/athletes/new"
          current={pathname === "/athletes/new"}
          className={cn("h-9 gap-2", pathname !== "/athletes/new" && "text-muted-foreground")}
        >
          <PlusIcon />
          {nl.athlete.new}
        </Item>
      </div>

      <NavUser name={userName} email={userEmail} className="mt-auto pt-3" />
    </nav>
  );
}
