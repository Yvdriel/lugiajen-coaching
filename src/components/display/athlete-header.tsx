import type { ReactNode } from "react";
import { getLocale, getMessages } from "@/i18n/server";
import type { Category } from "@/lib/categories";
import { cn } from "@/lib/utils";

/**
 * Pure presentational athlete header (convention 3): data via props + `mode`.
 * Edit/share affordances are passed in via `actions` by the parent; this
 * component never imports server actions, calls getSession, or renders links.
 * Coach screens use `AthleteShell`; this is the header of the public portal,
 * drawn on the ground color without the shell.
 */
export type AthleteHeaderProps = {
  firstName: string;
  lastName: string;
  age: number;
  categories: Category[];
  beltRank: string;
  isActive: boolean;
  mode?: "coach" | "public";
  actions?: ReactNode;
  className?: string;
};

export async function AthleteHeader({
  firstName,
  lastName,
  age,
  categories,
  beltRank,
  isActive,
  mode = "coach",
  actions,
  className,
}: AthleteHeaderProps) {
  const nl = await getMessages();
  const locale = await getLocale();
  const caption = [
    new Intl.ListFormat(locale, { type: "conjunction" }).format(categories),
    beltRank,
    `${age} ${nl.common.year}`,
    mode === "coach" && !isActive ? nl.athlete.inactive.toLocaleLowerCase(locale) : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <header
      className={cn("flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5", className)}
    >
      <div className="flex min-w-0 flex-col">
        <h1 className="text-[34px] leading-[41px] font-bold tracking-[-0.02em] break-words">
          {firstName} {lastName}
        </h1>
        <p className="text-muted-foreground md:-order-1">{caption}</p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}
