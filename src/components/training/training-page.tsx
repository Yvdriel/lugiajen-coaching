import { ShareLinkButton } from "@/components/athletes/share-link-button";
import { AthleteShell, type AthleteShellAthlete } from "@/components/layout/athlete-shell";
import { AgendaList } from "@/components/training/agenda-list";
import { PrintButton } from "@/components/training/print-button";
import { ProgressView } from "@/components/training/progress-view";
import type { TrainingAction } from "@/components/training/session-controls";
import type { Reader } from "@/components/training/session-view";
import { WeekView } from "@/components/training/week-view";
import { PillLink } from "@/components/ui/actions";
import { BackLink, PageHeader } from "@/components/ui/screen";
import { SegmentedNav } from "@/components/ui/segmented";
import { fill } from "@/features/training/day-view";
import type { TrainingPageData, TrainingView } from "@/features/training/page-data";
import { getMessages } from "@/i18n/server";
import { cn } from "@/lib/utils";

type Props = { data: TrainingPageData; basePath: string } & (
  | {
      mode: "coach";
      athlete: AthleteShellAthlete & { viewToken: string };
      action: TrainingAction;
      newCardKata: string | null;
    }
  | { mode: "public"; athleteId: string; firstName: string; backHref: string }
);

/**
 * Body shared by the coach and portal training routes: the header (the athlete shell
 * for the coach, a back link to the day flow in the portal), the Week / Agenda /
 * Voortgang switch, and one view. `data-training` makes the page print as the week sheet.
 */
export async function TrainingPage(props: Props) {
  const { data, basePath, mode } = props;
  const nl = await getMessages();
  const t = nl.athlete.training;
  const x = t.screen;
  const views: TrainingView[] = ["week", "agenda", "progress"];
  const athleteId = props.mode === "coach" ? props.athlete.id : props.athleteId;
  const reader: Reader = {
    mode,
    firstName: props.mode === "coach" ? props.athlete.firstName : props.firstName,
  };
  const action = props.mode === "coach" ? props.action : undefined;

  const header =
    props.mode === "coach" ? (
      <AthleteShell
        athlete={props.athlete}
        tab="training"
        actions={
          <>
            <ShareLinkButton token={props.athlete.viewToken} />
            {props.newCardKata ? (
              <PillLink href={`/athletes/${props.athlete.id}/kata/${props.newCardKata}/score`}>
                {nl.scoring.newCard}
              </PillLink>
            ) : null}
          </>
        }
      />
    ) : (
      <div className="flex flex-col gap-1">
        <BackLink href={props.backHref} className="print-hide">
          {x.backToDay}
        </BackLink>
        <PageHeader title={t.title} />
      </div>
    );

  const viewBar = (
    <>
      <SegmentedNav
        size="sm"
        label={x.viewsLabel}
        items={views.map((v) => ({
          href: `${basePath}?view=${v}${v === "week" ? `&week=${data.weekStart}` : ""}`,
          label: t.views[v],
          current: data.view === v,
        }))}
      />
      {data.view === "week" ? <PrintButton /> : null}
    </>
  );

  const planLine = data.plan
    ? data.planWeek
      ? fill(x.planLine, { plan: data.plan.name, index: data.planWeek.index, character: data.planWeek.character })
      : fill(x.planOnly, { plan: data.plan.name })
    : `${t.noPlan}.`;

  return (
    <div data-training className={cn("text-[15px] leading-5", mode === "public" && "mx-auto w-full max-w-[1400px]")}>
      {data.view === "week" ? (
        <WeekView
          key={data.weekStart}
          header={header}
          views={viewBar}
          planLine={planLine}
          grid={data.grid}
          today={data.today}
          basePath={basePath}
          athleteId={athleteId}
          reader={reader}
          action={action}
          printTitle={props.mode === "coach" ? `${props.athlete.firstName} ${props.athlete.lastName}` : props.firstName}
        />
      ) : null}

      {data.view === "agenda" && data.agenda ? (
        <AgendaList
          header={header}
          views={viewBar}
          planLine={planLine}
          upcoming={data.agenda.upcoming}
          past={data.agenda.past}
          today={data.today}
          basePath={basePath}
          athleteId={athleteId}
          reader={reader}
          action={action}
        />
      ) : null}

      {data.view === "progress" && data.progress ? (
        <ProgressView header={header} views={viewBar} data={data} athleteId={athleteId} mode={mode} />
      ) : null}
    </div>
  );
}
