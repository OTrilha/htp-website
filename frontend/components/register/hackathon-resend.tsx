"use client";

import { useState } from "react";

import { day1SupportWhatsAppUrl } from "@/content/day1";
import { track as capture } from "@/lib/analytics/events";
import { useCopy } from "@/lib/i18n/context";
import { day1ResendSchema } from "@/lib/register/day1-resend-schema";
import { HONEYPOT_FIELD } from "@/lib/register/day1-schema";

import { Honeypot, inputClass } from "./fields";

/**
 * Discreet "Não recebi meu e-mail de confirmação" resend flow for Day 2 hackathon.
 */
export function HackathonResend({ initialEmail = "" }: { initialEmail?: string }) {
  const { locale, t } = useCopy();
  const c = t.apply.day1.resend;
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(initialEmail);
  const [honeypot, setHoneypot] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const whatsapp = day1SupportWhatsAppUrl(
    locale === "en"
      ? "Hi! I registered for the Hack The Path hackathon and didn't receive my confirmation email."
      : "Oi! Me inscrevi no hackathon do Hack The Path e não recebi meu e-mail de confirmação.",
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const parsed = day1ResendSchema.safeParse({ email, locale, [HONEYPOT_FIELD]: honeypot });
    if (!parsed.success) {
      setError(t.apply.errors.invalid_email);
      return;
    }
    setLoading(true);
    capture("hackathon_resend_requested", {});
    try {
      const response = await fetch("/api/register/hackathon/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        setError(response.status === 400 ? t.apply.errors.invalid_email : c.error);
        return;
      }
      setSentMessage(payload.message ?? c.message);
    } catch {
      setError(c.error);
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <p className="m-0 text-[15px] text-[#8a8a8a]">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="cursor-pointer border-0 bg-transparent p-0 text-left text-[15px] font-medium text-[#aaa] underline decoration-[#555] underline-offset-4 transition-colors hover:text-white hover:decoration-htp-blue"
        >
          {c.link}
        </button>
      </p>
    );
  }

  return (
    <section
      aria-label={c.link}
      className="flex flex-col gap-4 rounded-[24px] border border-[#2a2a2a] bg-[#0d0d0d] p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-base font-bold text-white">{c.heading}</h2>
          <p className="m-0 text-sm leading-relaxed text-[#aaa]">{c.body}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
            setSentMessage(null);
          }}
          className="cursor-pointer border-0 bg-transparent p-0 text-sm text-[#8a8a8a] underline underline-offset-4 hover:text-white"
        >
          {c.close}
        </button>
      </div>

      {sentMessage ? (
        <div role="status" className="flex flex-col gap-3">
          <p className="m-0 text-[15px] leading-relaxed text-[#ddd]">{sentMessage}</p>
          <p className="m-0 text-sm text-[#8a8a8a]">
            
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white underline decoration-htp-blue underline-offset-4"
            >
              {c.whatsapp}
            </a>
            .
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          <Honeypot name={HONEYPOT_FIELD} />
          <input
            type="text"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
            tabIndex={-1}
            aria-hidden="true"
            autoComplete="off"
            className="pointer-events-none absolute left-[-9999px] h-px w-px opacity-0"
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="flex flex-1 flex-col gap-1.5">
              <label htmlFor="f-hackathon-resend-email" className="sr-only">
                {c.email}
              </label>
              <input
                id="f-hackathon-resend-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder={"seu@email.com"}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(error)}
                className={inputClass}
              />
              {error ? <p className="m-0 text-sm text-[#ff6b7a]">{error}</p> : null}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex cursor-pointer items-center justify-center rounded-full bg-htp-blue px-7 py-4 text-[15px] font-bold text-black transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 sm:shrink-0"
            >
              {loading ? c.submitting : c.submit}
            </button>
          </div>
          <p className="m-0 text-sm text-[#8a8a8a]">
            
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white underline decoration-htp-blue underline-offset-4"
            >
              {c.whatsapp}
            </a>
            .
          </p>
        </form>
      )}
    </section>
  );
}
