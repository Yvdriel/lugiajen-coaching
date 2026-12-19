import { fill, shortDate } from "@/components/athletes/athletes-format";
import { AthleteCard } from "@/components/display/athlete-card";
import {
  LoggedThisWeekGroup,
  ThisWeekGroup,
  TrainingTodayGroup,
  weekSentence,
} from "@/components/display/team-week";
import { athleteTabHref } from "@/components/layout/athlete-tabs";
import { PillLink, PlusIcon, TextLink } from "@/components/ui/actions";
import { EmptyLine, Group, List, Row } from "@/components/ui/grouped-list";
import { PageHeader, Screen, ScreenMain } from "@/components/ui/screen";
import { formatDays, isUpcoming, lastDay } from "@/features/competitions/dates";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";
import {
  getCompetitionEntries,
  getCompetitionsList,
} from "@/lib/queries/competitions";
import {
  getAthleteCards,
  getDashboardStats,
  getRecentActivity,
} from "@/lib/queries/dashboard";
import { getTeamWeek } from "@/lib/queries/dashboard-training";

const UPCOMING_SHOWN = 3;
/** "Laatste gesprek" shows the athletes waiting longest; the rest is one row away. */
const MEETINGS_SHOWN = 5;
/** Enough recent activity to end the right column near the end of the week sheet. */
const ACTIVITY_SHOWN = 5;

export default async function DashboardPage() {
  const [stats, cards, activity, competitions, week, nl, locale] =
    await Promise.all([
      getDashboardStats(),
      getAthleteCards(),
      getRecentActivity(ACTIVITY_SHOWN),
      getCompetitionsList(),
      getTeamWeek(),
      getMessages(),
      getLocale(),
    ]);
  const d = nl.dashboard;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const upcoming = competitions
    .filter((c) => isUpcoming(c, today))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, UPCOMING_SHOWN);
  const lastPast = competitions.find((c) => !isUpcoming(c, today)) ?? null;
  const lastEntries = lastPast ? await getCompetitionEntries(lastPast.id) : [];
  const best = lastEntries
    .filter((e) => e.entry.resultPlacement != null)
    .sort(
      (a, b) => (a.entry.resultPlacement ?? 0) - (b.entry.resultPlacement ?? 0),
    )[0];

  const participants = (n: number) =>
    n === 1 ? d.oneParticipant : fill(d.participants, { n });
  // The year only when it is not this one: "20 t/m 21 maart", "6 maart 2028".
  const competitionMeta = (c: {
    date: string;
    endDate: string | null;
    competitionType: keyof typeof nl.competition.types;
  }) =>
    `${formatDays(c, locale, nl.competition.ui.dateRange, {
      day: "numeric",
      month: "long",
      ...(lastDay(c).slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
    })}, ${nl.competition.types[c.competitionType].toLocaleLowerCase(locale)}`;

  // Longest ago first; athletes without a gesprek lead.
  const meetings = [...cards].sort((a, b) => {
    if (a.lastFeedbackDate === b.lastFeedbackDate) {
      return `${a.firstName} ${a.lastName}`.localeCompare(
        `${b.firstName} ${b.lastName}`,
        locale,
      );
    }
    if (a.lastFeedbackDate == null) return -1;
    if (b.lastFeedbackDate == null) return 1;
    return a.lastFeedbackDate.localeCompare(b.lastFeedbackDate);
  });
  const meetingsShown = meetings.slice(0, MEETINGS_SHOWN);
  const allAthletesHref =
    stats.activeAthletes === stats.totalAthletes
      ? "/athletes"
      : "/athletes?active=active";

  const dateLine = formatDate(now, locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const athletesLine =
    stats.activeAthletes === stats.totalAthletes
      ? fill(d.allActive, { n: stats.totalAthletes })
      : fill(d.someActive, {
          active: stats.activeAthletes,
          total: stats.totalAthletes,
        });
  const trainingLine = weekSentence(week, nl, locale);
  const anyTraining = week.athletes.some((a) => a.hasPlan);
  const competitionsLine =
    stats.upcomingCompetitions === 0
      ? d.noCompetitionPlanned
      : stats.upcomingCompetitions === 1
        ? d.oneCompetitionPlanned
        : fill(d.competitionsPlanned, { n: stats.upcomingCompetitions });

  return (
    <Screen>
      <ScreenMain>
        <PageHeader
          caption={
            dateLine.charAt(0).toLocaleUpperCase(locale) + dateLine.slice(1)
          }
          title={nl.nav.today}
          description={trainingLine ?? `${athletesLine} ${competitionsLine}.`}
          actions={
            <>
              <PillLink href="/competitions/new">
                <PlusIcon />
                {nl.competition.new}
              </PillLink>
              <PillLink href="/athletes/new">
                <PlusIcon />
                {nl.athlete.new}
              </PillLink>
            </>
          }
        />

        <div className="flex flex-col gap-3.5 md:flex-row md:flex-wrap md:items-start md:gap-6">
          <div className="contents md:flex md:min-w-0 md:flex-[999_1_520px] md:flex-col md:gap-6">
            {anyTraining ? <LoggedThisWeekGroup week={week} /> : null}
            <ThisWeekGroup week={week} />
          </div>

          <div className="contents md:flex md:min-w-0 md:flex-[1_1_320px] md:flex-col md:gap-6">
            {/* On the phone Vandaag opens with who trains today. */}
            <TrainingTodayGroup week={week} className="max-md:order-first" />

            <Group heading={nl.competition.title}>
              <List>
                {upcoming.length === 0 ? (
                  <Row
                    label={
                      <span className="text-muted-foreground">
                        {d.noCompetitionPlanned}
                      </span>
                    }
                    trailing={
                      <TextLink
                        href="/competitions/new"
                        className="px-2 max-md:text-[17px] md:px-0"
                      >
                        {d.add}
                      </TextLink>
                    }
                    chevron={false}
                    className="max-md:py-1 max-md:pr-2"
                  />
                ) : (
                  upcoming.map((c) => (
                    <Row
                      key={c.id}
                      href={`/competitions/${c.id}`}
                      label={c.name}
                      secondary={competitionMeta(c)}
                      value={participants(c.entryCount)}
                      valueTone="muted"
                    />
                  ))
                )}
                {lastPast ? (
                  <Row
                    href={`/competitions/${lastPast.id}`}
                    label={lastPast.name}
                    secondary={competitionMeta(lastPast)}
                    value={
                      best
                        ? fill(d.placed, {
                            name: best.athleteFirstName,
                            n: best.entry.resultPlacement ?? "",
                            category: best.entry.category,
                          })
                        : participants(lastPast.entryCount)
                    }
                    valueTone="muted"
                  />
                ) : null}
              </List>
            </Group>

            <Group heading={d.lastMeeting}>
              {meetings.length === 0 ? (
                <EmptyLine>{d.noAthletes}</EmptyLine>
              ) : (
                <List>
                  {meetingsShown.map((a) => (
                    <AthleteCard
                      key={a.id}
                      href={`/athletes/${a.id}`}
                      firstName={a.firstName}
                      lastName={a.lastName}
                      lastFeedbackDate={a.lastFeedbackDate}
                    />
                  ))}
                  {meetings.length > meetingsShown.length ? (
                    <Row
                      href={allAthletesHref}
                      label={fill(d.allAthletes, { n: meetings.length })}
                    />
                  ) : null}
                </List>
              )}
            </Group>

            <Group heading={d.recentActivity}>
              {activity.length === 0 ? (
                <EmptyLine>{d.noActivity}</EmptyLine>
              ) : (
                <List>
                  {activity.map((item, i) => (
                    <Row
                      key={i}
                      href={
                        item.type === "scoring"
                          ? `/athletes/${item.athleteId}?tab=scoring`
                          : athleteTabHref(item.athleteId, "conversations")
                      }
                      label={item.athleteName}
                      secondary={
                        item.type === "scoring"
                          ? fill(d.activity.scoring, { kata: item.kataName })
                          : fill(d.activity.feedback, {
                              n: item.meetingNumber,
                              form: nl.feedback.list.formTypes[item.formType],
                            })
                      }
                      value={shortDate(item.date, locale, "short", now)}
                      valueTone="muted"
                    />
                  ))}
                </List>
              )}
            </Group>
          </div>
        </div>
      </ScreenMain>
    </Screen>
  );
}
