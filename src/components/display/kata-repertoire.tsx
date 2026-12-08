import type { ReactNode } from "react";
import {
  type KataVideos,
  KataRepertoireView,
  type KataRepertoireViewItem,
} from "@/components/kata/kata-repertoire-view";
import type { ScoringCardRow } from "@/lib/queries/scoring";

/**
 * The Kata tab: the repertoire (competition kata in round order, then development kata)
 * with one kata selected. From `md` the selected kata fills a side sheet; on the phone
 * the repertoire is a grid of tiles and the selected kata follows inline.
 *
 * With only `items` the sheet shows the kata's latest overall impression and trend.
 * Pass `history` (the cards of the selected kata, newest first, as the page loads them
 * for `?scoreKata=`) to get the full history: overall impression, criteria, the table of
 * every card, and the card switch with strengths and improvements in the sheet. Picking
 * another kata then sets `?scoreKata=` so the page loads that kata's cards.
 *
 * Coach affordances: pass `athleteId` for the board's own links (Nieuwe beoordeling,
 * Kata bewerken, Print scorekaart, Uit repertoire verwijderen); otherwise the nodes from
 * `actions` sit at the bottom of the sheet. `mode="public"` shows no actions and no
 * coach notes.
 */
export type KataRepertoireItem = KataRepertoireViewItem;

export type KataRepertoireProps = {
  items: KataRepertoireItem[];
  mode?: "coach" | "public";
  actions?: (item: KataRepertoireItem) => ReactNode;
  /** Coach: enables the built-in new-card, edit, print and remove links. */
  athleteId?: string;
  /** Cards of the selected kata, newest first. */
  history?: ScoringCardRow[];
  /** The kata `history` belongs to, when the page picks it another way than `?scoreKata=`. */
  selectedKataId?: string | null;
  /** Rendered under the repertoire (the assign form). */
  addKata?: ReactNode;
  /** The athlete header. When given, the component renders the whole screen with the sheet at the right edge. */
  header?: ReactNode;
  /** Coach: video groups, the selected kata's first (on the phone under its history). */
  videos?: KataVideos;
};

export function KataRepertoire({
  items,
  mode = "coach",
  actions,
  athleteId,
  history,
  selectedKataId,
  addKata,
  header,
  videos,
}: KataRepertoireProps) {
  const actionNodes =
    mode === "coach" && actions
      ? Object.fromEntries(items.map((item) => [item.id, actions(item)]))
      : undefined;

  return (
    <KataRepertoireView
      items={items}
      mode={mode}
      actionNodes={actionNodes}
      athleteId={mode === "coach" ? athleteId : undefined}
      history={history}
      selectedKataId={selectedKataId}
      addKata={addKata}
      header={header}
      videos={mode === "coach" ? videos : undefined}
    />
  );
}
