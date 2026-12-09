// Coach destinations shared by the desktop sidebar and the phone tab bar. Labels
// resolve at render via `messages.nav[key]`.
export const NAV_LINKS = [
  { href: "/dashboard", key: "today" },
  { href: "/athletes", key: "athletes" },
  { href: "/competitions", key: "competitions" },
] as const;

export type NavLink = (typeof NAV_LINKS)[number];

/** True when `pathname` is `href` or below it. */
export function isUnder(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
