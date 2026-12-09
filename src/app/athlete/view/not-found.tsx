import { PortalColumn, PortalNotice } from "@/components/display/portal-parts";
import { PageHeader } from "@/components/ui/screen";
import { getMessages } from "@/i18n/server";

/**
 * A portal link that no longer resolves. Stays inside the public shell: no button
 * into the coach app, which an athlete or parent cannot open. Same calm notice as
 * an expired consent link.
 */
export default async function PortalNotFound() {
  const nl = await getMessages();
  return (
    <main>
      <PortalColumn>
        <PageHeader title={nl.portal.title} />
        <PortalNotice title={nl.error.notFound}>{nl.prepare.notFound}</PortalNotice>
      </PortalColumn>
    </main>
  );
}
