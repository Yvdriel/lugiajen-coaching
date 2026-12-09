import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AthleteAnswers } from "@/components/display/athlete-answers";
import { CompetitionReflectionFields } from "@/components/forms/competition-reflection-fields";
import { AthletePrepForm } from "@/components/forms/athlete-prep-form";
import { FormSectionTitle } from "@/components/forms/feedback-fields";
import {
  PortalColumn,
  PortalNotice,
  pairScreenClass,
} from "@/components/display/portal-parts";
import { Group, List, Row, Surface } from "@/components/ui/grouped-list";
import { DoneBadge } from "@/components/ui/marks";
import { PanelBox, SidePanel } from "@/components/ui/panel";
import {
  PageHeader,
  Screen,
  ScreenMain,
  SectionTitle,
} from "@/components/ui/screen";
import {
  markPrepareOpened,
  submitAthletePreparation,
} from "@/features/feedback/actions";
import {
  type CompetitionPrepItem,
  loadMeetingCompetitions,
  toPrepItems,
} from "@/features/feedback/competitions";
import { showsCompetitionSection } from "@/features/feedback/form-type";
import { loadReview } from "@/features/feedback/review";
import { feedbackToValues, kataRatingValues } from "@/features/feedback/values";
import { getAthleteById } from "@/lib/queries/athletes";
import {
  getFeedbackByPrepareToken,
  getFeedbackKataRatings,
} from "@/lib/queries/feedback";
import { getAthleteKata } from "@/lib/queries/kata";
import { getMessages } from "@/i18n/server";

// Dynamic (no ISR) so markPrepareOpened runs on every real visit and the status
// branch reflects the latest state. Never indexed (the token lives in the URL).
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const nl = await getMessages();
  return { title: nl.prepare.title, robots: { index: false, follow: false } };
}

/** One centered column for the states without a form (link invalid, already held). */
function NoticeScreen({ children }: { children: ReactNode }) {
  return (
    <main>
      <PortalColumn>{children}</PortalColumn>
    </main>
  );
}

export default async function PreparePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const nl = await getMessages();
  const p = nl.prepare;

  const form = await getFeedbackByPrepareToken(token);
  if (!form) {
    return (
      <NoticeScreen>
        <PageHeader title={p.title} />
        <PortalNotice title={nl.error.notFound}>{p.notFound}</PortalNotice>
      </NoticeScreen>
    );
  }

  const athlete = await getAthleteById(form.athleteId);
  if (!athlete) notFound();

  // First-open audit (set-once; safe to call regardless of status).
  await markPrepareOpened(token);

  // Competition reflection items (CADET+ only). Coach feedback is stripped by
  // `toPrepItems`, so nothing coach-private reaches this public surface.
  const loadPrepItems = async (): Promise<CompetitionPrepItem[]> =>
    showsCompetitionSection(form.formType)
      ? toPrepItems(
          await loadMeetingCompetitions({
            id: form.id,
            athleteId: form.athleteId,
            meetingDate: form.meetingDate,
            createdAt: form.createdAt,
          }),
        )
      : [];

  // Already met — the coach finished this gesprek; the link is spent.
  if (form.status === "completed") {
    return (
      <NoticeScreen>
        <PageHeader caption={athlete.firstName} title={p.title} />
        <PortalNotice title={p.alreadyDone} />
      </NoticeScreen>
    );
  }

  // Already submitted — one-shot: show their answers read-only (no re-edit).
  if (form.status === "athlete_submitted") {
    const [kataRatings, competitions, review] = await Promise.all([
      getFeedbackKataRatings(form.id),
      loadPrepItems(),
      loadReview(form.athleteId, {
        id: form.id,
        meetingDate: form.meetingDate,
        createdAt: form.createdAt,
      }),
    ]);
    // The athlete's own check of the previous gesprek's open points, as sent.
    const f = nl.feedback;
    const checked = [
      ...review.goals.map((g) => ({ ...g, context: null })),
      ...review.actions.map((a) => ({
        ...a,
        context: a.kataName ?? f.actions.general,
      })),
    ].flatMap((it) =>
      it.athleteDisposition ? [{ ...it, claim: it.athleteDisposition }] : [],
    );
    const sent = (
      <div role="status" className="flex items-start gap-2.5">
        <DoneBadge size="sm" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="font-semibold">{p.submitted}</span>
          <span className="text-muted-foreground">{p.submittedHint}</span>
        </span>
      </div>
    );
    return (
      <main data-public-width="pair">
        <Screen className={pairScreenClass}>
          <ScreenMain className="md:pt-8">
            <div className="flex w-full max-w-[760px] flex-col gap-3.5 md:gap-8">
              <PageHeader caption={athlete.firstName} title={p.title} />
              <Surface className="flex flex-col gap-2 md:hidden">
                {sent}
                <p className="text-muted-foreground">{p.locked}</p>
              </Surface>
              <section className="flex flex-col gap-2 md:gap-4">
                <SectionTitle title={p.yourAnswers} size="sheet" />
                <div className="flex flex-col gap-3.5 md:gap-6">
                  {checked.length > 0 ? (
                    <Group heading={f.review.title} as="h3">
                      <List>
                        {checked.map((it) => (
                          <Row
                            key={it.id}
                            label={it.text}
                            secondary={it.context ?? undefined}
                            value={f.disposition[it.claim]}
                            valueTone="strong"
                          >
                            {it.athleteReason ? (
                              <span className="whitespace-pre-wrap">
                                {f.review.reason}: {it.athleteReason}
                              </span>
                            ) : null}
                          </Row>
                        ))}
                      </List>
                    </Group>
                  ) : null}
                  <AthleteAnswers form={form} kataRatings={kataRatings} />
                </div>
              </section>
              {competitions.length > 0 ? (
                <section className="flex flex-col gap-2 md:gap-4">
                  <FormSectionTitle
                    title={nl.feedback.competitionSection.heading}
                  />
                  <CompetitionReflectionFields
                    competitions={competitions}
                    readOnly
                  />
                </section>
              ) : null}
            </div>
          </ScreenMain>
          {/* As tall as its content: nothing to pin to the bottom here. */}
          <SidePanel
            label={p.sentTitle}
            title={p.sentTitle}
            className="max-md:hidden lg:h-auto lg:max-h-[calc(100dvh-2rem)]"
          >
            <PanelBox>{sent}</PanelBox>
            <p className="text-muted-foreground">{p.locked}</p>
          </SidePanel>
        </Screen>
      </main>
    );
  }

  // awaiting_athlete — the editable Side A form, preceded by the self-review of the
  // previous meeting's open items (re-derived server-side from the athlete).
  const repertoire = (await getAthleteKata(form.athleteId)).map((k) => ({
    kataId: k.kataId,
    kataName: k.kataName,
  }));
  const [review, competitions] = await Promise.all([
    loadReview(form.athleteId, {
      id: form.id,
      meetingDate: form.meetingDate,
      createdAt: form.createdAt,
    }),
    loadPrepItems(),
  ]);

  return (
    <main data-public-width="pair">
      <AthletePrepForm
        formType={form.formType}
        repertoire={repertoire}
        review={review}
        competitions={competitions}
        defaultValues={{
          ...feedbackToValues(form),
          ...kataRatingValues(repertoire),
        }}
        action={submitAthletePreparation.bind(null, token)}
        header={
          <PageHeader
            caption={athlete.firstName}
            title={p.title}
            description={p.intro}
          />
        }
      />
    </main>
  );
}
