"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { textLinkClass } from "@/components/ui/actions";
import { useMessages } from "@/i18n/client";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { LanguageToggle } from "./language-toggle";

function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const nl = useMessages();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className={textLinkClass(cn("flex-none disabled:opacity-50", className))}
    >
      {pending ? nl.common.loading : nl.nav.signOut}
    </button>
  );
}

/** Sidebar footer: who is signed in, sign out, language. */
export function NavUser({
  name,
  email,
  className,
}: {
  name: string;
  email?: string;
  className?: string;
}) {
  const nl = useMessages();
  return (
    <div className={cn("flex flex-col gap-3 px-3 text-[13px] leading-[18px]", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-muted-foreground" title={email}>
          {nl.nav.signedInAs.replace("{name}", name)}
        </span>
        <SignOutButton className="text-foreground" />
      </div>
      <LanguageToggle className="self-start" />
    </div>
  );
}

/**
 * Phone only: the same line at the end of the Vandaag screen, where the phone
 * boards put sign out (the shell renders it under the page on `/dashboard`).
 */
export function PhoneAccount({ name, email }: { name: string; email?: string }) {
  const pathname = usePathname();
  const nl = useMessages();
  if (pathname !== "/dashboard") return null;
  return (
    <div className="flex flex-col gap-2 px-4 pb-6 md:hidden print:hidden">
      <div className="flex min-h-11 items-center justify-between gap-3 pl-4">
        <span className="min-w-0 truncate text-[15px] leading-5 text-muted-foreground" title={email}>
          {nl.nav.signedInAs.replace("{name}", name)}
        </span>
        <SignOutButton className="px-2 text-[15px]" />
      </div>
      <LanguageToggle className="ml-4 self-start" />
    </div>
  );
}
