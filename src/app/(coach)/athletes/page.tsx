import { AthletesScreen } from "@/components/athletes/athletes-screen";

export default async function AthletesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <AthletesScreen searchParams={await searchParams} />;
}
