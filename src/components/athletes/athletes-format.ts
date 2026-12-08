import { formatDate } from "@/i18n/format";
import type { Locale } from "@/messages";

/** Fill the `{name}` holes of a message. */
export function fill(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** "25 jun" (or "25 juni" with `month: "long"`), with the year only when it is not this year. */
export function shortDate(
  iso: string | Date,
  locale: Locale,
  month: "short" | "long" = "short",
  now: Date = new Date(),
): string {
  const sameYear = new Date(iso).getFullYear() === now.getFullYear();
  return formatDate(iso, locale, {
    day: "numeric",
    month,
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/** Categories as a sentence list: "U21 en Senior". */
export function categoryList(categories: readonly string[], locale: Locale): string {
  return new Intl.ListFormat(locale, { type: "conjunction" }).format(categories);
}
