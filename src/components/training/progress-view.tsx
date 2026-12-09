"use client";

import { type ReactNode, useState } from "react";
import { KataProgressChart, KataVolumeList } from "@/components/training/kata-progress-chart";
import { LoadStrip } from "@/components/training/load-strip";
import { day } from "@/components/training/session-view";
import {
  keyOf,
  splitLabel,
  TimingEditor,
  type TimingKey,
  TimingList,
} from "@/components/training/timing-pivot";
import { ViewBar } from "@/components/training/view-bar";
import { TextButton } from "@/components/ui/actions";
import { EmptyLine, Group, List, Surface } from "@/components/ui/grouped-list";
import { Screen, ScreenMain } from "@/components/ui/screen";
import { DetailSheet } from "@/components/ui/side-sheet";
import { fill } from "@/features/training/day-view";
import type { TrainingPageData } from "@/features/training/page-data";
import { SPLIT_SIZE } from "@/features/training/vli";
import { useLocale, useMessages } from "@/i18n/client";

type Props = {
  header: ReactNode;
  views: ReactNode;
  data: TrainingPageData;
  athleteId: string;
  mode: "coach" | "public";
};

/**
 * Progress (K7 / M7): load per week against the plan's target, volume per kata this
 * week, load per kata over time, and the section timings. The coach edits a kata's
 * timings in the side sheet (bottom sheet on the phone); the athlete only reads them.
 */
export function ProgressView({ header, views, data, athleteId, mode }: Props) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const x = t.screen;
  const progress = data.progress;
  const repertoire = (progress?.repertoire ?? []).map((r) => ({
    kataId: r.kataId,
    kataName: r.kataName,
    splits: r.splits,
  }));
  const first = repertoire.find((k) => k.splits.length > 0);
  const [sel, setSel] = useState<TimingKey | null>(first ? { kataId: first.kataId, split: first.splits[0] } : null);
  const [open, setOpen] = useState(false);
  const coach = mode === "coach";
  const pick = (k: TimingKey) => {
    setSel(k);
    setOpen(true);
  };

  const sessions = data.grid.days.flatMap((d) => d.sessions);
  const plan = data.plan;
  const date = (iso: string) => day(iso, locale, { day: "numeric", month: "long", year: "numeric" });
  const planLine = plan
    ? [
        fill(x.planRange, {
          from: date(plan.startDate),
          to: date(plan.endDate),
          n: plan.weeks.length || Math.ceil((Date.parse(plan.endDate) - Date.parse(plan.startDate) + 86_400_000) / 604_800_000),
        }),
        data.planWeek ? `${t.planWeek} ${data.planWeek.index}, ${data.planWeek.character}.` : null,
      ]
        .filter(Boolean)
        .join(" ")
    : null;

  // Kata in this week's sessions that lack a timing for a section they train.
  const missing = new Map<string, TimingKey & { name: string; sections: string[] }>();
  for (const s of sessions)
    for (const m of s.missingTimings) {
      const name = s.blocks.find((b) => b.kataId === m.kataId)?.kataName ?? "";
      const row = missing.get(m.kataId) ?? { kataId: m.kataId, split: m.split, name, sections: [] };
      const label = `${m.index}/${SPLIT_SIZE[m.split]}`;
      if (!row.sections.includes(label)) row.sections.push(label);
      missing.set(m.kataId, row);
    }
  const firstMissing = [...missing.values()].find((m) =>
    repertoire.some((k) => k.kataId === m.kataId && k.splits.includes(m.split)),
  );

  const selKata = sel ? repertoire.find((k) => k.kataId === sel.kataId) : undefined;

  return (
    <Screen>
      <ScreenMain>
        {header}
        <ViewBar
          title={
            <h2 className="text-[17px] leading-[22px] font-semibold">{plan ? plan.name : t.views.progress}</h2>
          }
          views={views}
          line={<p className="text-muted-foreground">{planLine ?? t.noPlan}</p>}
        />

        <div className="flex flex-col gap-3.5 md:flex-row md:flex-wrap md:items-start md:gap-6">
          <LoadStrip weeks={data.strip} weekStart={data.weekStart} plan={plan} className="md:min-w-80 md:flex-1" />
          <KataVolumeList
            sessions={sessions}
            kata={progress?.kata ?? []}
            weekStart={data.weekStart}
            className="md:min-w-80 md:flex-1"
          />
        </div>

        {progress && progress.kata.length > 0 ? (
          <Group heading={x.historyHeading} as="h3">
            <List>
              {progress.kata.map((k) => (
                <KataProgressChart key={k.kataId} kata={k} />
              ))}
            </List>
          </Group>
        ) : (
          <EmptyLine>{x.noRepertoire}</EmptyLine>
        )}

        {missing.size > 0 ? (
          <Surface className="flex flex-col gap-0.5">
            <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
              {t.missingTimings}{" "}
              {[...missing.values()].map((m) => `${m.name} ${m.sections.join(", ")}`).join("; ")}
            </span>
            <span className="text-muted-foreground">{x.missingWhy}</span>
            {coach && firstMissing ? (
              <TextButton className="self-start" onClick={() => pick(firstMissing)}>
                {fill(x.fillIn, { kata: firstMissing.name })}
              </TextButton>
            ) : null}
          </Surface>
        ) : null}

        {repertoire.length > 0 && progress ? (
          <TimingList
            repertoire={repertoire}
            timings={progress.timings}
            selected={coach && sel ? keyOf(sel) : null}
            onPick={coach ? pick : undefined}
          />
        ) : null}
      </ScreenMain>

      {coach && sel && selKata && progress ? (
        <DetailSheet
          label={fill(x.timingsOf, { kata: selKata.kataName })}
          caption={t.progress.timings}
          title={selKata.kataName}
          meta={fill(SPLIT_SIZE[sel.split] === 1 ? x.splitLineWhole : x.splitLine, {
            split: splitLabel(sel.split, t),
            n: SPLIT_SIZE[sel.split],
          })}
          barTitle={selKata.kataName}
          cancelLabel={x.close}
          open={open}
          onOpenChange={setOpen}
        >
          <TimingEditor
            key={keyOf(sel)}
            athleteId={athleteId}
            kata={selKata}
            split={sel.split}
            timings={progress.timings}
          />
        </DetailSheet>
      ) : null}
    </Screen>
  );
}
