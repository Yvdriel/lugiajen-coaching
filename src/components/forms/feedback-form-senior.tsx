"use client";

import { Group } from "@/components/ui/grouped-list";
import { Fields } from "@/components/ui/form-rows";
import { useMessages } from "@/i18n/client";
import {
  CoachSection,
  FeedbackColumns,
  FeedbackFormShell,
  GoalField,
  GoalsGroup,
  type KataTemplateProps,
  SideASection,
  TextField,
} from "./feedback-fields";

export function FeedbackFormSenior({
  repertoire,
  lockSideA,
  ...props
}: KataTemplateProps) {
  const nl = useMessages();
  const f = nl.feedback;
  return (
    <FeedbackFormShell
      formType="SENIOR"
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
        <>
          <Fields>
            <TextField
              label={f.fields.previousGoalsReview}
              name="previousGoalsReview"
              register={register}
              rows={3}
            />
          </Fields>

          <FeedbackColumns>
            <SideASection
              formType="SENIOR"
              register={register}
              errors={errors}
              repertoire={repertoire}
              lock={lockSideA}
            />
            <CoachSection register={register}>
              <TextField
                label={f.fields.trainingStructureFeedback}
                name="trainingStructureFeedback"
                register={register}
                rows={3}
              />
            </CoachSection>
          </FeedbackColumns>

          <Group heading={f.form.planningPhysical}>
            <Fields>
              <TextField
                label={f.fields.periodizationNotes}
                name="periodizationNotes"
                register={register}
                rows={3}
              />
              <TextField label={f.fields.physicalPlan} name="physicalPlan" register={register} />
            </Fields>
          </Group>
        </>
      )}
    </FeedbackFormShell>
  );
}
