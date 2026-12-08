"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useOptimistic, useState, useTransition } from "react";
import { TrendSparkline } from "@/components/charts/trend-sparkline";
import { ScoreHistoryTable } from "@/components/display/score-history-table";
import { RemoveKataButton } from "@/components/kata/remove-kata-button";
import {
  CardNotes,
  CardSwitch,
  CardWhen,
  deltaSaid,
  fill,
  NoCards,
  ScoringBody,
  shortDate,
} from "@/components/kata/scoring-view";
import { PrimaryLink, TextLink, textLinkClass } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import {
  EmptyLine,
  Group,
  groupClass,
  List,
  Row,
  Surface,
  type Tone,
} from "@/components/ui/grouped-list";
import { Delta, NumberBadge } from "@/components/ui/marks";
import { PanelBox, SidePanel } from "@/components/ui/panel";
import { Screen, ScreenMain } from "@/components/ui/screen";
import { useLocale, useMessages } from "@/i18n/client";
import type { AthleteKataItem } from "@/lib/queries/kata";
import type { ScoringCardRow } from "@/lib/queries/scoring";
import { cn } from "@/lib/utils";
import type { Locale, Messages } from "@/messages";

export type KataRepertoireViewItem = AthleteKataItem & {
  proficiency: number | null;
  lastAssessmentDate: string | null;
  trend: number[];
};

type Mode = "coach" | "public";

/** Video under Kata: one group per repertoire kata (by kata id) and the rest after it. */
export type KataVideos = {
  byKata: Record<string, ReactNode>;
  rest?: ReactNode;
};

function lastDelta(trend: number[]): number {
  return trend.length >= 2 ? trend[trend.length - 1] - trend[trend.length - 2] : 0;
}

function metaFor(item: KataRepertoireViewItem, nl: Messages): string {
  const k = nl.kata;
  return [
    item.roundOrder != null
      ? `${k.round} ${item.roundOrder}`
      : item.isCompetitionKata
        ? null
        : k.developmentGroup,
    `${k.flexCategory.toLowerCase()} ${item.flexibilityCategory}`,
  ]
    .filter(Boolean)
    .join(", ");
}

function ariaFor(item: KataRepertoireViewItem, nl: Messages, locale: Locale): string {
  const k = nl.kata;
  const delta = lastDelta(item.trend);
  return [
    item.kataName,
    item.roundOrder != null
      ? `${k.round.toLocaleLowerCase(locale)} ${item.roundOrder}`
      : item.isCompetitionKata
        ? null
        : k.developmentGroup.toLocaleLowerCase(locale),
    item.proficiency != null
      ? [fill(k.scoreAria, { score: item.proficiency }), deltaSaid(delta, nl)]
          .filter(Boolean)
          .join(", ")
      : k.noAssessment.toLocaleLowerCase(locale),
  ]
    .filter(Boolean)
    .join(", ");
}

/** The latest overall impression of a kata without its cards: value, delta, date, trend. */
function KataSummary({ item, tone }: { item: KataRepertoireViewItem; tone: Tone }) {
  const nl = useMessages();
  const locale = useLocale();
  const delta = lastDelta(item.trend);
  if (item.proficiency == null) {
    return (
      <p className={groupClass(tone, "px-4 py-3 text-muted-foreground md:px-3")}>
        {nl.kata.noAssessment}
      </p>
    );
  }
  return (
    <div className={groupClass(tone, "gap-2 px-4 py-3 md:px-3")}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span>{nl.scoring.criteria.overallImpression}</span>
          {item.lastAssessmentDate ? (
            <span className="text-[13px] leading-[18px] text-muted-foreground">
              {fill(nl.scoring.assessedOnShort, {
                date: shortDate(item.lastAssessmentDate, locale),
              })}
            </span>
          ) : null}
        </span>
        <span className="flex flex-none items-baseline gap-2 tabular-nums">
          <span className="text-[22px] leading-7 font-bold">{item.proficiency}</span>
          <Delta value={delta} label={deltaSaid(delta, nl)} className="text-[13px]" />
        </span>
      </div>
      {item.trend.length >= 2 ? (
        <TrendSparkline values={item.trend} width={240} height={40} />
      ) : null}
    </div>
  );
}

/** Edit, print and remove for the coach; the page's own actions when no athlete id is known. */
function KataActions({
  item,
  athleteId,
  scored,
  actionNode,
  className,
}: {
  item: KataRepertoireViewItem;
  athleteId?: string;
  scored: boolean;
  actionNode?: ReactNode;
  className?: string;
}) {
  const nl = useMessages();
  const k = nl.kata;
  if (athleteId) {
    return (
      <div className={cn("flex flex-col items-start gap-1", className)}>
        <div className="flex flex-wrap gap-x-5">
          <TextLink
            href={`/athletes/${athleteId}?tab=kata&scoreKata=${item.kataId}&editKata=${item.id}`}
          >
            {k.editKata}
          </TextLink>
          {scored ? (
            <a
              href={`/api/athletes/${athleteId}/scoring/${item.kataId}/pdf`}
              target="_blank"
              rel="noopener"
              className={textLinkClass("max-md:hidden")}
            >
              {k.printCard}
            </a>
          ) : null}
        </div>
        <RemoveKataButton athleteId={athleteId} id={item.id} label={k.removeFromRepertoire} />
      </div>
    );
  }
  if (!actionNode) return null;
  return <div className={cn("flex flex-wrap items-center gap-2", className)}>{actionNode}</div>;
}

export function KataRepertoireView({
  items,
  mode,
  actionNodes,
  athleteId,
  history,
  selectedKataId,
  addKata,
  header,
  videos,
}: {
  items: KataRepertoireViewItem[];
  mode: Mode;
  actionNodes?: Record<string, ReactNode>;
  athleteId?: string;
  history?: ScoringCardRow[];
  selectedKataId?: string | null;
  addKata?: ReactNode;
  header?: ReactNode;
  videos?: KataVideos;
}) {
  const nl = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const k = nl.kata;
  const coach = mode === "coach";

  const ids = items.map((i) => i.kataId);
  const fromUrl = params.get("scoreKata");
  // The kata the server loaded `history` for: the same rule as the profile and portal pages.
  const serverSelected =
    selectedKataId ??
    history?.[0]?.kataId ??
    (fromUrl && ids.includes(fromUrl) ? fromUrl : (ids[0] ?? null));

  const [picked, setPicked] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useOptimistic(serverSelected);
  const [pending, startTransition] = useTransition();
  const selectedId = history
    ? optimistic
    : picked && ids.includes(picked)
      ? picked
      : serverSelected;
  const selected = items.find((i) => i.kataId === selectedId) ?? null;

  const [card, setCard] = useState<{ kataId: string | null; index: number }>({
    kataId: selectedId,
    index: 0,
  });
  const cards = history ?? [];
  const index =
    card.kataId === selectedId ? Math.min(card.index, Math.max(cards.length - 1, 0)) : 0;
  const onIndex = (i: number) => setCard({ kataId: selectedId, index: i });

  function select(id: string) {
    if (!history) {
      setPicked(id);
      return;
    }
    startTransition(() => {
      setOptimistic(id);
      const q = new URLSearchParams(params.toString());
      q.set("scoreKata", id);
      // An open edit form belongs to the kata that was selected before.
      q.delete("editKata");
      router.replace(`${pathname}?${q.toString()}`, { scroll: false });
    });
  }

  const stale = Boolean(history) && (pending || selectedId !== serverSelected);
  const newCardHref =
    coach && athleteId && selected ? `/athletes/${athleteId}/kata/${selected.kataId}/score` : undefined;
  const scored = selected?.proficiency != null || cards.length > 0;

  const competition = items.filter((i) => i.isCompetitionKata);
  const development = items.filter((i) => !i.isCompetitionKata);
  const groups = [
    { key: "competition", heading: k.competitionGroup, rows: competition },
    { key: "development", heading: k.developmentGroup, rows: development },
  ].filter((g) => g.rows.length > 0);

  const video = videos ? (
    <>
      {selected ? videos.byKata[selected.kataId] : null}
      {videos.rest}
    </>
  ) : null;

  const listColumn = (
    <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 md:gap-6">
      {items.length === 0 ? <EmptyLine>{k.empty}</EmptyLine> : null}

      {groups.map((g) => (
        <Group key={g.key} heading={g.heading} className="max-md:hidden">
          <List>
            {g.rows.map((item) => {
              const sel = item.kataId === selectedId;
              const delta = lastDelta(item.trend);
              return (
                <Row
                  key={item.id}
                  onClick={() => select(item.kataId)}
                  selected={sel}
                  chevron={false}
                  aria-label={ariaFor(item, nl, locale)}
                  leading={
                    item.roundOrder != null ? (
                      <NumberBadge className={cn(sel && "md:bg-card md:text-foreground")}>
                        {item.roundOrder}
                      </NumberBadge>
                    ) : undefined
                  }
                  label={<span className={cn(sel && "font-semibold")}>{item.kataName}</span>}
                  secondary={
                    item.lastAssessmentDate
                      ? shortDate(item.lastAssessmentDate, locale)
                      : k.noAssessment
                  }
                  trailing={
                    item.proficiency != null ? (
                      <span className="flex items-baseline gap-1.5 tabular-nums">
                        <span className="font-semibold">{item.proficiency}</span>
                        <span className="w-[30px] text-[13px]">
                          <Delta
                            value={delta}
                            className={cn(sel && "md:text-primary-foreground")}
                          />
                        </span>
                      </span>
                    ) : undefined
                  }
                />
              );
            })}
          </List>
        </Group>
      ))}

      {items.length > 0 ? (
        <Group heading={k.repertoireHeading} className="md:hidden">
          <div className="grid grid-cols-2 gap-1.5">
            {items.map((item) => {
              const sel = item.kataId === selectedId;
              const delta = lastDelta(item.trend);
              const sub =
                item.proficiency == null
                  ? k.noAssessment
                  : item.roundOrder == null && !item.isCompetitionKata
                    ? k.developmentGroup
                    : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={sel}
                  aria-label={ariaFor(item, nl, locale)}
                  onClick={() => select(item.kataId)}
                  className={cn(
                    "flex min-h-[60px] min-w-0 flex-col justify-center gap-0.5 rounded-xl px-3 py-2 text-left",
                    sel ? "bg-primary text-primary-foreground" : "bg-card",
                    FOCUS,
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {item.roundOrder != null ? (
                      <span
                        className={cn(
                          "flex size-5 flex-none items-center justify-center rounded-full text-[13px] font-semibold text-foreground tabular-nums",
                          sel ? "bg-card" : "bg-ground",
                        )}
                      >
                        {item.roundOrder}
                      </span>
                    ) : null}
                    <span className="truncate text-[15px] leading-5 font-semibold">
                      {item.kataName}
                    </span>
                  </span>
                  <span className="flex items-baseline gap-1.5 text-[13px] leading-[18px] tabular-nums">
                    {item.proficiency != null ? (
                      <>
                        <span className="font-semibold">{item.proficiency}</span>
                        <Delta value={delta} className={cn(sel && "text-primary-foreground")} />
                      </>
                    ) : null}
                    {sub ? (
                      <span className={sel ? "text-primary-foreground" : "text-muted-foreground"}>
                        {sub}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </Group>
      ) : null}

      {addKata}

      {video ? (
        <div id="video" className={cn("flex scroll-mt-4 flex-col gap-3.5 md:gap-6", selected && "max-md:hidden")}>
          {video}
        </div>
      ) : null}
    </div>
  );

  const itemNotes = (inSheet: boolean) =>
    coach && selected?.notes ? (
      <Group heading={k.notes} as="h3" flush={inSheet} className={inSheet ? undefined : "md:hidden"}>
        {inSheet ? (
          <PanelBox className="whitespace-pre-wrap">{selected.notes}</PanelBox>
        ) : (
          <Surface className="text-[17px] leading-[22px] whitespace-pre-wrap">{selected.notes}</Surface>
        )}
      </Group>
    ) : null;

  const detailColumn = selected ? (
    <div
      className={cn(
        "flex min-w-0 flex-[999_1_400px] flex-col gap-3.5 md:gap-6",
        !history && "md:hidden",
      )}
    >
      <div className="flex flex-col pt-2 md:hidden">
        <p className="text-muted-foreground">{metaFor(selected, nl)}</p>
        <h2 className="text-[22px] leading-7 font-bold tracking-[-0.01em]">{selected.kataName}</h2>
        <p className="text-muted-foreground">{k.splits[selected.flexibilityCategory]}</p>
      </div>

      {history ? (
        <div
          aria-busy={stale || undefined}
          className={cn(
            "flex flex-col gap-3.5 transition-opacity md:gap-6",
            stale && "opacity-50",
          )}
        >
          {cards.length === 0 ? (
            <Group heading={<span className="max-md:hidden">{selected.kataName}</span>} as="h3">
              <NoCards mode={mode} />
            </Group>
          ) : (
            <ScoringBody
              history={cards}
              index={index}
              onIndex={onIndex}
              kataName={selected.kataName}
              mode={mode}
              newCardHref={newCardHref}
              sheetHoldsCard
              table={<ScoreHistoryTable history={cards} />}
            />
          )}
        </div>
      ) : (
        <div className="md:hidden">
          <KataSummary item={selected} tone="surface" />
        </div>
      )}

      {itemNotes(false)}

      {video ? (
        <div id="video-phone" className="flex scroll-mt-4 flex-col gap-3.5 md:hidden">
          {video}
        </div>
      ) : null}

      <KataActions
        item={selected}
        athleteId={coach ? athleteId : undefined}
        scored={scored}
        actionNode={coach ? actionNodes?.[selected.id] : undefined}
        className="px-4 md:hidden"
      />
    </div>
  ) : null;

  const sheet = selected ? (
    <SidePanel
      label={fill(k.sheetLabel, { name: selected.kataName })}
      caption={metaFor(selected, nl)}
      title={selected.kataName}
      meta={k.splits[selected.flexibilityCategory]}
      className={cn(
        "max-md:hidden",
        !header &&
          "md:mx-0 md:mb-0 md:flex-[1_1_300px] lg:static lg:my-0 lg:h-auto lg:flex-none lg:overflow-visible",
      )}
    >
      {newCardHref ? (
        <PrimaryLink href={newCardHref} size="pill" className="self-start">
          {nl.scoring.newCard}
        </PrimaryLink>
      ) : null}

      {history ? (
        <div
          aria-busy={stale || undefined}
          className={cn("flex flex-col gap-5 transition-opacity", stale && "opacity-50")}
        >
          {cards.length > 0 ? (
            <>
              <div className="flex flex-col gap-2">
                <CardSwitch history={cards} index={index} onChange={onIndex} />
                <CardWhen history={cards} index={index} />
              </div>
              {cards[index] ? <CardNotes card={cards[index]} mode={mode} /> : null}
            </>
          ) : (
            <p className="text-muted-foreground">
              {coach ? k.notScoredSheet : nl.scoring.noCards}
            </p>
          )}
        </div>
      ) : (
        <KataSummary item={selected} tone="ground" />
      )}

      {itemNotes(true)}

      <KataActions
        item={selected}
        athleteId={coach ? athleteId : undefined}
        scored={scored}
        actionNode={coach ? actionNodes?.[selected.id] : undefined}
        className="mt-auto"
      />
    </SidePanel>
  ) : null;

  const main = (
    <div className="flex flex-wrap items-start gap-3.5 md:gap-6">
      {listColumn}
      {detailColumn}
    </div>
  );

  if (header) {
    return (
      <Screen>
        <ScreenMain>
          {header}
          {main}
        </ScreenMain>
        {sheet}
      </Screen>
    );
  }
  // Inside a page column (the portal): the sheet beside the repertoire, the history under both.
  return (
    <div className="flex min-w-0 flex-col gap-3.5 md:gap-6">
      <div className="flex flex-wrap items-start gap-3.5 md:gap-6">
        {listColumn}
        {sheet}
      </div>
      {detailColumn ? <div className="flex">{detailColumn}</div> : null}
    </div>
  );
}
