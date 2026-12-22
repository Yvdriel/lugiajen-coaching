import type { Route } from "next";
import { notFound } from "next/navigation";
import { ShareLinkButton } from "@/components/athletes/share-link-button";
import { FeedbackFormCadet } from "@/components/forms/feedback-form-cadet";
import { FeedbackFormJunior } from "@/components/forms/feedback-form-junior";
import { FeedbackFormSenior } from "@/components/forms/feedback-form-senior";
import { FeedbackFormU12 } from "@/components/forms/feedback-form-u12";
import { PrepareChoice } from "@/components/forms/prepare-choice";
import { AthleteShell } from "@/components/layout/athlete-shell";
import { athleteTabHref } from "@/components/layout/athlete-tabs";
import { PillLink } from "@/components/ui/actions";
import { FieldRow, Fields } from "@/components/ui/form-rows";
import { Group } from "@/components/ui/grouped-list";
import { SHEET_ROOM } from "@/components/ui/panel";
import { BackLink, Screen, ScreenMain, SectionTitle } from "@/components/ui/screen";
import { SegmentedNav } from "@/components/ui/segmented";
import { createFeedback } from "@/features/feedback/actions";
import {
  currentSeason,
  FORM_TYPES,
  isFormType,
  recommendedFormType,
} from "@/features/feedback/form-type";
import { loadReview } from "@/features/feedback/review";
import { transcriptionConfigured } from "@/features/transcripts/mistral";
import {
  blankFeedbackValues,
  kataRatingValues,
} from "@/features/feedback/values";
import { calculateAge, getCategories } from "@/lib/categories";
import { getAthleteById } from "@/lib/queries/athletes";
import { getAthleteKata } from "@/lib/queries/kata";
import { getMessages } from "@/i18n/server";

// The recorder on this page starts the transcription from a server action, and the
// run goes on after the answer (`after`). Both share this limit: 300 seconds, the most
// the plan allows. A 31 minute gesprek takes about 80 seconds to transcribe.
export const maxDuration = 300;

export default async function NewFeedbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string; prepare?: string }>;
}) {
  const nl = await getMessages();
  const f = nl.feedback;
  const { id } = await params;
  const { type, prepare } = await searchParams;
  const [a, kata] = await Promise.all([
    getAthleteById(id),
    getAthleteKata(id),
  ]);
  if (!a) notFound();

  const age = calculateAge(new Date(a.dateOfBirth));
  const formType = isFormType(type) ? type : recommendedFormType(age);
  // `prepare` absent → show the "let athlete prepare?" choice; `prepare=0` → the
  // in-person form (today's flow). "Yes" creates a draft via the choice component.
  const showChoice = prepare !== "0";
  const today = new Date().toISOString().slice(0, 10);
  const repertoire = kata.map((k) => ({ kataId: k.kataId, kataName: k.kataName }));
  // Review panel only renders on the in-person form (the prepared flow reviews via
  // the athlete prepare link first). No current meeting yet → pass null.
  const review = showChoice ? undefined : await loadReview(a.id, null);

  const conversationsHref = athleteTabHref(a.id, "conversations");
  const athlete = {
    ...a,
    age,
    categories: getCategories(new Date(a.dateOfBirth)),
  };

  const header = (
    <>
      <AthleteShell
        athlete={athlete}
        tab="conversations"
        back={{ href: conversationsHref, label: nl.nav.athleteTabs.conversations }}
        phoneTabs={false}
        actions={
          <>
            <ShareLinkButton token={a.viewToken} />
            {repertoire[0] ? (
              <PillLink href={`/athletes/${a.id}/kata/${repertoire[0].kataId}/score` as Route}>
                {nl.scoring.newCard}
              </PillLink>
            ) : null}
          </>
        }
      />
      <div className="flex flex-col gap-2">
        <BackLink href={conversationsHref} className="max-md:hidden">
          {f.form.backToConversations}
        </BackLink>
        <SectionTitle
          size="sheet"
          title={f.new}
          description={f.form.templates[formType]}
          className="max-md:px-4 max-md:pt-1.5"
        />
      </div>
    </>
  );

  const templateChoice = (
    <SegmentedNav
      label={f.template}
      size="sm"
      items={FORM_TYPES.map((t) => ({
        href: showChoice
          ? `/athletes/${a.id}/feedback/new?type=${t}`
          : `/athletes/${a.id}/feedback/new?type=${t}&prepare=0`,
        label: f.form.templates[t],
        current: formType === t,
      }))}
    />
  );

  if (showChoice) {
    return (
      <Screen>
        {/* No side sheet here: from `lg` the column keeps the room a `SidePanel` takes
            (340 or 360px plus its 16px margin), so the header pills line up with the
            other athlete screens; the rows keep the form width of the edit page. */}
        <ScreenMain className={SHEET_ROOM}>
          {header}
          <div className="flex w-full max-w-2xl flex-col gap-3.5 md:gap-6">
            <Group heading={f.form.thisMeeting}>
              <Fields>
                <FieldRow label={f.template} control="auto">
                  {templateChoice}
                </FieldRow>
              </Fields>
            </Group>
            <PrepareChoice
              athleteId={a.id}
              formType={formType}
              inPersonHref={
                `/athletes/${a.id}/feedback/new?type=${formType}&prepare=0` as Route
              }
            />
          </div>
        </ScreenMain>
      </Screen>
    );
  }

  const props = {
    athleteId: a.id,
    defaultValues: {
      ...blankFeedbackValues(today, currentSeason()),
      ...kataRatingValues(repertoire),
    },
    review,
    action: createFeedback,
    submitLabel: f.save,
    header,
    templateChoice,
    recorder: transcriptionConfigured() ? { initial: null } : undefined,
  };

  return formType === "U12" ? (
    <FeedbackFormU12 {...props} repertoire={repertoire} />
  ) : formType === "CADET" ? (
    <FeedbackFormCadet {...props} repertoire={repertoire} />
  ) : formType === "JUNIOR" ? (
    <FeedbackFormJunior {...props} repertoire={repertoire} />
  ) : (
    <FeedbackFormSenior {...props} repertoire={repertoire} />
  );
}
