"use client";

import { useState } from "react";
import { type Claim, ClaimLine } from "@/components/display/feedback-rows";
import { EmptyLine, Group, List, StatTile } from "@/components/ui/grouped-list";
import { SegmentedChoice } from "@/components/ui/segmented";
import { useMessages } from "@/i18n/client";

export type CheckItem = {
  id: string;
  /** Muted line: the goal's category, or the action's kata ("Algemeen"). */
  context: string;
  text: string;
  claim: Claim;
  reason: string | null;
};

/**
 * The athlete's own check on a gesprek's goals and action items (given in the prepare
 * flow of the next gesprek): counts per claim, a filter to the partly or not achieved
 * points, and each point with its claim and quoted reason. Read-only.
 */
export function FeedbackCheck({
  goals,
  actions,
}: {
  goals: CheckItem[];
  actions: CheckItem[];
}) {
  const f = useMessages().feedback;
  const c = f.detail.check;
  const [filter, setFilter] = useState<"all" | "open">("all");

  const all = [...goals, ...actions];
  const count = (claim: Claim) => all.filter((i) => i.claim === claim).length;
  const keep = (i: CheckItem) => filter === "all" || i.claim !== "done";
  const shownGoals = goals.filter(keep);
  const shownActions = actions.filter(keep);

  return (
    <div className="flex flex-col gap-5 max-md:gap-3.5">
      <div className="grid grid-cols-3 gap-1.5 max-md:gap-2">
        <StatTile value={count("done")} label={f.disposition.done} className="max-md:rounded-[14px] max-md:bg-card" />
        <StatTile value={count("partly")} label={f.disposition.partly} className="max-md:rounded-[14px] max-md:bg-card" />
        <StatTile value={count("not_done")} label={f.disposition.not_done} className="max-md:rounded-[14px] max-md:bg-card" />
      </div>

      <SegmentedChoice
        label={c.filter}
        fill={false}
        className="self-start"
        options={[
          { value: "all", label: c.all },
          { value: "open", label: c.open },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {shownGoals.length > 0 ? (
        <CheckGroup heading={f.goals} items={shownGoals} contextFirst />
      ) : null}
      {shownActions.length > 0 ? (
        <CheckGroup heading={f.actionItems} items={shownActions} />
      ) : null}
      {shownGoals.length === 0 && shownActions.length === 0 ? (
        <EmptyLine className="md:px-0">{c.allDone}</EmptyLine>
      ) : null}

      <p className="text-muted-foreground max-md:px-4">{c.footer}</p>
    </div>
  );
}

function CheckGroup({
  heading,
  items,
  contextFirst,
}: {
  heading: string;
  items: CheckItem[];
  /** Goals show their category above the text, actions their kata under it. */
  contextFirst?: boolean;
}) {
  const f = useMessages().feedback;
  const context = (i: CheckItem) => (
    <span className="text-[13px] leading-[18px] text-muted-foreground">{i.context}</span>
  );
  return (
    <Group heading={heading} as="h3" className="md:[&>div]:px-0">
      <List tone="ground" className="max-md:rounded-[14px] max-md:bg-card">
        {items.map((i) => (
          <li key={i.id} className="flex flex-col gap-0.5 px-3 py-2.5 max-md:px-4">
            {contextFirst ? context(i) : null}
            <span className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
              {i.text}
            </span>
            {contextFirst ? null : context(i)}
            <ClaimLine claim={i.claim} word={f.disposition[i.claim]} reason={i.reason} />
          </li>
        ))}
      </List>
    </Group>
  );
}
