import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  PortalColumn,
  PortalNotice,
  PortalStatus,
  PublicFrame,
} from "@/components/display/portal-parts";
import { ConsentForm } from "@/components/forms/consent-form";
import { FOCUS } from "@/components/ui/focus";
import { Group, List } from "@/components/ui/grouped-list";
import { Chevron } from "@/components/ui/marks";
import { PageHeader } from "@/components/ui/screen";
import {
  AVG_AP_URL,
  PRIVACY_POLICY_URL,
} from "@/features/athletes/consent";
import { submitConsent } from "@/features/athletes/consent-actions";
import { getAthleteByConsentToken } from "@/lib/queries/athletes";
import { cn } from "@/lib/utils";
import { getMessages } from "@/i18n/server";

// Dynamic + never indexed: the token lives in the URL and the page is one-shot.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** The public-page frame (no layout on this route): brand line, ground, the column. */
async function Shell({ children }: { children: ReactNode }) {
  const nl = await getMessages();
  return (
    <PublicFrame brand={nl.app.name} className="flex flex-1 flex-col text-[15px] leading-5">
      <main>
        <PortalColumn>{children}</PortalColumn>
      </main>
    </PublicFrame>
  );
}

/** One explanation row: muted heading over the text (as the answer rows of P5). */
function InfoRow({ title, body }: { title: string; body: string }) {
  return (
    <li className="flex flex-col gap-1 px-4 py-3">
      <h2 className="text-[13px] leading-[18px] font-normal text-muted-foreground">{title}</h2>
      <p className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">{body}</p>
    </li>
  );
}

/** External link row: the chevron says it navigates (no underline); opens in a new tab. */
function LinkRow({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "flex min-h-[52px] items-center gap-3 py-2 pr-3 pl-4 md:min-h-11 md:py-2.5",
          FOCUS,
          "focus-visible:-outline-offset-2",
        )}
      >
        <span className="min-w-0 flex-1 text-[17px] leading-[22px] md:text-[15px] md:leading-5">
          {children}
        </span>
        <Chevron />
      </a>
    </li>
  );
}

export default async function ConsentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const nl = await getMessages();
  const c = nl.consent.page;
  const athlete = await getAthleteByConsentToken(token);

  if (!athlete) {
    return (
      <Shell>
        <PageHeader title={c.title} />
        <PortalNotice title={nl.error.notFound}>{c.invalid}</PortalNotice>
      </Shell>
    );
  }
  // Consent recorded (just now, or earlier) → thank-you card. Checked before expiry
  // so a consented parent always lands here, never on an "expired" notice.
  if (athlete.parentalConsentAt) {
    return (
      <Shell>
        <PageHeader title={c.title} />
        <PortalStatus title={c.submitted}>{c.submittedHint}</PortalStatus>
      </Shell>
    );
  }
  if (
    !athlete.consentTokenExpiresAt ||
    athlete.consentTokenExpiresAt < new Date()
  ) {
    return (
      <Shell>
        <PageHeader title={c.title} />
        <PortalNotice title={c.expiredTitle}>{c.expiredHint}</PortalNotice>
      </Shell>
    );
  }

  return (
    <Shell>
      <PageHeader
        title={c.title}
        description={`${c.intro} ${athlete.firstName} ${athlete.lastName}.`}
      />

      <div className="flex flex-col gap-3.5 md:gap-6">
        <List>
          <InfoRow title={c.dataTitle} body={c.data} />
          <InfoRow title={c.whyTitle} body={c.why} />
          <InfoRow title={c.whoTitle} body={c.who} />
          <InfoRow title={c.rightsTitle} body={c.rights} />
        </List>

        <Group heading={c.linksTitle}>
          <List>
            <LinkRow href={AVG_AP_URL}>{c.apLink}</LinkRow>
            {PRIVACY_POLICY_URL !== "#" ? (
              <LinkRow href={PRIVACY_POLICY_URL}>{c.privacyLink}</LinkRow>
            ) : null}
          </List>
        </Group>

        <ConsentForm action={submitConsent.bind(null, token)} />
      </div>
    </Shell>
  );
}
