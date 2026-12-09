// The five athlete tabs and how today's URLs map onto them. Plain module, so server
// pages can call these helpers.

export const ATHLETE_TABS = ["overview", "kata", "training", "competitions", "conversations"] as const;
export type AthleteTab = (typeof ATHLETE_TABS)[number];

/** Where each tab links. These are the existing routes and `?tab=` values. */
export function athleteTabHref(athleteId: string, tab: AthleteTab): string {
  const base = `/athletes/${athleteId}`;
  switch (tab) {
    case "overview":
      return base;
    case "kata":
      return `${base}?tab=kata`;
    case "training":
      return `${base}/training`;
    case "competitions":
      return `${base}?tab=competitions`;
    case "conversations":
      return `${base}?tab=feedback`;
  }
}

/**
 * The tab a profile `?tab=` value belongs to: notes live on Overzicht, scoring
 * cards and video under Kata, feedback is Gesprekken. Unknown or missing: Overzicht.
 */
export function athleteTabFromParam(tab: string | undefined | null): AthleteTab {
  switch (tab) {
    case "kata":
    case "scoring":
    case "clips":
      return "kata";
    case "training":
      return "training";
    case "competitions":
      return "competitions";
    case "feedback":
      return "conversations";
    default:
      return "overview";
  }
}
