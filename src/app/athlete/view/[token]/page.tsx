import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { AthleteAnswers } from "@/components/display/athlete-answers";
import { AthleteCompetitions } from "@/components/display/athlete-competitions";
import { AthleteHeader } from "@/components/display/athlete-header";
import { FeedbackDetail } from "@/components/display/feedback-detail";
import { PortalBlocked } from "@/components/display/portal-blocked";
import {
  PortalColumn,
  PortalDisclosure,
  PortalDisclosureList,
} from "@/components/display/portal-parts";
import {
  type PortalSection,
  PortalSections,
} from "@/components/display/portal-sections";
import {
  KataRepertoire,
  type KataRepertoireItem,
} from "@/components/display/kata-repertoire";
import { StatsOverview } from "@/components/display/stats-overview";
import {
  ReelPlayer,
  type ReelPlayerClip,
} from "@/components/clips/reel-player";
import { TrainingSummaryCard } from "@/components/training/training-summary-card";
import { pillClass, primaryClass } from "@/components/ui/actions";
import { EmptyLine, Group, groupClass } from "@/components/ui/grouped-list";
import { isPortalBlocked } from "@/features/athletes/consent";
import { signedIframeUrl } from "@/features/clips/lib/playback";
import { playableReelClips } from "@/features/feedback/reel-order";
import { getTrainingSummary } from "@/features/training/page-data";
import { addDays, todayIso, weekStartOf } from "@/features/training/vli";
import { buildAthleteStats } from "@/lib/athlete-stats";
import { calculateAge, getCategories } from "@/lib/categories";
import { getAthleteByViewToken } from "@/lib/queries/athletes";
import { getAthleteCompetitions } from "@/lib/queries/competitions";
import {
  getCompletedFeedbackForms,
  getFeedbackActionItemsByFeedbackIds,
  getFeedbackClipsByFeedbackIds,
  getFeedbackGoalsByFeedbackIds,
  getFeedbackKataRatingsByAthlete,
  getPendingPrepareForm,
} from "@/lib/queries/feedback";
import { getAthleteKata, getKataLibrary } from "@/lib/queries/kata";
import {
  getLatestCardsPerKata,
  getScoringHistory,
  getScoringSeriesByKata,
} from "@/lib/queries/scoring";
import { listSessions } from "@/lib/queries/training";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";

// ISR — the portal is read-only; a short window keeps it fresh after edits.
export const revalidate = 300;

// Every `?tab=` value the portal has ever linked to. Scorekaarten live under Kata
// (as on the coach side), so `scoring` opens the Kata section.
const TABS = [
  "overview",
  "kata",
  "scoring",
  "feedback",
  "competitions",
  "training",
] as const;
type Tab = (typeof TABS)[number];
type Section = Exclude<Tab, "scoring">;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const nl = await getMessages();
  const a = await getAthleteByViewToken(token);
  // Don't leak a blocked minor's name in the tab title.
  const title =
    a && !isPortalBlocked(a)
      ? `${nl.portal.title}, ${a.firstName} ${a.lastName}`
      : nl.portal.title;
  // Never index the portal; never follow links out of it.
  return { title, robots: { index: false, follow: false } };
}

export default async function PortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ tab?: string; scoreKata?: string }>;
}) {
  const { token } = await params;
  const { tab, scoreKata } = await searchParams;
  const nl = await getMessages();
  const locale = await getLocale();
  const a = await getAthleteByViewToken(token);
  if (!a) notFound();
  // AVG/GDPR: under-16 without recorded parental consent → no data shown.
  if (isPortalBlocked(a)) return <PortalBlocked />;

  const activeTab: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : "overview";
  const activeSection: Section = activeTab === "scoring" ? "kata" : activeTab;
  const today = todayIso();
  const weekStart = weekStartOf(today);

  const [
    repertoire,
    latestCards,
    seriesByKata,
    feedback,
    competitions,
    kataLib,
    feedbackKataRatings,
    pendingPrepare,
    trainingSummary,
    weekSessions,
  ] = await Promise.all([
    getAthleteKata(a.id),
    getLatestCardsPerKata(a.id),
    getScoringSeriesByKata(a.id),
    getCompletedFeedbackForms(a.id),
    getAthleteCompetitions(a.id),
    getKataLibrary(),
    getFeedbackKataRatingsByAthlete(a.id),
    getPendingPrepareForm(a.id),
    getTrainingSummary(a.id),
    listSessions(a.id, weekStart, addDays(weekStart, 6)),
  ]);
  const kataNames = new Map(kataLib.map((k) => [k.id, k.name]));

  // Parent-meeting reels for completed gesprekken. Tokens are minted server-side;
  // the page is already consent-gated (isPortalBlocked above), so reel playback
  // rides that same gate — no separate per-video check (decision 2026-06-24).
  const feedbackIds = feedback.map((f) => f.id);
  const [reelsByForm, goalsByForm, actionsByForm] = await Promise.all([
    getFeedbackClipsByFeedbackIds(feedbackIds),
    getFeedbackGoalsByFeedbackIds(feedbackIds),
    getFeedbackActionItemsByFeedbackIds(feedbackIds),
  ]);
  const reelPlayers = new Map<string, ReelPlayerClip[]>();
  for (const f of feedback) {
    const ready = playableReelClips(reelsByForm.get(f.id) ?? []);
    if (ready.length === 0) continue;
    reelPlayers.set(
      f.id,
      await Promise.all(
        ready.map(async (c) => ({
          clipId: c.clipId,
          caption: c.caption,
          label: c.label,
          kataName: c.kataName,
          iframeUrl: await signedIframeUrl(c.assetId, c.status),
        })),
      ),
    );
  }

  const stats = buildAthleteStats({
    competitions,
    repertoire,
    latestCards,
    feedback,
    kataNames,
    latestActions: (actionsByForm.get(feedback[0]?.id ?? "") ?? []).map(
      (it) => it.text,
    ),
  });

  const lastDateByKata = new Map(
    latestCards.map((c) => [c.kataId, c.assessmentDate]),
  );
  // Kata level = latest card's (derived) overall impression; no card → null → "—".
  const profByKata = new Map(
    latestCards.map((c) => [c.kataId, c.overallImpression]),
  );
  const kataItems: KataRepertoireItem[] = repertoire.map((item) => ({
    ...item,
    proficiency: profByKata.get(item.kataId) ?? null,
    lastAssessmentDate: lastDateByKata.get(item.kataId) ?? null,
    trend: seriesByKata.get(item.kataId) ?? [],
  }));

  // The selected kata's scoring history (same selection as the coach page).
  const repertoireKataIds = repertoire.map((r) => r.kataId);
  const selectedKataId =
    scoreKata && repertoireKataIds.includes(scoreKata)
      ? scoreKata
      : (repertoireKataIds[0] ?? null);
  const history = selectedKataId
    ? await getScoringHistory(a.id, selectedKataId)
    : [];

  const age = calculateAge(new Date(a.dateOfBirth));
  const categories = getCategories(new Date(a.dateOfBirth));
  const p = nl.portal;
  const tabs = nl.nav.athleteTabs;
  const base = `/athlete/view/${token}`;
  const kataHref =
    scoreKata && selectedKataId === scoreKata
      ? `${base}?tab=kata&scoreKata=${scoreKata}`
      : `${base}?tab=kata`;

  // The overview as PDF. From `md` a pill in the page header (where the coach pages
  // keep theirs); on the phone it stays at the top of the overview.
  const pdfLink = (
    <a
      href={`/api/athlete/view/${token}/pdf`}
      target="_blank"
      rel="noopener"
      className={pillClass()}
    >
      {nl.common.downloadPdf}
    </a>
  );

  const overview = (
    <>
      <div className="flex justify-end md:hidden">{pdfLink}</div>
      <StatsOverview
        stats={stats}
        physical={{
          heightCm: a.heightCm,
          weightKg: a.weightKg,
          physicalNotes: a.physicalNotes,
        }}
        mode="public"
      />
    </>
  );

  const kata = (
    <KataRepertoire
      items={kataItems}
      mode="public"
      history={history}
      selectedKataId={selectedKataId}
    />
  );

  const training = (
    <TrainingSummaryCard
      summary={trainingSummary}
      href={`${base}/training`}
      sessions={weekSessions}
      today={today}
      prefetch={false}
    />
  );

  const competitionsSection = (
    <AthleteCompetitions
      rows={competitions}
      kataNames={kataNames}
      mode="public"
      latestCompletedMeetingDate={feedback[0]?.meetingDate ?? null}
    />
  );

  const conversations = (
    <>
      {pendingPrepare ? (
        <Group heading={p.open}>
          {pendingPrepare.status === "awaiting_athlete" ? (
            <div
              className={groupClass(
                "surface",
                "gap-3 px-4 py-3.5 md:flex-row md:items-center md:justify-between",
              )}
            >
              <p className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
                {p.prepareCta}
              </p>
              {/* Plain <a>: no prefetch of the rate-limited prepare page. */}
              <a
                href={`/feedback/prepare/${pendingPrepare.prepareToken}`}
                className={primaryClass()}
              >
                {p.prepareOpen}
              </a>
            </div>
          ) : (
            <PortalDisclosure label={p.preparePending}>
              <AthleteAnswers
                form={pendingPrepare}
                kataRatings={feedbackKataRatings.get(pendingPrepare.id) ?? []}
              />
            </PortalDisclosure>
          )}
        </Group>
      ) : null}

      {feedback.length === 0 ? (
        <EmptyLine>{nl.feedback.empty}</EmptyLine>
      ) : (
        <Group heading={p.done}>
          <PortalDisclosureList>
            {feedback.map((form) => {
              const reel = reelPlayers.get(form.id);
              return (
                <PortalDisclosure
                  key={form.id}
                  label={p.meetingTitle
                    .replace("{n}", String(form.meetingNumber))
                    .replace(
                      "{date}",
                      formatDate(form.meetingDate, locale, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      }),
                    )}
                  secondary={p.meetingMeta
                    .replace("{type}", nl.feedback.list.formTypes[form.formType])
                    .replace("{season}", form.season)}
                >
                  <FeedbackDetail
                    form={form}
                    kataRatings={feedbackKataRatings.get(form.id) ?? []}
                    goals={goalsByForm.get(form.id) ?? []}
                    actions={actionsByForm.get(form.id) ?? []}
                    showMeta={false}
                  />
                  {reel ? (
                    <Group heading={nl.feedback.reel.title} as="h3">
                      <ReelPlayer clips={reel} />
                    </Group>
                  ) : null}
                </PortalDisclosure>
              );
            })}
          </PortalDisclosureList>
        </Group>
      )}
    </>
  );

  const content: Record<Section, ReactNode> = {
    overview,
    kata,
    training,
    competitions: competitionsSection,
    feedback: conversations,
  };
  const sections: PortalSection[] = (
    [
      ["overview", tabs.overview, `${base}?tab=overview`],
      ["kata", tabs.kata, kataHref],
      ["training", tabs.training, `${base}?tab=training`],
      ["competitions", tabs.competitions, `${base}?tab=competitions`],
      ["feedback", tabs.conversations, `${base}?tab=feedback`],
    ] as const
  ).map(([key, label, href]) => ({ key, label, href, content: content[key] }));

  return (
    <PortalColumn>
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground">{p.title}</p>
        <AthleteHeader
          firstName={a.firstName}
          lastName={a.lastName}
          age={age}
          categories={categories}
          beltRank={a.beltRank}
          isActive={a.isActive}
          mode="public"
          actions={pdfLink}
          className="max-md:[&>div+div]:hidden"
        />
      </div>
      <div className="flex flex-col gap-3.5 md:gap-6">
        <PortalSections
          label={nl.nav.athleteSections.replace("{name}", a.firstName)}
          sections={sections}
          initial={activeSection}
        />
      </div>
    </PortalColumn>
  );
}
