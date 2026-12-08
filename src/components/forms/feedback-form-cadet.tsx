"use client";

import { useMessages } from "@/i18n/client";
import {
  CoachSection,
  FeedbackColumns,
  FeedbackFormShell,
  GoalField,
  GoalsGroup,
  type KataTemplateProps,
  SideASection,
} from "./feedback-fields";

export function FeedbackFormCadet({
  repertoire,
  lockSideA,
  ...props
}: KataTemplateProps) {
  const nl = useMessages();
  const f = nl.feedback;
  return (
    <FeedbackFormShell
      formType="CADET"
      repertoire={repertoire}
      {...props}
      agreements={(register) => (
        <GoalsGroup>
          <GoalField label={f.fields.goalMainProcess} name="goalMain" register={register} />
          <GoalField label={f.fields.goalPerformance} name="goalPerformance" register={register} />
          <GoalField label={f.fields.goalOutcome} name="goalOutcome" register={register} />
          <GoalField label={f.fields.kataFocus} name="kataFocus" register={register} />
        </GoalsGroup>
      )}
    >
      {(register, errors) => (
        <FeedbackColumns>
          <SideASection
            formType="CADET"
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
