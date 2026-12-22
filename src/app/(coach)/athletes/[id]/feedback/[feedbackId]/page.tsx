import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { FeedbackReelSection } from "@/components/clips/feedback-reel-section";
import { AthleteAnswers } from "@/components/display/athlete-answers";
import { CompetitionMeetingPanel } from "@/components/display/competition-meeting-panel";
import { type CheckItem, FeedbackCheck } from "@/components/display/feedback-check";
import { FeedbackDetail } from "@/components/display/feedback-detail";
import { NextGesprekButton } from "@/components/display/feedback-list";
import { LONG_DATE, SHORT_DATE } from "@/components/display/feedback-rows";
import {
  TranscriptSpeakers,
  TranscriptStatus,
  TranscriptView,
} from "@/components/display/transcript-view";
import { FeedbackFormCadet } from "@/components/forms/feedback-form-cadet";
import { FeedbackFormJunior } from "@/components/forms/feedback-form-junior";
import { FeedbackFormSenior } from "@/components/forms/feedback-form-senior";
import { FeedbackFormU12 } from "@/components/forms/feedback-form-u12";
import {
  DeleteDraftButton,
  PrepareLinkButton,
  SendPrepareLinkButton,
} from "@/components/forms/prepare-link-actions";
import { AthleteShell } from "@/components/layout/athlete-shell";
import { athleteTabHref } from "@/components/layout/athlete-tabs";
import { PillLink, pillClass, PrimaryLink } from "@/components/ui/actions";
import { EmptyLine } from "@/components/ui/grouped-list";
import { SHEET_ROOM, SidePanel } from "@/components/ui/panel";
import { BackLink, Screen, ScreenMain, SectionTitle } from "@/components/ui/screen";
import { SegmentedNav } from "@/components/ui/segmented";
import { Dock, DockNote } from "@/components/ui/side-sheet";
import { resolveRecipient } from "@/features/athletes/consent";
import { completeFeedback, updateFeedback } from "@/features/feedback/actions";
import { loadMeetingCompetitions } from "@/features/feedback/competitions";
import {
  recommendedFormType,
  showsCompetitionSection,
} from "@/features/feedback/form-type";
import { isReelEditable } from "@/features/feedback/reel-order";
import { loadReview } from "@/features/feedback/review";
import {
  feedbackToValues,
  kataRatingValues,
} from "@/features/feedback/values";
import { transcriptionConfigured } from "@/features/transcripts/mistral";
import {
  settledStatus,
  speakerNamer,
  speakerStats,
  toPlainText,
} from "@/features/transcripts/segments";
import { calculateAge, getCategories } from "@/lib/categories";
import { getAthleteById } from "@/lib/queries/athletes";
import {
  getFeedbackActionItems,
  getFeedbackById,
  getFeedbackForms,
  getFeedbackGoals,
  getFeedbackKataRatings,
} from "@/lib/queries/feedback";
import { getAthleteKata } from "@/lib/queries/kata";
import { getTranscriptByFeedbackId } from "@/lib/queries/transcripts";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";

// The recorder on this page starts the transcription from a server action, and the
// run goes on after the answer (`after`). Both share this limit: 300 seconds, the most
// the plan allows. A 31 minute gesprek takes about 80 seconds to transcribe.
export const maxDuration = 300;

export default async function FeedbackDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; feedbackId: string }>;
  searchParams: Promise<{ edit?: string; view?: string }>;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const { id, feedbackId } = await params;
  const { edit, view } = await searchParams;
  const [a, form, kata, kataRatings, goals, actions, allForms, transcript] = await Promise.all([
    getAthleteById(id),
    getFeedbackById(feedbackId),
    getAthleteKata(id),
    getFeedbackKataRatings(feedbackId),
    getFeedbackGoals(feedbackId),
    getFeedbackActionItems(feedbackId),
    getFeedbackForms(id),
    getTranscriptByFeedbackId(feedbackId),
  ]);
  if (!a || !form || form.athleteId !== a.id) notFound();

  const f = nl.feedback;
  const d = f.detail;
  // Can the prepare link be emailed? (consent gate + contact email on file)
  const recipient = resolveRecipient(a);
  const sendDisabledReason = recipient.ok
    ? undefined
    : recipient.reason === "consent"
      ? f.sendBlockedConsent
      : f.sendNoEmail;
  const isDraft = form.status === "awaiting_athlete";
  const isSubmitted = form.status === "athlete_submitted";
  const isCompleted = form.status === "completed";
  const editing = edit === "1" && !isDraft;
  // The recording of this gesprek, if there is one (coach-only).
  const transcriptStatus = transcript ? settledStatus(transcript) : null;
  const speakers = transcript ? speakerStats(transcript.segments) : [];
  const showTranscript = Boolean(transcript) && view === "transcript" && !editing;
  // Competition section (CADET+): the window of competitions since the previous
  // meeting, coach feedback paired with the athlete's reflection. Skipped for U12 and
  // for the bare draft (no meeting yet).
  const showCompetitions = showsCompetitionSection(form.formType) && !isDraft;
  const meetingCompetitions = showCompetitions
    ? await loadMeetingCompetitions({
        id: form.id,
        athleteId: a.id,
        meetingDate: form.meetingDate,
        createdAt: form.createdAt,
      })
    : [];
  // The reel may be curated only before the meeting; during (editing) + after
  // (completed) it is play-only.
  const reelEditable = isReelEditable(form.status, editing);
  const repertoire = kata.map((k) => ({ kataId: k.kataId, kataName: k.kataName }));
  // Pre-fill the dynamic action list from this meeting's own (non-carried) rows.
  const actionDefaults = actions
    .filter((it) => it.carriedFromActionId == null)
    .map((it) => ({ text: it.text, kataId: it.kataId }));
  // Review the previous meeting's open items while editing this one.
  const review = editing
    ? await loadReview(a.id, {
        id: form.id,
        meetingDate: form.meetingDate,
        createdAt: form.createdAt,
      })
    : undefined;

  // Editing a submitted draft IS the in-person meeting: finalize via completeFeedback
  // and soft-lock the athlete's Side A. Editing a completed form is a plain update.
  const props = {
    athleteId: a.id,
    feedbackId: form.id,
    defaultValues: {
      ...feedbackToValues(form),
      ...kataRatingValues(repertoire, kataRatings),
    },
    actionDefaults,
    review,
    action: isSubmitted ? completeFeedback : updateFeedback,
    submitLabel: isSubmitted ? f.complete : nl.common.save,
    lockSideA: isSubmitted,
    // Record this gesprek, or show where its recording stands.
    recorder:
      transcript && transcriptStatus
        ? {
            initial: {
              id: transcript.id,
              status: transcriptStatus,
              language: transcript.language,
              durationSec: transcript.durationSec,
              speakerCount: speakers.length,
            },
          }
        : transcriptionConfigured()
          ? { initial: null }
          : undefined,
  };

  const dob = new Date(a.dateOfBirth);
  const athlete = {
    id: a.id,
    firstName: a.firstName,
    lastName: a.lastName,
    beltRank: a.beltRank,
    age: calculateAge(dob),
    categories: getCategories(dob),
    isActive: a.isActive,
  };
  const listHref = athleteTabHref(a.id, "conversations");
  const selfHref = `/athletes/${a.id}/feedback/${form.id}`;
  const short = (value: Date) => formatDate(value, locale, SHORT_DATE);
  const name = a.firstName;

  const title = f.list.title
    .replace("{n}", String(form.meetingNumber))
    .replace("{date}", formatDate(form.meetingDate, locale, LONG_DATE));
  const description = [
    f.list.formTypes[form.formType],
    f.list.season.replace("{season}", form.season),
    isCompleted && form.completedAt
      ? f.list.completedOn.replace("{date}", short(form.completedAt))
      : d.state[form.status],
  ].join(", ");

  // The athlete's own check on this gesprek's goals and action items, given in the
  // prepare flow of the next one. Only points they answered.
  const goalLabel = (cat: (typeof goals)[number]["category"]): string =>
    cat === "main"
      ? form.formType === "U12"
        ? f.fields.goalMain
        : f.fields.goalMainProcess
      : cat === "performance"
        ? f.fields.goalPerformance
        : cat === "outcome"
          ? f.fields.goalOutcome
          : f.fields.kataFocus;
  const checkGoals: CheckItem[] = goals.flatMap((g) =>
    g.athleteDisposition
      ? [
          {
            id: g.id,
            context: goalLabel(g.category),
            text: g.text,
            claim: g.athleteDisposition,
            reason: g.athleteReason,
          },
        ]
      : [],
  );
  const checkActions: CheckItem[] = actions.flatMap((it) =>
    it.athleteDisposition
      ? [
          {
            id: it.id,
            context: it.kataName ?? f.actions.general,
            text: it.text,
            claim: it.athleteDisposition,
            reason: it.athleteReason,
          },
        ]
      : [],
  );
  const hasCheck = checkGoals.length + checkActions.length > 0;

  const headerActions =
    isCompleted && !editing ? (
      <>
        <a
          href={`/api/athletes/${a.id}/feedback/${form.id}/pdf`}
          target="_blank"
          rel="noopener"
          className={pillClass("max-md:hidden")}
        >
          {nl.common.pdf}
        </a>
        <PillLink href={`${selfHref}?edit=1`}>{nl.common.edit}</PillLink>
      </>
    ) : null;

  const competitionsSection = showCompetitions ? (
    <section className="flex flex-col gap-3.5 md:gap-6">
      <SectionTitle title={f.competitionSection.heading} />
      <CompetitionMeetingPanel
        competitions={meetingCompetitions}
        athleteName={name}
      />
    </section>
  ) : null;

  const header = (
    <>
      <AthleteShell
        athlete={athlete}
        tab="conversations"
        back={{ href: listHref, label: nl.nav.athleteTabs.conversations }}
        phoneTabs={false}
        actions={headerActions}
      />
      <BackLink href={listHref} className="max-md:hidden">
        {d.backToList}
      </BackLink>
      <SectionTitle
        title={editing ? f.edit : title}
        description={editing ? title : description}
      />
      {transcript && !editing ? (
        <SegmentedNav
          label={f.transcript.view}
          size="sm"
          className="self-start"
          items={[
            { href: selfHref, label: f.transcript.tabs.gesprek, current: !showTranscript },
            {
              href: `${selfHref}?view=transcript`,
              label: f.transcript.tabs.transcript,
              current: showTranscript,
            },
          ]}
        />
      ) : null}
    </>
  );
  // Clip reel: curate before the meeting; play-only during and after it.
  const reel = (
    <FeedbackReelSection
      feedbackId={form.id}
      athleteId={a.id}
      editable={reelEditable}
    />
  );

  if (editing) {
    // The form is the whole screen (its own side sheet and dock). Competitions and
    // the play-only reel follow the fields in its main column, at the column's width.
    const formProps = {
      ...props,
      header,
      after: (
        <>
          {competitionsSection}
          {reel}
        </>
      ),
    };
    return form.formType === "U12" ? (
      <FeedbackFormU12 {...formProps} repertoire={repertoire} />
    ) : form.formType === "CADET" ? (
      <FeedbackFormCadet {...formProps} repertoire={repertoire} />
    ) : form.formType === "JUNIOR" ? (
      <FeedbackFormJunior {...formProps} repertoire={repertoire} />
    ) : (
      <FeedbackFormSenior {...formProps} repertoire={repertoire} />
    );
  }

  let main: ReactNode;
  let panel: ReactNode = null;

  if (showTranscript && transcript && transcriptStatus) {
    // The transcript replaces the gesprek's own content; "Gesprek" switches back.
    if (transcriptStatus === "ready") {
      const nameOf = speakerNamer(transcript.segments, transcript.speakerNames, (n) =>
        f.transcript.speaker.replace("{n}", String(n)),
      );
      main = (
        <TranscriptView
          segments={transcript.segments}
          names={Object.fromEntries(speakers.map((s) => [s.id, nameOf(s.id)]))}
          durationSec={transcript.durationSec}
        />
      );
      if (speakers.length > 0) {
        panel = (
          <SidePanel label={f.transcript.speakersTitle} title={f.transcript.speakersTitle}>
            <TranscriptSpeakers
              id={transcript.id}
              speakers={speakers}
              picked={transcript.speakerNames}
              athleteName={name}
              text={toPlainText(transcript.segments, nameOf)}
              doneHref={selfHref}
            />
          </SidePanel>
        );
      }
    } else {
      main = (
        <TranscriptStatus
          id={transcript.id}
          status={transcriptStatus}
          durationSec={transcript.durationSec}
        />
      );
    }
    return (
      <Screen>
        <ScreenMain className={panel ? undefined : SHEET_ROOM}>
          {header}
          {main}
        </ScreenMain>
        {panel}
      </Screen>
    );
  }

  if (isDraft) {
    // Awaiting the athlete: nothing to read yet; link actions in the panel and dock.
    main = <EmptyLine>{d.awaitingEmpty}</EmptyLine>;
    const opened = form.athleteOpenedAt
      ? d.openedOn.replace(
          "{date}",
          formatDate(form.athleteOpenedAt, locale, {
            ...SHORT_DATE,
            hour: "2-digit",
            minute: "2-digit",
          }),
        )
      : d.notOpened;
    const token = form.prepareToken;
    const copyLink = (variant: "primary" | "text") =>
      token ? (
        <PrepareLinkButton
          token={token}
          variant={variant}
          className={variant === "text" ? "max-md:self-center md:mr-auto" : undefined}
        />
      ) : null;
    panel = (
      <SidePanel
        label={d.statusLabel}
        caption={title}
        title={d.awaitingTitle.replace("{name}", name)}
        meta={opened}
        phone="plain"
        // Phone: the status line is the dock's note; the head says only who it waits on.
        phoneTitle="heading"
      >
        <Dock>
          <DockNote className="md:hidden">{opened}</DockNote>
          {sendDisabledReason ? (
            // No email possible: the reason, then copying the link is the main action.
            <>
              <SendPrepareLinkButton
                athleteId={a.id}
                feedbackId={form.id}
                alreadySent={form.lastReminderAt != null}
                disabledReason={sendDisabledReason}
                className="md:mr-auto"
              />
              {copyLink("primary")}
            </>
          ) : (
            <>
              {copyLink("text")}
              <SendPrepareLinkButton
                athleteId={a.id}
                feedbackId={form.id}
                alreadySent={form.lastReminderAt != null}
                variant="primary"
              />
            </>
          )}
        </Dock>
        <DeleteDraftButton
          athleteId={a.id}
          feedbackId={form.id}
          className="max-md:px-4"
        />
      </SidePanel>
    );
  } else if (isSubmitted) {
    // Athlete prepared: preview their answers, then start the in-person meeting.
    const submitted = form.athleteSubmittedAt
      ? d.submittedOn.replace("{date}", short(form.athleteSubmittedAt))
      : undefined;
    main = (
      <section className="flex flex-col gap-3.5 md:gap-6">
        <SectionTitle
          title={name}
          description={d.athleteHint.replace(
            "{date}",
            formatDate(form.meetingDate, locale, SHORT_DATE),
          )}
        />
        <AthleteAnswers form={form} kataRatings={kataRatings} />
      </section>
    );
    panel = (
      <SidePanel
        label={d.statusLabel}
        caption={title}
        title={d.submittedTitle.replace("{name}", name)}
        meta={submitted}
        phone="plain"
        // Phone: the date is the dock's note; the head says only who filled it in.
        phoneTitle="heading"
      >
        <Dock>
          {submitted ? <DockNote className="md:hidden">{submitted}</DockNote> : null}
          <PrimaryLink href={`${selfHref}?edit=1`}>{f.startMeeting}</PrimaryLink>
        </Dock>
        <DeleteDraftButton
          athleteId={a.id}
          feedbackId={form.id}
          className="max-md:px-4"
        />
      </SidePanel>
    );
  } else {
    // A held gesprek: the screen's black button starts the next one (as on the tab).
    const next = (
      <NextGesprekButton
        athleteId={a.id}
        formType={recommendedFormType(athlete.age)}
        items={allForms}
        className="md:justify-start"
      />
    );
    main = (
      <FeedbackDetail
        form={form}
        kataRatings={kataRatings}
        goals={goals}
        actions={actions}
        athleteName={name}
        audience="coach"
        layout="stacked"
        showMeta={false}
        showClaims={!hasCheck}
      />
    );
    if (!hasCheck) main = <>{next}{main}</>;
    if (hasCheck) {
      panel = (
        <SidePanel
          label={d.check.title.replace("{name}", name)}
          caption={title}
          title={d.check.title.replace("{name}", name)}
          meta={d.check.intro.replace("{name}", name)}
          phone="plain"
        >
          {next}
          <FeedbackCheck goals={checkGoals} actions={checkActions} />
        </SidePanel>
      );
    }
  }

  return (
    <Screen>
      <ScreenMain className={panel ? undefined : SHEET_ROOM}>
        {header}
        {main}
        {competitionsSection}
        {reel}
      </ScreenMain>
      {panel}
    </Screen>
  );
}
