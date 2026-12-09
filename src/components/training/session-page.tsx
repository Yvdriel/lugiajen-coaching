import { AthleteShell, type AthleteShellAthlete } from "@/components/layout/athlete-shell";
import { SessionDetail } from "@/components/training/session-detail";
import {
  ActualReps,
  AthleteNotesForm,
  SkipToggle,
  type TrainingAction,
} from "@/components/training/session-controls";
import { Group, Surface } from "@/components/ui/grouped-list";
import { SidePanel } from "@/components/ui/panel";
import { BackLink, Screen, ScreenMain } from "@/components/ui/screen";
import type { SessionWithVli } from "@/features/training/context";
import { fill, sessionStatus } from "@/features/training/day-view";
import { isKataBlock, logsRounds, weekStartOf } from "@/features/training/vli";
import { getMessages } from "@/i18n/server";

/**
 * One session for the coach: the blocks with skip and actual reps in the main column,
 * coach notes and the athlete's notes (written on their behalf) in the side panel.
 * The structure itself is written through MCP, not here.
 */
export async function SessionPage({
  athlete,
  session,
  planWeek,
  today,
  basePath,
  mode,
  action,
}: {
  athlete: AthleteShellAthlete;
  session: SessionWithVli;
  planWeek: { index: number; character: string } | null;
  today: string;
  basePath: string;
  mode: "coach" | "public";
  action: TrainingAction;
}) {
  const nl = await getMessages();
  const t = nl.athlete.training;
  const weekHref = `${basePath}?view=week&week=${weekStartOf(session.date)}`;
  const status = sessionStatus(session);

  return (
    <div data-training className="text-[15px] leading-5">
      <Screen>
        <ScreenMain>
          <AthleteShell
            athlete={athlete}
            tab="training"
            back={{ href: weekHref, label: t.title }}
            phoneTabs={false}
          />
          <BackLink href={weekHref} className="print-hide max-md:hidden">
            {t.screen.backToWeek}
          </BackLink>
          <SessionDetail
            session={session}
            planWeek={planWeek}
            today={today}
            reader={{ mode, firstName: athlete.firstName }}
            statusControl={
              status === "skipped" ? (
                <SkipToggle
                  action={action}
                  athleteId={athlete.id}
                  kind="session"
                  id={session.id}
                  skipped
                  label={t.day.undo}
                  className="-my-2 flex-none"
                />
              ) : undefined
            }
            blockControls={(b) => (
              <>
                {isKataBlock(b) && b.reps != null ? (
                  <ActualReps
                    action={action}
                    athleteId={athlete.id}
                    blockId={b.id}
                    rounds={logsRounds(b)}
                    planned={logsRounds(b) ? b.rounds : b.reps}
                    actual={logsRounds(b) ? b.actualRounds : b.actualReps}
                  />
                ) : null}
                <SkipToggle action={action} athleteId={athlete.id} kind="block" id={b.id} skipped={b.skipped} />
              </>
            )}
          />
          {status !== "skipped" ? (
            <SkipToggle
              action={action}
              athleteId={athlete.id}
              kind="session"
              id={session.id}
              skipped={false}
              label={t.day.skipTraining}
              className="px-4"
            />
          ) : null}
        </ScreenMain>

        <SidePanel label={t.notes} title={t.notes} phone="plain">
          {mode === "coach" && session.coachNotes ? (
            <Group heading={t.coachNotes} as="h3" flush>
              <Surface tone="ground" className="whitespace-pre-wrap max-md:bg-card">
                {session.coachNotes}
              </Surface>
            </Group>
          ) : null}
          <Surface className="md:bg-transparent md:p-0">
            <AthleteNotesForm
              action={action}
              athleteId={athlete.id}
              sessionId={session.id}
              value={session.athleteNotes}
              label={mode === "coach" ? fill(t.screen.noteOf, { name: athlete.firstName }) : undefined}
            />
          </Surface>
        </SidePanel>
      </Screen>
    </div>
  );
}
