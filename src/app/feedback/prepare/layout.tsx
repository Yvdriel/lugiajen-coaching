import type { ReactNode } from "react";
import { PublicFrame } from "@/components/display/portal-parts";
import { getMessages } from "@/i18n/server";

/**
 * Quiet branded shell for the public athlete-prepare page. Like the portal layout,
 * it sits outside the `(coach)` group, so it inherits no session guard.
 */
export default async function PrepareLayout({
  children,
}: {
  children: ReactNode;
}) {
  const nl = await getMessages();
  return (
    <PublicFrame brand={nl.app.name} className="text-[15px] leading-5">
      {children}
    </PublicFrame>
  );
}
