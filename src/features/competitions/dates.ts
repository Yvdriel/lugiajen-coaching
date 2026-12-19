import { formatDate } from "@/i18n/format";
import type { Locale } from "@/messages";

// A competition runs on `date`, or from `date` up to and including `endDate`.
// Both are YYYY-MM-DD strings. No React, no DB.

export type CompetitionDays = { date: string; endDate?: string | null };

/** Last day of a competition: its end date, else its only day. */
export function lastDay(c: CompetitionDays): string {
  return c.endDate && c.endDate > c.date ? c.endDate : c.date;
}

/** Still to come, or running, on `today`: its last day has not passed. */
export function isUpcoming(c: CompetitionDays, today: string): boolean {
  return lastDay(c) >= today;
}

/**
 * The days of a competition as text. One day reads as `options` says. A range
 * names what both days share once: "20 t/m 21 maart 2027", "30 april t/m 1 mei
 * 2027", "31 december 2027 t/m 1 januari 2028". `range` is the "{from} t/m {to}"
 * message.
 */
export function formatDays(
  c: CompetitionDays,
  locale: Locale,
  range: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  const opts = { ...options, timeZone: "UTC" };
  const end = lastDay(c);
  if (end === c.date) return formatDate(c.date, locale, opts);
  const from = { ...opts };
  if (c.date.slice(0, 4) === end.slice(0, 4)) {
    delete from.year;
    if (c.date.slice(0, 7) === end.slice(0, 7)) delete from.month;
  }
  return range
    .replace("{from}", formatDate(c.date, locale, from))
    .replace("{to}", formatDate(end, locale, opts));
}
