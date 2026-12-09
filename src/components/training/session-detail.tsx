import { Fragment, type ReactNode } from "react";
import {
  badges,
  countText,
  num,
  type Reader,
  slotWhen,
  statusText,
  title,
} from "@/components/training/session-view";
import {
  RowLabel,
  RowSecondary,
  SwitchItem,
  TransitionDivider,
  WorkoutHeaderItem,
} from "@/components/training/rest-pills";
import { Group, List, Row, StatTile, Surface } from "@/components/ui/grouped-list";
import { DoneBadge } from "@/components/ui/marks";
import type { SessionWithVli } from "@/features/training/context";
import { blockGroups, durationMin, fill, fmtRest, sessionStatus } from "@/features/training/day-view";
import { SPLIT_SIZE } from "@/features/training/vli";
import { getLocale, getMessages } from "@/i18n/server";
import type { BlockRow } from "@/lib/queries/training";

/**
 * One session in full: heading, status, the numbers, then every block by part.
 * Controls come in as slots so the page binds its own action. Coach notes on a block
 * only in coach mode.
 */
export async function SessionDetail({
  session: s,
  planWeek,
  today,
  reader,
  statusControl,
  blockControls,
}: {
  session: SessionWithVli;
  planWeek: { index: number; character: string } | null;
  today: string;
  reader: Reader;
  statusControl?: ReactNode;
  blockControls?: (b: BlockRow) => ReactNode;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const t = nl.athlete.training;
  const status = sessionStatus(s);
  const count = countText(s, t);
  const minutes = durationMin(s);
  const meta = [planWeek ? `${t.planWeek} ${planWeek.index}` : null, badges(s)].filter(Boolean).join(", ");
  const kataNames = new Map<string, string>();
  for (const b of s.blocks) if (b.kataId && b.kataName) kataNames.set(b.kataId, b.kataName);
  const missing = [
    ...new Set(s.missingTimings.map((m) => `${kataNames.get(m.kataId) ?? ""} ${m.index}/${SPLIT_SIZE[m.split]}`.trim())),
  ];
  const byId = new Map(s.blocks.map((b) => [b.id, b]));

  return (
    <>
      <div className="flex flex-col">
        <p className="text-muted-foreground">{slotWhen(s.date, today, locale, t)}</p>
        <h2 className="text-[22px] leading-7 font-bold tracking-[-0.01em]">{title(s, t)}</h2>
        {meta ? <p className="text-muted-foreground">{meta}</p> : null}
      </div>

      <Surface className="min-h-[52px] flex-row items-center justify-between gap-3 py-2">
        <span className="flex min-w-0 items-center gap-2.5">
          {status === "logged" ? <DoneBadge size="sm" /> : null}
          <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
            {statusText(s, today, locale, reader, t)}
          </span>
        </span>
        {statusControl ?? (count ? <span className="flex-none text-muted-foreground tabular-nums">{count}</span> : null)}
      </Surface>

      <Group heading={status === "logged" ? t.done : t.planned}>
        <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
          <StatTile tone="surface" value={num(s.vli.volume, locale)} label={t.volume} />
          <StatTile tone="surface" value={num(s.vli.load, locale)} label={t.load} />
          <StatTile
            tone="surface"
            value={s.vli.intensity == null ? "" : num(s.vli.intensity, locale)}
            label={t.intensity}
          />
          <StatTile
            tone="surface"
            value={minutes == null ? "" : `${minutes} ${t.min}`}
            label={t.duration}
          />
        </div>
        {missing.length > 0 ? (
          <p className="px-4 pt-2 text-[13px] leading-[18px] text-muted-foreground">
            {t.missingTimings} {missing.join(", ")}
          </p>
        ) : null}
      </Group>

      {s.notes ? (
        <Group heading={t.notes}>
          <Surface className="whitespace-pre-wrap">{s.notes}</Surface>
        </Group>
      ) : null}

      {blockGroups(s.blocks, t).map((g, gi) => (
        <Group key={g.part} heading={g.head}>
          {gi > 0 && s.transitionSec > 0 ? (
            <TransitionDivider
              label={fill(t.day.transition, { t: fmtRest(s.transitionSec) })}
              className="order-first -mt-1 pb-2"
            />
          ) : null}
          <List className={g.header ? "divide-y-0" : undefined}>
            {g.header ? <WorkoutHeaderItem header={g.header} t={t} /> : null}
            {g.rows.map((r) => {
              const b = byId.get(r.id);
              const controls = b && blockControls ? blockControls(b) : null;
              const coachNote = reader.mode === "coach" ? b?.coachNotes : null;
              const row = (
                <Row
                  key={r.id}
                  label={<RowLabel row={r} />}
                  secondary={<RowSecondary row={r} t={t} />}
                  value={r.value || undefined}
                  was={r.planNote ?? undefined}
                >
                  {coachNote ? (
                    <span className="text-[13px] leading-[18px] whitespace-pre-wrap text-muted-foreground">
                      {`${t.coachNotes}: ${coachNote}`}
                    </span>
                  ) : null}
                  {controls ? <div className="flex flex-wrap items-center gap-x-5 gap-y-1">{controls}</div> : null}
                </Row>
              );
              return r.switchAfter ? (
                <Fragment key={r.id}>
                  {row}
                  <SwitchItem time={r.switchAfter} t={t} />
                </Fragment>
              ) : (
                row
              );
            })}
          </List>
        </Group>
      ))}
    </>
  );
}
