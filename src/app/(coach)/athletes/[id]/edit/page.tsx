import { notFound } from "next/navigation";
import { AthleteForm } from "@/components/forms/athlete-form";
import { AthleteShell } from "@/components/layout/athlete-shell";
import { athleteTabHref } from "@/components/layout/athlete-tabs";
import { BackLink, Screen, ScreenMain, SectionTitle } from "@/components/ui/screen";
import { updateAthlete } from "@/features/athletes/actions";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";
import { calculateAge, getCategories } from "@/lib/categories";
import { getAthleteById } from "@/lib/queries/athletes";

export default async function EditAthletePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const { id } = await params;
  const a = await getAthleteById(id);
  if (!a) notFound();

  const p = nl.athlete.privacy;
  const consentLine = a.parentalConsentAt
    ? `${p.consentGivenOn} ${formatDate(a.parentalConsentAt, locale)}${
        a.parentalConsentName ? `, ${p.consentBy} ${a.parentalConsentName}` : ""
      }.`
    : p.consentNotGiven;

  const dob = new Date(a.dateOfBirth);
  const overview = athleteTabHref(a.id, "overview");

  return (
    <Screen>
      <ScreenMain>
        <AthleteShell
          athlete={{
            id: a.id,
            firstName: a.firstName,
            lastName: a.lastName,
            beltRank: a.beltRank,
            isActive: a.isActive,
            age: calculateAge(dob),
            categories: getCategories(dob),
          }}
          tab="overview"
          back={{ href: overview, label: nl.nav.athleteTabs.overview }}
          phoneTabs={false}
        />
        <BackLink href={overview} className="max-md:hidden">
          {nl.athlete.form.backToOverview}
        </BackLink>
        <div className="flex w-full max-w-2xl flex-col gap-3.5 md:gap-6">
          <SectionTitle title={nl.athlete.edit} />
          <AthleteForm
            action={updateAthlete}
            athleteId={a.id}
            submitLabel={nl.common.save}
            consentLine={consentLine}
            cancelHref={overview}
            defaultValues={{
              firstName: a.firstName,
              lastName: a.lastName,
              dateOfBirth: a.dateOfBirth,
              gender: a.gender,
              beltRank: a.beltRank,
              yearsTraining: String(a.yearsTraining),
              yearsCompeting: a.yearsCompeting != null ? String(a.yearsCompeting) : "",
              heightCm: a.heightCm != null ? String(a.heightCm) : "",
              weightKg: a.weightKg != null ? String(a.weightKg) : "",
              notes: a.notes ?? "",
              physicalNotes: a.physicalNotes ?? "",
              contactEmail: a.contactEmail ?? "",
              isActive: a.isActive,
            }}
          />
        </div>
      </ScreenMain>
    </Screen>
  );
}
