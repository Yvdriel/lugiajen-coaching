import type { ReactNode } from "react";
import { PublicFrame } from "@/components/display/portal-parts";
import { getMessages } from "@/i18n/server";

/**
 * Quiet branded shell for the public athlete portal (Ch10): no sidebar, no nav,
 * no auth. Sits outside the `(coach)` group, so it inherits no session guard.
 * The brand line hides itself on the training day flow and follows the page's
 * width (`PublicFrame`).
 */
export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const nl = await getMessages();
  return <PublicFrame brand={nl.app.name}>{children}</PublicFrame>;
}
