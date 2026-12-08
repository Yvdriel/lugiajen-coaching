"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, startTransition, useOptimistic } from "react";
import { fieldClass } from "@/components/ui/form-rows";
import { FOCUS } from "@/components/ui/focus";
import { SegmentedChoice } from "@/components/ui/segmented";
import { useMessages } from "@/i18n/client";
import { CATEGORY_VALUES } from "@/lib/categories";
import type { AthleteSort } from "@/lib/queries/athletes";
import { cn } from "@/lib/utils";
import { fill } from "./athletes-format";

type Status = "" | "active" | "inactive";

const SORTS: AthleteSort[] = ["name", "age", "lastFeedback", "competitions"];

function useSetParam() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}?${next.toString()}`);
  };
}

function currentSort(value: string | null): AthleteSort {
  return SORTS.includes(value as AthleteSort) ? (value as AthleteSort) : "name";
}

/** White 44px box holding a muted label and a select. */
function SelectBox({
  id,
  label,
  children,
  defaultValue,
  onChange,
}: {
  id: string;
  label: string;
  children: ReactNode;
  defaultValue: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex h-11 flex-none items-center justify-between gap-2 rounded-xl bg-card pr-1 pl-3 max-md:w-full">
      <label
        htmlFor={id}
        className="flex-none text-muted-foreground max-md:text-[17px] max-md:leading-[22px]"
      >
        {label}
      </label>
      <select
        id={id}
        defaultValue={defaultValue}
        onChange={(e) => onChange(e.target.value)}
        className={fieldClass(
          "ground",
          "h-9 w-auto rounded-[10px] px-2 max-md:h-11 max-md:bg-transparent",
        )}
      >
        {children}
      </select>
    </div>
  );
}

/**
 * Search, category, belt and status filters plus the count line; below `md` also
 * the sort choice (from `md` the column headers sort, see `AthleteSortHeader`).
 * Everything lives in the URL (`q`, `category`, `belt`, `active`, `sort`).
 */
export function AthleteFilters({
  belts,
  countLine,
}: {
  belts: string[];
  /** "4 van 6 atleten". */
  countLine: string;
}) {
  const nl = useMessages();
  const t = nl.athletes;
  const params = useSearchParams();
  const setParam = useSetParam();
  const active = params.get("active");
  // Pressed at once on tap; the URL catches up when the navigation lands.
  const [status, setStatus] = useOptimistic<Status>(
    active === "active" || active === "inactive" ? active : "",
  );
  const [sort, setSort] = useOptimistic<AthleteSort>(currentSort(params.get("sort")));

  return (
    <div className="flex flex-col gap-2 md:gap-3">
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <div
          className={cn(
            "flex h-11 items-center gap-2 rounded-xl bg-card px-3 md:max-w-[300px] md:flex-[1_1_200px]",
            "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foreground",
          )}
        >
          <label
            htmlFor="athletes-q"
            className="flex flex-none items-center gap-2 text-muted-foreground max-md:text-[17px] max-md:leading-[22px]"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="flex-none">
              <circle cx="6" cy="6" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M9.2 9.2l3.3 3.3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {t.filters.searchLabel}
          </label>
          <input
            id="athletes-q"
            type="search"
            autoComplete="off"
            placeholder={t.filters.searchPlaceholder}
            defaultValue={params.get("q") ?? ""}
            onChange={(e) => setParam("q", e.target.value)}
            className="h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-foreground outline-none placeholder:text-muted-foreground max-md:text-[17px] max-md:leading-[22px]"
          />
        </div>

        <SelectBox
          id="athletes-category"
          label={t.filters.category}
          defaultValue={params.get("category") ?? ""}
          onChange={(v) => setParam("category", v)}
        >
          <option value="">{t.filters.all}</option>
          {CATEGORY_VALUES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectBox>

        <SelectBox
          id="athletes-belt"
          label={t.filters.belt}
          defaultValue={params.get("belt") ?? ""}
          onChange={(v) => setParam("belt", v)}
        >
          <option value="">{t.filters.all}</option>
          {belts.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </SelectBox>

        <SegmentedChoice<Status>
          label={t.filters.status}
          value={status}
          onChange={(v) =>
            startTransition(() => {
              setStatus(v);
              setParam("active", v);
            })
          }
          options={[
            { value: "", label: t.filters.all },
            { value: "active", label: t.filters.active },
            { value: "inactive", label: t.filters.inactive },
          ]}
        />

        <p role="status" className="text-muted-foreground tabular-nums max-md:hidden md:ml-auto">
          {countLine}
        </p>
      </div>

      <div className="flex flex-col gap-1.5 pt-1.5 md:hidden">
        <div className="flex items-baseline justify-between gap-3 px-4 text-[13px] leading-[18px] text-muted-foreground">
          <h2 id="athletes-sort-label" className="font-normal">
            {t.filters.sortBy}
          </h2>
          <span className="tabular-nums" aria-hidden>
            {countLine}
          </span>
        </div>
        <SegmentedChoice<AthleteSort>
          labelledBy="athletes-sort-label"
          value={sort}
          onChange={(v) =>
            startTransition(() => {
              setSort(v);
              setParam("sort", v === "name" ? "" : v);
            })
          }
          className="[&_span]:px-1 [&_span]:text-[13px] [&_span]:leading-[18px]"
          options={[
            { value: "name", label: t.sort.name },
            { value: "age", label: t.sort.age },
            { value: "lastFeedback", label: t.sort.lastFeedbackShort },
            { value: "competitions", label: t.sort.competitions },
          ]}
        />
      </div>
    </div>
  );
}

/** A sortable column header of the desktop list. */
export function AthleteSortHeader({
  sortKey,
  label,
  className,
}: {
  sortKey: AthleteSort;
  label: string;
  className?: string;
}) {
  const nl = useMessages();
  const params = useSearchParams();
  const setParam = useSetParam();
  const on = currentSort(params.get("sort")) === sortKey;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={fill(nl.athletes.filters.sortOn, { label })}
      onClick={() => setParam("sort", sortKey === "name" ? "" : sortKey)}
      className={cn(
        "flex h-10 items-center gap-1 justify-self-start",
        on ? "font-semibold text-foreground" : "text-muted-foreground",
        FOCUS,
        className,
      )}
    >
      {label}
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className={cn("flex-none", !on && "invisible")}>
        <path
          d="M2 3.5l3 3 3-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
