import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LanguageToggle } from "@/components/layout/language-toggle";
import { getMessages } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect("/dashboard");
  const nl = await getMessages();

  return (
    <main className="flex flex-1 flex-col bg-ground text-[15px] leading-5 text-foreground md:items-center md:justify-center md:p-6">
      <div className="relative flex w-full flex-col gap-6 px-4 pt-24 pb-6 md:max-w-[400px] md:rounded-3xl md:bg-card md:px-7 md:pt-8 md:pb-7">
        <LanguageToggle className="absolute top-4 right-4 md:top-6 md:right-6" />
        <div className="flex flex-col gap-3 max-md:gap-0">
          <div className="flex flex-col">
            <h1 className="text-[34px] leading-[41px] font-bold tracking-[-0.02em] md:text-[22px] md:leading-7 md:tracking-[-0.01em]">
              {nl.app.name}
            </h1>
            <p className="text-muted-foreground max-md:-order-1 md:text-[13px] md:leading-[18px]">
              {nl.app.tagline}
            </p>
          </div>
          <p className="text-muted-foreground">{nl.auth.intro}</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
