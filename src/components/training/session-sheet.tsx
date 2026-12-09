"use client";

import { Fragment, type ReactNode } from "react";
import { type TrainingAction, SkipToggle } from "@/components/training/session-controls";
import {
  badges,
  countText,
  diffRows,
  onceRows,
  type Reader,
  slotWhen,
  statusText,
  title,
  num,
} from "@/components/training/session-view";
import { RestPills, SwitchItem, WorkoutHeaderItem } from "@/components/training/rest-pills";
import { PrimaryLink } from "@/components/ui/actions";
import { EmptyLine, List, Row, StatTile } from "@/components/ui/grouped-list";
import { DoneBadge } from "@/components/ui/marks";
import { PanelBox } from "@/components/ui/panel";
import { DetailSheet } from "@/components/ui/side-sheet";
import type { SessionWithVli } from "@/features/training/context";
import { blockGroups, durationMin, fill, sessionStatus } from "@/features/training/day-view";
import { SPLIT_SIZE } from "@/features/training/vli";
import { useLocale, useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

function Part({ heading, children, className }: { heading: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <h3 className="text-[13px] leading-[18px] text-muted-foreground">{heading}</h3>
      {children}
    </div>
  );
}

/**
 * The selected session beside the week or agenda (K3, K6): status, the athlete's
 * note, what went differently, the numbers and a link to the whole session. On the
 * phone it is the bottom sheet the page opens. Skipping is the coach's only write here.
 * `blocks` adds every block with its description, from `md` only (the week sheet shows
 * names and reps; on the phone the page lists the blocks itself).
 */
export function SessionSheet({
  session: s,
  today,
  reader,
  basePath,
  athleteId,
  action,
  open,
  onOpenChange,
  blocks = false,
}: {
  session: SessionWithVli | null;
  today: string;
  reader: Reader;
  basePath: string;
  athleteId: string;
  action?: TrainingAction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blocks?: boolean;
}) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const x = t.screen;

  if (!s) {
    return (
      <DetailSheet label={t.title} barTitle={t.title} cancelLabel={x.close} open={open} onOpenChange={onOpenChange}>
        <EmptyLine className="px-0">{x.pickSession}</EmptyLine>
      </DetailSheet>
    );
  }

  const status = sessionStatus(s);
  const when = slotWhen(s.date, today, locale, t);
  const count = countText(s, t);
  const diffs = diffRows(s, t);
  const minutes = durationMin(s);
  const kataNames = new Map<string, string>();
  for (const b of s.blocks) if (b.kataId && b.kataName) kataNames.set(b.kataId, b.kataName);
  const missing = [
    ...new Set(s.missingTimings.map((m) => `${kataNames.get(m.kataId) ?? ""} ${m.index}/${SPLIT_SIZE[m.split]}`.trim())),
  ];

  return (
    <DetailSheet
      label={fill(x.trainingOf, { when })}
      caption={when}
      title={title(s, t)}
      meta={badges(s)}
      barTitle={t.title}
      cancelLabel={x.close}
      open={open}
      onOpenChange={onOpenChange}
    >
      <PanelBox className="flex min-h-[52px] items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2.5">
          {status === "logged" ? <DoneBadge size="sm" /> : null}
          <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
            {statusText(s, today, locale, reader, t)}
          </span>
        </span>
        {status === "skipped" && action ? (
          <SkipToggle
            action={action}
            athleteId={athleteId}
            kind="session"
            id={s.id}
            skipped
            label={t.day.undo}
            className="-my-2 flex-none"
          />
        ) : count ? (
          <span className="flex-none text-muted-foreground tabular-nums">{count}</span>
        ) : null}
      </PanelBox>

      {s.athleteNotes ? (
        <Part heading={reader.mode === "coach" ? fill(x.noteOf, { name: reader.firstName }) : t.athleteNotes}>
          <PanelBox className="p-3 text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
            {s.athleteNotes}
          </PanelBox>
        </Part>
      ) : null}

      {diffs.length > 0 ? (
        <Part heading={x.different}>
          <List tone="ground">
            {diffs.map((d) => (
              <Row
                key={d.id}
                label={d.name}
                secondary={d.lines[0]}
                value={d.value}
                was={d.planNote ?? undefined}
                className="pl-3"
              />
            ))}
          </List>
        </Part>
      ) : status === "logged" && !s.athleteNotes ? (
        <p className="text-muted-foreground">{x.asPlanned}</p>
      ) : null}

      <Part heading={status === "logged" ? t.done : t.planned}>
        <div className="grid grid-cols-3 gap-1.5">
          <StatTile value={num(s.vli.volume, locale)} label={t.volume} />
          <StatTile value={num(s.vli.load, locale)} label={t.load} />
          <StatTile value={s.vli.intensity == null ? "" : num(s.vli.intensity, locale)} label={t.intensity} />
        </div>
        {minutes != null ? (
          <p className="text-[13px] leading-[18px] text-muted-foreground">{fill(x.duration, { n: minutes })}</p>
        ) : null}
        {missing.length > 0 ? (
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            {t.missingTimings} {missing.join(", ")}
          </p>
        ) : null}
      </Part>

      {s.notes ? (
        <Part heading={t.notes}>
          <PanelBox className="p-3 whitespace-pre-wrap">{s.notes}</PanelBox>
        </Part>
      ) : null}

      {reader.mode === "coach" && s.coachNotes ? (
        <Part heading={x.coachNote}>
          <PanelBox className="p-3 whitespace-pre-wrap">{s.coachNotes}</PanelBox>
        </Part>
      ) : null}

      {blocks
        ? blockGroups(s.blocks, t).map((g) => (
            <Part key={g.part} heading={g.head} className="max-md:hidden">
              <List tone="ground">
                {g.header ? <WorkoutHeaderItem header={g.header} t={t} /> : null}
                {onceRows(g).map((r) => (
                  <Fragment key={r.id}>
                    <Row
                      label={r.name}
                      secondary={
                        r.lines.length > 0 || r.rest ? (
                          <>
                            {r.lines.map((line, i) => (
                              <span key={`${i}-${line}`} className="block">
                                {line}
                              </span>
                            ))}
                            {r.rest ? <RestPills rest={r.rest} t={t} /> : null}
                          </>
                        ) : undefined
                      }
                      value={r.value || undefined}
                      was={r.planNote ?? undefined}
                      className="pl-3"
                    />
                  {r.switchAfter ? <SwitchItem time={r.switchAfter} t={t} /> : null}
                  </Fragment>
                ))}
              </List>
            </Part>
          ))
        : null}

      <div className="mt-auto flex flex-col gap-2 md:flex-row-reverse md:items-center md:justify-between">
        <PrimaryLink href={`${basePath}/${s.id}`}>{t.open}</PrimaryLink>
        {status === "open" && action ? (
          <SkipToggle
            action={action}
            athleteId={athleteId}
            kind="session"
            id={s.id}
            skipped={false}
            label={t.day.skipTraining}
          />
        ) : null}
      </div>
    </DetailSheet>
  );
}
