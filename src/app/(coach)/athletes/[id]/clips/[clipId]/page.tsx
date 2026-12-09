import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ShareLinkButton } from "@/components/athletes/share-link-button";
import { ClipDownloadButton } from "@/components/clips/clip-download-button";
import { PlayTile } from "@/components/clips/clip-marks";
import { ClipUploadDialog } from "@/components/clips/clip-upload-dialog";
import { DeleteClipButton } from "@/components/clips/delete-clip-button";
import { AthleteShell } from "@/components/layout/athlete-shell";
import { athleteTabHref } from "@/components/layout/athlete-tabs";
import { PillButton, PillLink } from "@/components/ui/actions";
import { Group, groupClass, List, Row } from "@/components/ui/grouped-list";
import { SidePanel } from "@/components/ui/panel";
import { BackLink, Screen, ScreenMain } from "@/components/ui/screen";
import { syncClipStatus } from "@/features/clips/actions";
import { signedIframeUrl } from "@/features/clips/lib/playback";
import { getAthleteById } from "@/lib/queries/athletes";
import {
  type AthleteClipRow,
  getClipById,
  getDerivedClips,
} from "@/lib/queries/clips";
import { getAthleteKata } from "@/lib/queries/kata";
import { calculateAge, getCategories } from "@/lib/categories";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";

const LONG_DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" };
const SHORT_DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; clipId: string }>;
}): Promise<Metadata> {
  const nl = await getMessages();
  const a = await getAthleteById((await params).id);
  return {
    title: a ? `${nl.clips.title}, ${a.firstName} ${a.lastName}, ${nl.app.name}` : nl.app.name,
  };
}

export default async function ClipDetailPage({
  params,
}: {
  params: Promise<{ id: string; clipId: string }>;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const { id, clipId } = await params;
  const [a, clip] = await Promise.all([
    getAthleteById(id),
    getClipById(clipId),
  ]);
  if (!a || !clip || clip.athleteId !== a.id) notFound();

  const c = nl.clips;
  const isReady = clip.status === "ready";
  const sourceId = clip.derivedFromClipId;
  const isDerived = sourceId != null;

  // Short-lived signed player URL, minted server-side per request. Never a public URL;
  // null when the signing key is missing, so the page shows the status block instead of failing.
  // A source clip also gathers its derived analyses + the repertoire for the
  // "upload analysis" sheet; a derived clip resolves its source for the back-link.
  const [playerUrl, source, derived, repertoire] = await Promise.all([
    signedIframeUrl(clip.assetId, clip.status),
    isDerived ? getClipById(sourceId) : Promise.resolve(null),
    isDerived
      ? Promise.resolve([] as AthleteClipRow[])
      : getDerivedClips(clip.id),
    isDerived ? Promise.resolve([]) : getAthleteKata(a.id),
  ]);
  const kataOptions = repertoire.map((r) => ({ id: r.kataId, name: r.kataName }));

  const athlete = {
    ...a,
    age: calculateAge(new Date(a.dateOfBirth)),
    categories: getCategories(new Date(a.dateOfBirth)),
  };
  const kataHref = athleteTabHref(a.id, "kata");
  const title = clip.label ?? c.kind[clip.kind];
  const kindAndStatus = `${c.kind[clip.kind]}, ${c.status[clip.status].toLocaleLowerCase(locale)}`;
  const meta = [
    c.kind[clip.kind],
    clip.kataName,
    formatDate(clip.recordedAt ?? clip.createdAt, locale, LONG_DATE),
  ]
    .filter(Boolean)
    .join(", ");

  const clipName = (row: AthleteClipRow) => row.label ?? c.kind[row.kind];
  const clipFacts = (row: AthleteClipRow) =>
    [
      row.label ? c.kind[row.kind] : null,
      row.status === "ready" ? null : c.status[row.status],
      formatDate(row.recordedAt ?? row.createdAt, locale, SHORT_DATE),
    ]
      .filter(Boolean)
      .join(", ");

  const facts: { term: string; value: ReactNode }[] = [
    { term: c.facts.kind, value: c.kind[clip.kind] },
    { term: c.facts.kata, value: clip.kataName ?? c.kataNone },
    ...(clip.label ? [{ term: c.facts.label, value: clip.label }] : []),
    ...(clip.recordedAt
      ? [{ term: c.facts.recordedAt, value: formatDate(clip.recordedAt, locale, LONG_DATE) }]
      : []),
    { term: c.facts.createdAt, value: formatDate(clip.createdAt, locale, LONG_DATE) },
    {
      term: c.facts.status,
      value: (
        <span className={clip.status === "error" ? "text-destructive" : undefined}>
          {c.status[clip.status]}
        </span>
      ),
    },
    { term: c.facts.visibility, value: c.visibility[clip.visibility] },
  ];

  return (
    <Screen>
      <ScreenMain>
        <AthleteShell
          athlete={athlete}
          tab="kata"
          back={{ href: kataHref, label: nl.nav.athleteTabs.kata }}
          phoneTabs={false}
          actions={
            <>
              <ShareLinkButton token={a.viewToken} />
              {clip.kataId ? (
                <PillLink href={`/athletes/${a.id}/kata/${clip.kataId}/score`}>
                  {nl.scoring.newCard}
                </PillLink>
              ) : null}
            </>
          }
        />

        <div className="flex flex-col gap-2">
          <BackLink href={kataHref} className="max-md:hidden">
            {c.backToKata}
          </BackLink>
          <div className="flex min-w-0 flex-col max-md:px-4 max-md:pt-1.5">
            <h2 className="text-[22px] leading-7 font-bold tracking-[-0.01em] break-words">
              {title}
            </h2>
            <p className="text-muted-foreground">{meta}</p>
          </div>
        </div>

        <div className="rounded-[14px] bg-card p-2 md:p-3">
          {playerUrl ? (
            <div className="aspect-video w-full overflow-hidden rounded-[10px] bg-primary md:rounded-xl">
              <iframe
                src={playerUrl}
                title={clip.label ?? c.title}
                className="h-full w-full"
                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-[10px] bg-ground p-4 text-center md:rounded-xl md:p-6">
              <div className="flex flex-col">
                <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
                  {isReady ? c.notReady : c.status[clip.status]}
                </span>
                {isReady ? null : (
                  <span role="status" className="text-[13px] leading-[18px] text-muted-foreground md:text-[15px] md:leading-5">
                    {clip.status === "error" ? c.uploadFailed : c.processingHint}
                  </span>
                )}
              </div>
              {isReady ? null : (
                <form action={syncClipStatus.bind(null, clip.id)}>
                  <PillButton type="submit">{c.syncStatus}</PillButton>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-start gap-3.5 md:gap-6">
          {source ? (
            <Group heading={c.derivedFrom} as="h3" className="min-w-0 flex-[1_1_320px]">
              <List>
                <Row
                  href={`/athletes/${a.id}/clips/${source.id}`}
                  leading={<PlayTile />}
                  label={clipName(source)}
                  secondary={clipFacts(source)}
                />
              </List>
            </Group>
          ) : null}

          {/* Kinovea round-trip: only a raw/source clip can be downloaded and have
              analyses attached. Derived clips just link back to their source. */}
          {!isDerived ? (
            <Group heading={c.derivedClips} as="h3" className="min-w-0 flex-[1_1_320px]">
              <List>
                {isReady ? (
                  <li>
                    <ClipDownloadButton clipId={clip.id} />
                  </li>
                ) : null}
                {derived.map((d) => (
                  <Row
                    key={d.id}
                    href={`/athletes/${a.id}/clips/${d.id}`}
                    leading={<PlayTile />}
                    label={clipName(d)}
                    secondary={clipFacts(d)}
                  />
                ))}
                {derived.length === 0 ? (
                  <li className="flex flex-col gap-x-3 px-4 pt-2.5 md:min-h-[60px] md:flex-row md:items-center md:justify-between md:py-2">
                    <span className="text-muted-foreground">{c.noDerivedClips}</span>
                    <span className="flex-none self-start md:self-center">
                      <ClipUploadDialog
                        athleteId={a.id}
                        kataOptions={kataOptions}
                        derivedFromClipId={clip.id}
                        defaultKataId={clip.kataId ?? undefined}
                        variant="text"
                      />
                    </span>
                  </li>
                ) : (
                  <ClipUploadDialog
                    athleteId={a.id}
                    kataOptions={kataOptions}
                    derivedFromClipId={clip.id}
                    defaultKataId={clip.kataId ?? undefined}
                    variant="row"
                  />
                )}
              </List>
            </Group>
          ) : null}
        </div>
      </ScreenMain>

      <SidePanel
        label={c.detailsLabel}
        caption={c.title}
        title={c.details}
        meta={kindAndStatus}
        phone="plain"
        phoneTitle="heading"
      >
        <dl className={groupClass("surface", "divide-y divide-hairline md:rounded-xl md:bg-ground")}>
          {facts.map((f) => (
            <div
              key={f.term}
              className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2 md:min-h-11 md:px-3"
            >
              <dt className="flex-none text-[17px] leading-[22px] md:text-[15px] md:leading-5">
                {f.term}
              </dt>
              <dd className="min-w-0 text-right break-words text-muted-foreground">{f.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col max-md:px-4 md:mt-auto">
          <DeleteClipButton clipId={clip.id} />
        </div>
      </SidePanel>
    </Screen>
  );
}
