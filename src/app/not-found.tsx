import { PrimaryLink } from "@/components/ui/actions";
import { getMessages } from "@/i18n/server";

export default async function NotFound() {
  const nl = await getMessages();
  return (
    <div className="flex min-h-[60dvh] flex-1 flex-col items-center justify-center bg-ground px-4 py-10 text-center text-[15px] leading-5 text-foreground md:px-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <div className="flex flex-col gap-1.5">
          <p className="text-muted-foreground tabular-nums">404</p>
          <h1 className="text-[34px] leading-[41px] font-bold tracking-[-0.02em]">
            {nl.error.notFound}
          </h1>
          <p className="text-muted-foreground">{nl.error.notFoundBody}</p>
        </div>
        <PrimaryLink href="/dashboard">{nl.error.backToDashboard}</PrimaryLink>
      </div>
    </div>
  );
}
