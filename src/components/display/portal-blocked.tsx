import { PortalColumn } from "@/components/display/portal-parts";
import { PageHeader } from "@/components/ui/screen";
import { getMessages } from "@/i18n/server";

/**
 * Shown on the public portal when an under-16 athlete has no recorded parental
 * consent (AVG/GDPR). Reveals no athlete data — just a neutral notice.
 */
export async function PortalBlocked() {
  const nl = await getMessages();
  return (
    <PortalColumn>
      <PageHeader
        caption={nl.portal.title}
        title={nl.portal.blockedTitle}
        description={nl.portal.blockedBody}
      />
    </PortalColumn>
  );
}
