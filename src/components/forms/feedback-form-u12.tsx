"use client";

import { useMessages } from "@/i18n/client";
import {
  CoachSection,
  FeedbackColumns,
  FeedbackFormShell,
  type FeedbackTemplateProps,
  GoalField,
  GoalsGroup,
  type KataRepertoireItem,
  SideASection,
} from "./feedback-fields";

/**
 * `repertoire` feeds only the athlete's kata self-rating (the prepare form asks U12
 * for it too), so a prepared U12 meeting keeps those answers on save. The action
 * items stay general for U12.
 */
export function FeedbackFormU12({
  lockSideA,
  repertoire,
  ...props
}: FeedbackTemplateProps & { repertoire?: KataRepertoireItem[] }) {
  const nl = useMessages();
  const f = nl.feedback;
  return (
    <FeedbackFormShell
      formType="U12"
      {...props}
      agreements={(register) => (
        <GoalsGroup>
          <GoalField label={f.fields.goalMain} name="goalMain" register={register} />
        </GoalsGroup>
      )}
    >
      {(register, errors) => (
        <FeedbackColumns>
          <SideASection
            formType="U12"
            register={register}
            errors={errors}
            repertoire={repertoire}
            lock={lockSideA}
          />
          <CoachSection register={register} />
        </FeedbackColumns>
      )}
    </FeedbackFormShell>
  );
}
