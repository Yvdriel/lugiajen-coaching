"use client";

import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { PortalTrack } from "@/components/display/portal-parts";

export type PortalSection = {
  key: string;
  label: string;
  /** The section's own `?tab=` URL: opened without script, shared, refreshed. */
  href: string;
  content: ReactNode;
};

/**
 * The portal's section switch. Every section is rendered on the server; a tap
 * swaps the visible one in place and rewrites `?tab=` without a request, so the
 * rate-limited portal is fetched once per visit.
 */
export function PortalSections({
  label,
  sections,
  initial,
}: {
  label: string;
  sections: PortalSection[];
  initial: string;
}) {
  const [active, setActive] = useState(initial);
  const current = sections.find((s) => s.key === active) ?? sections[0];
  const track = useRef<HTMLDivElement>(null);
  // On the phone the track scrolls sideways: keep the current section in view.
  useEffect(() => {
    track.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [active]);

  function pick(e: MouseEvent<HTMLAnchorElement>, section: PortalSection) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    e.preventDefault();
    setActive(section.key);
    window.history.replaceState(null, "", section.href);
  }

  return (
    <>
      <div ref={track} className="contents">
        <PortalTrack
          label={label}
          items={sections.map((s) => ({
            href: s.href,
            label: s.label,
            current: s.key === current?.key,
            onClick: (e) => pick(e, s),
          }))}
        />
      </div>
      <div className="flex flex-col gap-3.5 md:gap-6">{current?.content}</div>
    </>
  );
}
