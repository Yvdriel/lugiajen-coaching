import { AthletesScreen } from "@/components/athletes/athletes-screen";

/** The Atleten screen with the "Nieuwe atleet" sheet open (K14 / M14). */
export default async function NewAthletePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <AthletesScreen searchParams={await searchParams} createOpen />;
}
