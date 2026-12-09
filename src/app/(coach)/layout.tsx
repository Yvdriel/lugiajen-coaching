import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PhoneAccount } from "@/components/layout/nav-user";
import { Sidebar } from "@/components/layout/sidebar";
import { TabBar } from "@/components/layout/tab-bar";
import { auth } from "@/lib/auth";
import { getAthletesList } from "@/lib/queries/athletes";
import { getTrainsTodayIds } from "@/lib/queries/dashboard-training";

/**
 * Coach app shell + auth guard. Every (coach) route re-checks the session here;
 * mutating actions re-check independently (convention 2).
 */
export default async function CoachLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const [list, trainsToday] = await Promise.all([
    getAthletesList({ active: "active" }),
    getTrainsTodayIds(),
  ]);
  const today = new Set(trainsToday);
  const roster = list.map((a) => ({
    id: a.id,
    name: `${a.firstName} ${a.lastName}`,
    category: a.categories[0] ?? null,
    trainsToday: today.has(a.id),
  }));

  return (
    <div className="flex min-h-dvh flex-1 bg-ground pb-[calc(var(--tab-bar-h)+var(--dock-h))] text-[15px] leading-5 text-foreground [--dock-safe:0px] [--tab-bar-h:calc(53px+max(0.375rem,env(safe-area-inset-bottom)))] md:pb-0 md:[--tab-bar-h:0px] print:pb-0">
      <Sidebar
        userName={session.user.name}
        userEmail={session.user.email}
        athletes={roster}
        className="hidden md:flex"
      />
      <main className="min-w-0 flex-1">
        {children}
        <PhoneAccount name={session.user.name} email={session.user.email} />
      </main>
      <TabBar />
    </div>
  );
}
