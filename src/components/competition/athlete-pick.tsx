"use client";

import { FOCUS } from "@/components/ui/focus";
import { groupClass, type Tone } from "@/components/ui/grouped-list";
import { useMessages } from "@/i18n/client";
import type { Category } from "@/lib/categories";
import { cn } from "@/lib/utils";

export type PickAthlete = {
  id: string;
  firstName: string;
  lastName: string;
  categories: Category[];
  /** Categories already entered in this competition (disabled). */
  enteredCategories?: string[];
};

/**
 * Athletes as checkbox rows; a checked athlete with more than one open category
 * gets the categories as pressed pills under the name. One open category is
 * picked automatically. Shared by the wizard and the add-athletes form.
 */
export function AthletePickList({
  athletes,
  picks,
  onToggleAthlete,
  onToggleCategory,
  label,
  tone,
}: {
  athletes: PickAthlete[];
  picks: Record<string, Category[]>;
  onToggleAthlete: (a: PickAthlete) => void;
  onToggleCategory: (athleteId: string, cat: Category) => void;
  label: string;
  tone?: Tone;
}) {
  const nl = useMessages();
  const w = nl.competition.wizard;

  return (
    <ul aria-label={label} className={groupClass(tone, "divide-y divide-hairline")}>
      {athletes.map((a) => {
        const entered = a.enteredCategories ?? [];
        const available = a.categories.filter((cat) => !entered.includes(cat));
        const exhausted = available.length === 0;
        const checked = Object.hasOwn(picks, a.id);
        const single = available.length === 1;
        const inputId = `pick-${a.id}`;
        const groupId = `pick-${a.id}-categories`;
        return (
          <li key={a.id} className="flex flex-col">
            <div className="flex min-h-[52px] items-center gap-3 py-2 pr-3 pl-4 md:min-h-11">
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                disabled={exhausted}
                onChange={() => onToggleAthlete(a)}
                className={cn("size-5 flex-none accent-primary disabled:opacity-50", FOCUS)}
              />
              <label
                htmlFor={inputId}
                className={cn(
                  "min-w-0 flex-1 text-[17px] leading-[22px] md:text-[15px] md:leading-5",
                  exhausted && "text-muted-foreground",
                )}
              >
                {a.firstName} {a.lastName}
              </label>
              {exhausted ? (
                <span className="flex-none text-[13px] leading-[18px] text-muted-foreground">
                  {w.allCategoriesAdded}
                </span>
              ) : checked && single ? (
                <span className="flex-none text-[13px] leading-[18px] text-muted-foreground">
                  <span className="font-semibold text-foreground">{available[0]}</span>,{" "}
                  {w.autoCategory}
                </span>
              ) : null}
            </div>
            {checked && !exhausted && !single ? (
              <div className="flex flex-col gap-2 pr-3 pb-3 pl-12">
                <span id={groupId} className="text-[13px] leading-[18px] text-muted-foreground">
                  {w.selectCategories}
                </span>
                <div role="group" aria-labelledby={groupId} className="flex flex-wrap gap-2">
                  {a.categories.map((cat) => {
                    const done = entered.includes(cat);
                    const on = (picks[a.id] ?? []).includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={on}
                        disabled={done}
                        onClick={() => onToggleCategory(a.id, cat)}
                        className={cn(
                          "flex h-11 min-w-11 items-center justify-center rounded-full px-4 text-[15px] md:h-9",
                          on
                            ? "bg-primary font-semibold text-primary-foreground"
                            : tone === "ground"
                              ? "bg-card"
                              : "bg-ground",
                          done && "text-muted-foreground line-through opacity-60",
                          FOCUS,
                        )}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
