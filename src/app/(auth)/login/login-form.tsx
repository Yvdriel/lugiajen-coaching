"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { startTransition, useActionState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { PrimaryButton } from "@/components/ui/actions";
import { ErrorLine, FieldInput } from "@/components/ui/form-rows";
import { useMessages } from "@/i18n/client";
import { loginAction, type LoginState } from "./actions";
import { loginSchema, type LoginInput } from "./schema";

const initialState: LoginState = { ok: false };

const labelClass =
  "text-[17px] leading-[22px] font-semibold max-md:px-4 md:text-[15px] md:leading-5";
// White 52px field on the phone's ground, ground 44px field inside the desktop card.
const inputClass = "h-[52px] rounded-[14px] px-4 md:h-11 md:rounded-xl md:bg-ground md:px-3";
const errorClass = "text-[13px] leading-[18px] max-md:px-4";

export function LoginForm() {
  const nl = useMessages();
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const {
    register,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: standardSchemaResolver(loginSchema),
    mode: "onBlur",
    defaultValues: { email: "", password: "" },
  });

  // Re-hydrate server-side field errors into RHF.
  useEffect(() => {
    if (!state.fieldErrors) return;
    for (const [key, message] of Object.entries(state.fieldErrors)) {
      setError(key as keyof LoginInput, { message });
    }
  }, [state, setError]);

  return (
    <form
      action={formAction}
      // Submit by hand so a failed attempt keeps the typed e-mail address (a form
      // action resets the form after it runs).
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className={labelClass}>
          {nl.auth.email}
        </label>
        <FieldInput
          id="email"
          type="email"
          autoComplete="email"
          tone="surface"
          className={inputClass}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        <ErrorLine id="email-error" className={errorClass}>
          {errors.email?.message}
        </ErrorLine>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="password" className={labelClass}>
          {nl.auth.password}
        </label>
        <FieldInput
          id="password"
          type="password"
          autoComplete="current-password"
          tone="surface"
          className={inputClass}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
        <ErrorLine id="password-error" className={errorClass}>
          {errors.password?.message}
        </ErrorLine>
      </div>

      <ErrorLine alert className="max-md:px-4">
        {state.message}
      </ErrorLine>

      <PrimaryButton disabled={pending} className="mt-2 md:w-full">
        {pending ? nl.common.loading : nl.auth.signIn}
      </PrimaryButton>
    </form>
  );
}
