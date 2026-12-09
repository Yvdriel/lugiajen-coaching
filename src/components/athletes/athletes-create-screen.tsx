"use client";

import { type ReactNode, useState } from "react";
import { AthleteForm, type AthleteFormProps } from "@/components/forms/athlete-form";
import { PillButton, PlusIcon } from "@/components/ui/actions";
import { PageHeader, Screen, ScreenMain } from "@/components/ui/screen";
import { useMessages } from "@/i18n/client";

/**
 * The Atleten screen: header, the list (server-rendered `children`) and the
 * "Nieuwe atleet" create sheet beside it. On the phone the header pill opens the sheet.
 */
export function AthletesCreateScreen({
  caption,
  action,
  defaultOpen = false,
  children,
}: {
  caption: string;
  action: AthleteFormProps["action"];
  /** `/athletes/new` opens the sheet straight away on the phone. */
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const nl = useMessages();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Screen>
      <ScreenMain>
        <PageHeader
          caption={<span className="tabular-nums">{caption}</span>}
          title={nl.athletes.title}
          actions={
            <PillButton className="md:hidden" onClick={() => setOpen(true)}>
              <PlusIcon />
              {nl.athlete.new}
            </PillButton>
          }
        />
        {children}
      </ScreenMain>
      <AthleteForm
        action={action}
        submitLabel={nl.common.save}
        sheet={{ open, onOpenChange: setOpen }}
      />
    </Screen>
  );
}
