import type { FormType } from "@/features/feedback/form-type";
import {
  type CompetitionPrepItem,
  crBeforeField,
  crImprovementField,
  crLessonField,
  crNotesField,
  crPerformanceField,
  crRatingField,
  kataNotesField,
  kataScoreField,
  prepActionDispField,
  prepActionReasonField,
  prepGoalDispField,
  prepGoalReasonField,
} from "@/features/feedback/schema";
import { type FeedbackReview, type KataRepertoireItem, SIDE_A_ITEMS } from "./feedback-fields";

export type PrepProgressKey = "review" | "sideA" | "kata" | "competitions";
export type PrepProgressCount = { key: PrepProgressKey; done: number; total: number };
export type PrepProgressSection = PrepProgressCount & { label: string };

/**
 * How much of the prepare form is answered, per section, for the live count in the
 * side sheet and the dock. A review item counts once chosen (and, for "Deels" or
 * "Niet gehaald", once it has a reason); a kata once it has a score or a note.
 * Sections without items are left out. View-only: the server decides what is valid.
 */
export function prepProgress({
  formType,
  review,
  repertoire,
  competitions,
  values,
}: {
  formType: FormType;
  review: FeedbackReview;
  repertoire: KataRepertoireItem[];
  competitions: CompetitionPrepItem[];
  values: Record<string, string>;
}): PrepProgressCount[] {
  const has = (name: string) => (values[name] ?? "").trim() !== "";
  const reviewed = (dispField: string, reasonField: string) => {
    const disp = values[dispField] ?? "";
    return disp === "done" || (disp !== "" && has(reasonField));
  };

  const sections: Array<[PrepProgressKey, boolean[]]> = [
    [
      "review",
      [
        ...review.goals.map((g) => reviewed(prepGoalDispField(g.id), prepGoalReasonField(g.id))),
        ...review.actions.map((a) =>
          reviewed(prepActionDispField(a.id), prepActionReasonField(a.id)),
        ),
      ],
    ],
    ["sideA", SIDE_A_ITEMS[formType].map((it) => has(it.name))],
    [
      "kata",
      repertoire.map((k) => has(kataScoreField(k.kataId)) || has(kataNotesField(k.kataId))),
    ],
    [
      "competitions",
      competitions.flatMap((c) =>
        [
          crRatingField,
          crBeforeField,
          crPerformanceField,
          crImprovementField,
          crLessonField,
          crNotesField,
        ].map((field) => has(field(c.competitionId))),
      ),
    ],
  ];

  return sections
    .filter(([, items]) => items.length > 0)
    .map(([key, items]) => ({ key, done: items.filter(Boolean).length, total: items.length }));
}
