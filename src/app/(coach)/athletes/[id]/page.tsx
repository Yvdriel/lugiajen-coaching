import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddNoteForm } from "@/components/athletes/add-note-form";
import {
  ConsentNotice,
  ProfileCompetitionsGroup,
  ProfileEmptyGroup,
  ProfileKataGroups,
  ProfileLatestMeeting,
  ProfileLearnings,
  ProfileNotes,
  ProfilePhysicalGroup,
  ProfilePrivacyGroup,
  shortDate,
} from "@/components/athletes/profile-overview";
import { ProfileScrollTo } from "@/components/athletes/profile-scroll-to";
import { ShareLinkButton } from "@/components/athletes/share-link-button";
import { AthleteCompetitions } from "@/components/display/athlete-competitions";
import { FeedbackList } from "@/components/display/feedback-list";
import {
  KataRepertoire,
  type KataRepertoireItem,
} from "@/components/display/kata-repertoire";
import {
  CompetitionStatsGroup,
  FocusGroup,
  GoalsGroup,
} from "@/components/display/stats-overview";
import { TrainingSummaryCard } from "@/components/training/training-summary-card";
import { ClipsGroup } from "@/components/clips/clips-tab";
import { AssignKataForm } from "@/components/kata/assign-kata-form";
import { AthleteKataEditForm } from "@/components/kata/athlete-kata-edit-form";
import { AthleteShell } from "@/components/layout/athlete-shell";
import { athleteTabFromParam, athleteTabHref } from "@/components/layout/athlete-tabs";
import { PillLink } from "@/components/ui/actions";
import { SHEET_ROOM, PanelBox, SidePanel } from "@/components/ui/panel";
import { Screen, ScreenMain } from "@/components/ui/screen";
import { recommendedFormType } from "@/features/feedback/form-type";
import { fill } from "@/features/training/day-view";
import { getTrainingSummary } from "@/features/training/page-data";
import { addDays, todayIso, weekStartOf } from "@/features/training/vli";
import { buildAthleteStats } from "@/lib/athlete-stats";
import { calculateAge, getCategories } from "@/lib/categories";
import { getAthleteById, getAthleteNotes } from "@/lib/queries/athletes";
import { getAthleteClips } from "@/lib/queries/clips";
import { getAthleteReflections } from "@/lib/queries/competition-reflections";
import { getAthleteCompetitions } from "@/lib/queries/competitions";
import {
  getFeedbackActionItems,
  getFeedbackForms,
} from "@/lib/queries/feedback";
import {
  getAthleteKata,
  getKataLibrary,
  getUnassignedKata,
} from "@/lib/queries/kata";
import {
  getLatestCardsPerKata,
  getScoringHistory,
  getScoringSeriesByKata,
} from "@/lib/queries/scoring";
import { listLearnings, listSessions } from "@/lib/queries/training";
import { getLocale, getMessages } from "@/i18n/server";

// `?tab=` values. Overzicht holds `notes` (its side sheet), Kata holds `scoring`
// and `clips`, Gesprekken is `feedback`; `training` keeps the summary for old links.
const TABS = [
  "overview",
  "kata",
  "scoring",
  "feedback",
  "competitions",
  "notes",
  "clips",
  "training",
] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const nl = await getMessages();
  const a = await getAthleteById((await params).id);
  return { title: a ? `${a.firstName} ${a.lastName}, ${nl.app.name}` : nl.app.name };
}

export default async function AthletePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    tab?: string;
    scoreKata?: string;
    editKata?: string;
  }>;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const { id } = await params;
  const { tab, scoreKata, editKata } = await searchParams;
  const a = await getAthleteById(id);
  if (!a) notFound();

  const view: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : "overview";
  const shellTab = athleteTabFromParam(view);
  const today = todayIso();
  const weekStart = weekStartOf(today);

  const [
    notes,
    repertoire,
    unassigned,
    latestCards,
    seriesByKata,
    feedback,
    competitions,
    kataLib,
    clips,
    learnings,
    trainingSummary,
    weekSessions,
  ] = await Promise.all([
    getAthleteNotes(id),
    getAthleteKata(id),
    getUnassignedKata(id),
    getLatestCardsPerKata(id),
    getScoringSeriesByKata(id),
    getFeedbackForms(id),
    getAthleteCompetitions(id),
    getKataLibrary(),
    getAthleteClips(id),
    listLearnings({ athleteId: id, includeGlobal: true, limit: 200 }),
    getTrainingSummary(id),
    listSessions(id, weekStart, addDays(weekStart, 6)),
  ]);
  const kataNames = new Map(kataLib.map((k) => [k.id, k.name]));
  // Latest meeting's action items (rows now) feed the focus-points panel.
  const latestActionRows = await getFeedbackActionItems(feedback[0]?.id ?? "");
  const latestActions = latestActionRows.map((it) => it.text);

  // Overzicht stats, assembled from already-loaded rows (convention 4, no re-query).
  const stats = buildAthleteStats({
    competitions,
    repertoire,
    latestCards,
    feedback,
    kataNames,
    latestActions,
  });

  const lastDateByKata = new Map(
    latestCards.map((c) => [c.kataId, c.assessmentDate]),
  );
  // Kata level = latest card's (derived) overall impression; no card → null.
  const profByKata = new Map(
    latestCards.map((c) => [c.kataId, c.overallImpression]),
  );
  const kataItems: KataRepertoireItem[] = repertoire.map((item) => ({
    ...item,
    proficiency: profByKata.get(item.kataId) ?? null,
    lastAssessmentDate: lastDateByKata.get(item.kataId) ?? null,
    trend: seriesByKata.get(item.kataId) ?? [],
  }));

  const editItem = editKata
    ? (repertoire.find((r) => r.id === editKata) ?? null)
    : null;

  // The Kata screen's selected kata: `?scoreKata=`, else the kata being edited, else the first.
  const repertoireKataIds = repertoire.map((r) => r.kataId);
  const selectedKataId =
    scoreKata && repertoireKataIds.includes(scoreKata)
      ? scoreKata
      : (editItem?.kataId ?? repertoireKataIds[0] ?? null);
  const history =
    shellTab === "kata" && selectedKataId
      ? await getScoringHistory(id, selectedKataId)
      : [];

  const athlete = {
    id: a.id,
    firstName: a.firstName,
    lastName: a.lastName,
    beltRank: a.beltRank,
    isActive: a.isActive,
    age: calculateAge(new Date(a.dateOfBirth)),
    categories: getCategories(new Date(a.dateOfBirth)),
  };
  const p = nl.athlete.profile;
  const newCardKata = shellTab === "kata" ? selectedKataId : (repertoireKataIds[0] ?? null);

  const actions = (
    <>
      <ShareLinkButton token={a.viewToken} />
      {newCardKata ? (
        <PillLink href={`/athletes/${a.id}/kata/${newCardKata}/score`}>
          {nl.scoring.newCard}
        </PillLink>
      ) : null}
      {/* Phone: "Atleet bewerken" is a row of Fysiek profiel, so the pills stay on one line
          and the tab row sits at the same height on every tab. */}
      {shellTab === "overview" ? (
        <PillLink href={`/athletes/${a.id}/edit`} className="max-md:hidden">
          {nl.common.edit}
        </PillLink>
      ) : null}
    </>
  );
  const shell = <AthleteShell athlete={athlete} tab={shellTab} actions={actions} />;

  if (shellTab === "overview") {
    const latest = feedback[0] ?? null;
    const goalCount = Object.values(stats.goals ?? {}).filter(Boolean).length;
    const actionKata = new Map(latestActionRows.map((r) => [r.text, r.kataName]));
    const latestMeeting = {
      athleteId: a.id,
      feedback: latest,
      goals: goalCount,
      actions: latestActionRows.length,
    };

    return (
      <Screen>
        <ScreenMain>
          {shell}
          <ConsentNotice athlete={a} />
          <div className="flex flex-wrap items-start gap-x-6 gap-y-3.5 md:gap-y-6">
            <div className="flex min-w-0 flex-[999_1_400px] flex-col gap-3.5 md:gap-6">
              <TrainingSummaryCard
                summary={trainingSummary}
                href={athleteTabHref(a.id, "training")}
                sessions={weekSessions}
                today={today}
              />
              <ProfileKataGroups
                athleteId={a.id}
                items={kataItems}
                library={kataLib}
                kataFocus={stats.goals?.kataFocus}
              />
              <ProfilePhysicalGroup athlete={a} />
            </div>
            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 md:gap-6">
              {stats.focusPoints.length > 0 ? (
                <FocusGroup points={stats.focusPoints} kata={actionKata} />
              ) : (
                <ProfileEmptyGroup heading={nl.athlete.overview.focusPoints}>
                  {nl.athlete.overview.noFocus}
                </ProfileEmptyGroup>
              )}
              {stats.goals ? (
                <GoalsGroup
                  goals={stats.goals}
                  heading={
                    latest
                      ? fill(p.goalsFrom, { date: shortDate(latest.meetingDate, locale) })
                      : undefined
                  }
                />
              ) : (
                <ProfileEmptyGroup heading={nl.athlete.overview.activeGoals}>
                  {nl.athlete.overview.noGoals}
                </ProfileEmptyGroup>
              )}
              <ProfileCompetitionsGroup athleteId={a.id} rows={competitions} />
              {competitions.length > 0 ? <CompetitionStatsGroup stats={stats} /> : null}
              <ProfilePrivacyGroup athlete={a} />
              <ProfileLatestMeeting {...latestMeeting} className="lg:hidden" />
            </div>
          </div>
        </ScreenMain>

        <SidePanel
          label={fill(p.notesAbout, { name: a.firstName })}
          title={nl.athlete.notes.title}
          phone="plain"
        >
          {/* Phone: one white group, its add row on top (opens the note sheet). */}
          <div
            id="notities"
            className="flex scroll-mt-4 flex-col max-md:overflow-hidden max-md:rounded-[14px] max-md:bg-card md:gap-5"
          >
            {a.notes ? (
              <PanelBox className="flex flex-col max-md:rounded-none max-md:border-t max-md:border-hairline max-md:bg-transparent max-md:px-4 max-md:py-3">
                <span className="text-[13px] leading-[18px] text-muted-foreground">
                  {nl.athlete.fields.notes}
                </span>
                <span className="whitespace-pre-wrap max-md:text-[17px] max-md:leading-[22px]">
                  {a.notes}
                </span>
              </PanelBox>
            ) : null}
            <AddNoteForm athleteId={a.id} />
            <ProfileNotes notes={notes} />
          </div>
          <ProfileLearnings athleteId={a.id} items={learnings} />
          <ProfileLatestMeeting
            {...latestMeeting}
            tone="ground"
            as="h3"
            className="mt-auto max-lg:hidden"
          />
        </SidePanel>
        {view === "notes" ? <ProfileScrollTo id="notities" /> : null}
      </Screen>
    );
  }

  if (shellTab === "kata") {
    const kataOptions = repertoire.map((r) => ({ id: r.kataId, name: r.kataName }));
    const inRepertoire = new Set(repertoireKataIds);
    const otherClips = clips.filter((c) => !c.kataId || !inRepertoire.has(c.kataId));
    const videos = {
      byKata: Object.fromEntries(
        repertoire.map((r) => [
          r.kataId,
          <ClipsGroup
            key={r.kataId}
            athleteId={a.id}
            clips={clips.filter((c) => c.kataId === r.kataId)}
            kataOptions={kataOptions}
            heading={fill(nl.clips.titleOf, { name: r.kataName })}
            empty={fill(nl.clips.emptyOf, { name: r.kataName })}
            defaultKataId={r.kataId}
            upload
          />,
        ]),
      ),
      rest:
        otherClips.length > 0 || repertoire.length === 0 ? (
          <ClipsGroup
            athleteId={a.id}
            clips={otherClips}
            kataOptions={kataOptions}
            heading={repertoire.length === 0 ? nl.clips.title : nl.clips.other}
            empty={nl.clips.empty}
            upload={repertoire.length === 0}
          />
        ) : null,
    };

    return (
      <>
        <KataRepertoire
          items={kataItems}
          mode="coach"
          athleteId={a.id}
          history={history}
          selectedKataId={selectedKataId}
          videos={videos}
          addKata={
            <AssignKataForm
              athleteId={a.id}
              options={unassigned.map((k) => ({ id: k.id, name: k.name }))}
            />
          }
          header={
            <>
              {shell}
              <ConsentNotice athlete={a} />
              {editItem ? (
                <AthleteKataEditForm key={editItem.id} athleteId={a.id} item={editItem} />
              ) : null}
            </>
          }
        />
        {view === "clips" ? <ProfileScrollTo id={["video-phone", "video"]} always /> : null}
      </>
    );
  }

  if (view === "competitions") {
    return (
      <AthleteCompetitions
        rows={competitions}
        kataNames={kataNames}
        reflections={await getAthleteReflections(id)}
        header={
          <>
            {shell}
            <ConsentNotice athlete={a} />
          </>
        }
      />
    );
  }

  return (
    <Screen>
      <ScreenMain className={SHEET_ROOM}>
        {shell}
        <ConsentNotice athlete={a} />

        {view === "feedback" ? (
          <FeedbackList
            items={feedback}
            next={{ athleteId: a.id, formType: recommendedFormType(athlete.age) }}
          />
        ) : null}

        {view === "training" ? (
          <TrainingSummaryCard
            summary={trainingSummary}
            href={athleteTabHref(a.id, "training")}
            sessions={weekSessions}
            today={today}
          />
        ) : null}
      </ScreenMain>
    </Screen>
  );
}
