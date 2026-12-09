import { shortDate } from "@/components/athletes/athletes-format";
import { Row } from "@/components/ui/grouped-list";
import { getLocale, getMessages } from "@/i18n/server";

/**
 * One athlete in Vandaag's "Laatste gesprek" list: the name, and on the right the
 * date of the last gesprek (muted "Nog geen gesprek" when there is none).
 * Renders an `li`; put it in a `List`.
 */
export type AthleteCardProps = {
  href: string;
  firstName: string;
  lastName: string;
  lastFeedbackDate: string | null;
};

export async function AthleteCard({
  href,
  firstName,
  lastName,
  lastFeedbackDate,
}: AthleteCardProps) {
  const [nl, locale] = await Promise.all([getMessages(), getLocale()]);
  return (
    <Row
      href={href}
      label={`${firstName} ${lastName}`}
      value={
        lastFeedbackDate
          ? shortDate(lastFeedbackDate, locale)
          : nl.dashboard.noMeeting
      }
      valueTone="muted"
    />
  );
}
