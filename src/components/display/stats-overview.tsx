import type { ReactNode } from "react";
import { EmptyLine, Group, List, Row } from "@/components/ui/grouped-list";
import { NumberBadge } from "@/components/ui/marks";
import { Meter } from "@/components/ui/rating";
import { getMessages } from "@/i18n/server";
import type { AthleteStats } from "@/lib/athlete-stats";
import { cn } from "@/lib/utils";

/**
 * Pure presentational stats overview (convention 3). Renders the assembled
 * `AthleteStats` object (built by `lib/athlete-stats.ts`); fetches nothing.
 * `mode` gates sensitive data (physical notes hidden in public).
 *
 * `StatsOverview` lays every group out in two columns (the portal); the coach
 * profile places the single groups exported below in its own layout.
 */
export type StatsOverviewProps = {
  physical?: Physical;
  stats?: AthleteStats;
  mode?: "coach" | "public";
  className?: string;
};

type Physical = {
  heightCm: number | null;
  weightKg: number | null;
  physicalNotes: string | null;
};

const GOAL_KEYS = [
  "goalMain",
  "goalPerformance",
  "goalOutcome",
  "kataFocus",
] as const;

export async function StatsOverview({
  physical,
  stats,
  mode = "coach",
  className,
}: StatsOverviewProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-x-6 gap-y-3.5 md:gap-y-6",
        className,
      )}
    >
      <div className="flex min-w-0 flex-[999_1_400px] flex-col gap-3.5 md:gap-6">
        <RepertoireStatsGroup repertoire={stats?.repertoire ?? []} />
        <FocusGroup points={stats?.focusPoints ?? []} />
        <CompetitionStatsGroup stats={stats} />
      </div>
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 md:gap-6">
        <GoalsGroup goals={stats?.goals ?? null} />
        <PhysicalGroup physical={physical} mode={mode} />
      </div>
    </div>
  );
}

/** Competition kata with their level (latest card's overall impression). */
export async function RepertoireStatsGroup({
  repertoire,
}: {
  repertoire: AthleteStats["repertoire"];
}) {
  const nl = await getMessages();
  const o = nl.athlete.overview;
  return (
    <Group heading={o.currentRepertoire}>
      {repertoire.length === 0 ? (
        <EmptyLine>{o.noRepertoire}</EmptyLine>
      ) : (
        <List>
          {repertoire.map((k) => (
            <Row
              key={k.kataName}
              leading={k.roundOrder != null ? <NumberBadge>{k.roundOrder}</NumberBadge> : null}
              label={k.kataName}
              trailing={k.proficiency != null ? <Meter value={k.proficiency} /> : null}
              value={k.proficiency == null ? nl.kata.noAssessment : undefined}
              valueTone="muted"
            />
          ))}
        </List>
      )}
    </Group>
  );
}

/** Current focus points; `kata` names the kata a point belongs to, when known. */
export async function FocusGroup({
  points,
  kata,
  heading,
}: {
  points: string[];
  kata?: ReadonlyMap<string, string | null>;
  heading?: ReactNode;
}) {
  const nl = await getMessages();
  const o = nl.athlete.overview;
  return (
    <Group heading={heading ?? o.focusPoints}>
      {points.length === 0 ? (
        <EmptyLine>{o.noFocus}</EmptyLine>
      ) : (
        <List>
          {points.map((p) => (
            <Row key={p} label={p} secondary={kata?.get(p) ?? undefined} />
          ))}
        </List>
      )}
    </Group>
  );
}

/** Goals of the latest gesprek: muted goal kind over the goal text. */
export async function GoalsGroup({
  goals,
  heading,
}: {
  goals: AthleteStats["goals"];
  heading?: ReactNode;
}) {
  const nl = await getMessages();
  const o = nl.athlete.overview;
  const keys = GOAL_KEYS.filter((k) => goals?.[k]);
  return (
    <Group heading={heading ?? o.activeGoals}>
      {keys.length === 0 ? (
        <EmptyLine>{o.noGoals}</EmptyLine>
      ) : (
        <List>
          {keys.map((k) => (
            <LabelledLine key={k} label={nl.feedback.fields[k]}>
              {goals?.[k]}
            </LabelledLine>
          ))}
        </List>
      )}
    </Group>
  );
}

/** Competition numbers: totals, per competition type, wins and losses per round. */
export async function CompetitionStatsGroup({ stats }: { stats?: AthleteStats }) {
  const nl = await getMessages();
  const o = nl.athlete.overview;
  const comp = stats?.competition;
  if (!comp || comp.totalEvents === 0) {
    return (
      <Group heading={o.stats}>
        <EmptyLine>{o.noCompetitions}</EmptyLine>
      </Group>
    );
  }
  return (
    <>
      <Group heading={o.stats}>
        <List>
          <Row label={o.totalCompetitions} value={comp.totalEvents} valueTone="strong" />
          <Row
            label={o.podium}
            value={`${comp.podium.first}/${comp.podium.second}/${comp.podium.third}`}
            valueTone="strong"
          />
          {comp.mostKata ? <Row label={o.mostKata} value={comp.mostKata} /> : null}
        </List>
      </Group>
      {comp.byType.length > 0 ? (
        <Group heading={o.perType}>
          <List>
            {comp.byType.map((t) => (
              <Row key={t.type} label={nl.competition.types[t.type]} value={t.count} />
            ))}
          </List>
        </Group>
      ) : null}
      {comp.rounds.length > 0 ? (
        <Group heading={o.perRound}>
          <List>
            {comp.rounds.map((r) => (
              <Row
                key={r.labelKey}
                label={nl.competition.rounds[r.labelKey]}
                value={`${r.wins}–${r.losses}`}
              />
            ))}
          </List>
        </Group>
      ) : null}
    </>
  );
}

/** Height, weight and (coach only) physical notes. */
export async function PhysicalGroup({
  physical,
  mode = "coach",
}: {
  physical?: Physical;
  mode?: "coach" | "public";
}) {
  const nl = await getMessages();
  const o = nl.athlete.overview;
  const p = nl.athlete.profile;
  const notes = mode === "coach" ? physical?.physicalNotes?.trim() : null;
  return (
    <Group heading={o.physical}>
      <List>
        <Row
          label={o.height}
          value={physical?.heightCm ? p.cm.replace("{n}", String(physical.heightCm)) : p.unknown}
          valueTone={physical?.heightCm ? "default" : "muted"}
        />
        <Row
          label={o.weight}
          value={physical?.weightKg ? p.kg.replace("{n}", String(physical.weightKg)) : p.unknown}
          valueTone={physical?.weightKg ? "default" : "muted"}
        />
        {notes ? (
          <LabelledLine label={nl.athlete.fields.physicalNotes}>
            <span className="whitespace-pre-wrap">{notes}</span>
          </LabelledLine>
        ) : null}
      </List>
    </Group>
  );
}

/** A list row with a muted label above its text (goal kind, physical notes). */
function LabelledLine({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <li className="flex min-h-[60px] flex-col justify-center px-4 py-2 md:py-2.5">
      <span className="text-[13px] leading-[18px] text-muted-foreground">{label}</span>
      <span className="text-[17px] leading-[22px] break-words md:text-[15px] md:leading-5">
        {children}
      </span>
    </li>
  );
}
