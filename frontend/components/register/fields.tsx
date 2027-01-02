"use client";

import Link from "next/link";
import { useState } from "react";

import { useCopy } from "@/lib/i18n/context";
import type { IssueCode } from "@/lib/register/schema";

/** Shared pieces of the registration forms, styled for the black page. */

export const inputClass =
  "w-full rounded-2xl border-[1.5px] border-[#3a3a3a] bg-black px-4 py-4 text-base text-white outline-none transition-colors placeholder:text-[#666] focus:border-htp-blue aria-[invalid=true]:border-[#ff6b7a] [color-scheme:dark]";

export const primaryButton =
  "inline-flex w-full items-center justify-center rounded-full bg-htp-blue px-11 py-[18px] text-[17px] font-bold text-black transition-colors hover:bg-white hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-60 sm:w-fit";

export const secondaryButton =
  "inline-flex w-full items-center justify-center rounded-full border-[1.5px] border-[#3a3a3a] px-8 py-[16px] text-base font-semibold text-white transition-colors hover:border-white hover:opacity-100 sm:w-fit";

type FieldProps = {
  name: string;
  label: string;
  error?: IssueCode;
  hint?: string;
  errorMessage?: string;
  textarea?: boolean;
  /** Shows a live character counter with this rule text; the textarea stops at max. */
  limits?: { min: number; max: number; rule: string; missing: string };
} & React.InputHTMLAttributes<HTMLInputElement> &
  React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export function Field({
  name,
  label,
  error,
  hint,
  errorMessage,
  textarea,
  limits,
  ...props
}: FieldProps) {
  const { t } = useCopy();
  const [count, setCount] = useState(0);
  const id = `f-${name}`;
  const shared = {
    id,
    name,
    "aria-invalid": Boolean(error),
    "aria-describedby": `${id}-msg`,
    className: textarea ? `${inputClass} resize-y` : inputClass,
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-white">
        {label}
      </label>
      {textarea ? (
        <textarea
          rows={limits ? 7 : 5}
          {...shared}
          {...props}
          {...(limits
            ? {
                maxLength: limits.max,
                onInput: (event: React.FormEvent<HTMLTextAreaElement>) => setCount(event.currentTarget.value.length),
              }
            : {})}
        />
      ) : (
        <input {...shared} {...props} />
      )}
      {limits ? (
        <div className="flex items-start justify-between gap-4 text-sm text-[#8a8a8a]">
          <span className="flex flex-col gap-1">
            <span className="font-semibold text-white/80">
              {limits.rule.replace("{min}", String(limits.min)).replace("{max}", String(limits.max))}
            </span>
            {count < limits.min ? (
              <span className="text-[#f5b942]">{limits.missing.replace("{n}", String(limits.min - count))}</span>
            ) : null}
          </span>
          <span data-testid={`${name}-counter`} className="shrink-0 tabular-nums">
            {count}/{limits.max}
          </span>
        </div>
      ) : null}
      <p
        id={`${id}-msg`}
        className={`m-0 text-sm ${error ? "text-[#ff6b7a]" : "text-[#8a8a8a]"}`}
      >
        {error ? (errorMessage ?? t.apply.errors[error]) : hint}
      </p>
    </div>
  );
}

/** A row of pill-shaped radio buttons, for short closed lists (level, size, area, yes/no). */
export function Choice({
  name,
  label,
  options,
  value,
  onChange,
  error,
}: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  value?: string;
  onChange?: (value: string) => void;
  error?: IssueCode;
}) {
  const { t } = useCopy();
  return (
    <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
      <legend className="mb-3 p-0 text-sm font-semibold text-white">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="cursor-pointer rounded-full border-[1.5px] border-[#3a3a3a] px-4 py-2 text-[15px] font-semibold text-[#ccc] transition-colors hover:border-white has-[:checked]:border-htp-blue has-[:checked]:bg-htp-blue has-[:checked]:text-black has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-htp-blue"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={value === option.value}
              onChange={() => onChange?.(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`f-${name}-msg`} className="m-0 text-sm text-[#ff6b7a]">
          {t.apply.errors[error]}
        </p>
      ) : null}
    </fieldset>
  );
}

export function Consent({ error }: { error?: IssueCode }) {
  const { t } = useCopy();
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-start gap-3 text-[15px] leading-relaxed text-[#ccc]">
        <input
          type="checkbox"
          name="consent"
          aria-invalid={Boolean(error)}
          className="mt-1 h-4 w-4 shrink-0 accent-[#7a94fd]"
        />
        <span>
          {t.apply.consentLabel}{" "}
          <Link
            href="/privacidade"
            target="_blank"
            className="font-semibold text-white underline decoration-htp-blue underline-offset-4"
          >
            {t.apply.consentLink}
          </Link>
          .
        </span>
      </label>
      {error ? (
        <p className="m-0 pl-7 text-sm text-[#ff6b7a]">
          {t.apply.errors[error]}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="m-0 text-[15px] font-medium text-[#ff6b7a]">
      {message}
    </p>
  ) : null;
}

/** Bots fill this; people never see it. */
export function Honeypot({ name }: { name: string }) {
  return (
    <input
      type="text"
      name={name}
      tabIndex={-1}
      aria-hidden="true"
      autoComplete="off"
      className="pointer-events-none absolute left-[-9999px] h-px w-px opacity-0"
    />
  );
}

/** Moves focus to the first field with an error, so keyboard and screen-reader users land on it. */
export function focusFirstError(
  form: HTMLFormElement | null,
  issues: Record<string, IssueCode>,
) {
  const first = Object.keys(issues)[0];
  if (!first || !form) return;
  form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
}
