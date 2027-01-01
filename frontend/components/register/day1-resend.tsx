"use client";

import { useEffect, useRef, useState } from "react";

import { track as capture } from "@/lib/analytics/events";
import { day1SupportWhatsAppUrl } from "@/content/day1";
import { useCopy } from "@/lib/i18n/context";
import { day1ResendSchema } from "@/lib/register/day1-resend-schema";
import { HONEYPOT_FIELD } from "@/lib/register/schema";

import { Field, Honeypot, secondaryButton } from "./fields";

export function Day1Resend({ initialEmail = "" }: { initialEmail?: string }) {
  const { locale, t } = useCopy();
  const c = t.apply.day1.resend;
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<"required" | "too_long" | "invalid_email" | undefined>();
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLInputElement>('[name="resendEmail"]')?.focus();
  }, [open]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    const data = new FormData(event.currentTarget);
    const body = {
      email: String(data.get("resendEmail") ?? ""),
      locale,
      [HONEYPOT_FIELD]: String(data.get(HONEYPOT_FIELD) ?? ""),
    };
    const parsed = day1ResendSchema.safeParse(body);
    setFailed(false);
    if (!parsed.success) {
      const code = parsed.error.issues[0]?.message;
      setError(code === "required" || code === "too_long" ? code : "invalid_email");
      panelRef.current?.querySelector<HTMLInputElement>('[name="resendEmail"]')?.focus();
      return;
    }
    setError(undefined);
    setLoading(true);
    capture("day1_resend_requested", {});
    try {
      const response = await fetch("/api/register/day1/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error("resend failed");
      setMessage(c.message);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls="day1-resend-panel"
        onClick={() => setOpen((value) => !value)}
        className="cursor-pointer border-0 bg-transparent p-0 text-left text-[15px] text-[#aaa] underline underline-offset-4 hover:text-white"
      >
        {c.link}
      </button>

      {open ? (
        <div
          ref={panelRef}
          id="day1-resend-panel"
          className="flex w-full flex-col gap-4 rounded-[28px] border-[1.5px] border-[#3a3a3a] p-6 sm:p-8"
        >
          <h2 className="m-0 text-2xl font-extrabold tracking-[-0.02em]">{c.heading}</h2>
          {message ? (
            <p role="status" className="m-0 text-lg leading-relaxed text-[#ccc]">
              {message}
            </p>
          ) : (
            <form noValidate onSubmit={submit} className="flex flex-col items-start gap-4">
              <Honeypot name={HONEYPOT_FIELD} />
              <p className="m-0 text-[15px] text-[#aaa]">{c.body}</p>
              <div className="w-full">
                <Field
                  name="resendEmail"
                  label={c.email}
                  type="email"
                  autoComplete="email"
                  defaultValue={initialEmail}
                  maxLength={254}
                  error={error}
                  required
                />
              </div>
              {failed ? (
                <p role="alert" className="m-0 text-sm text-[#ff6b7a]">
                  {c.error}
                </p>
              ) : null}
              <button type="submit" disabled={loading} className={secondaryButton}>
                {loading ? c.submitting : c.submit}
              </button>
            </form>
          )}

          <a
            href={day1SupportWhatsAppUrl(c.whatsappText)}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start text-[15px] font-semibold text-white underline decoration-htp-blue underline-offset-4"
          >
            {c.whatsapp}
          </a>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
            className="cursor-pointer self-start border-0 bg-transparent p-0 text-sm text-[#8a8a8a] underline underline-offset-4 hover:text-white"
          >
            {c.close}
          </button>
        </div>
      ) : null}
    </div>
  );
}
