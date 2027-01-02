"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { track as capture } from "@/lib/analytics/events";
import { day1SupportWhatsAppUrl, formatDay1Recipients } from "@/content/day1";
import { fill } from "@/lib/fill";
import { useCopy } from "@/lib/i18n/context";
import { maskCpf, maskMonthYear } from "@/lib/register/day1-cpf";
import { Day1ApiError, submitDay1 } from "@/lib/register/day1-client";
import {
  clearDay1Draft,
  DAY1_DRAFT_FIELDS,
  newSubmissionId,
  readDay1Draft,
  writeDay1Draft,
} from "@/lib/register/day1-draft";
import {
  DAY1_ISSUE_CODES,
  day1IssuesOf,
  HONEYPOT_FIELD,
  LEVELS,
  LEVELS_WITH_OPTIONAL_COURSE,
  UFS,
  type Day1IssueCode,
} from "@/lib/register/day1-schema";

import { Day1Resend } from "./day1-resend";
import { HighSchoolYear } from "./high-school-year";
import {
  Choice,
  Field,
  Honeypot,
  focusFirstError,
  inputClass,
  primaryButton,
} from "./fields";

type Done = "created" | "duplicate" | "closed" | "fallback";

type FormErrorState = { message: string; requestId?: string; whatsapp: boolean } | null;

function readFields(form: HTMLFormElement) {
  const data = new FormData(form);
  const values: Record<string, string> = {};
  for (const key of DAY1_DRAFT_FIELDS) values[key] = String(data.get(key) ?? "");
  return values;
}

function restoreFields(form: HTMLFormElement, fields: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(fields)) {
    if (!value) continue;
    const controls = form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[name="${key}"]`);
    controls.forEach((control) => {
      if (control instanceof HTMLInputElement && (control.type === "radio" || control.type === "checkbox")) {
        control.checked = control.value === value;
      } else {
        control.value = value;
      }
    });
  }
}

/** Day 1 (open day) registration, in the site instead of Luma. */
export function Day1Form({
  closesAt,
  initiallyClosed = false,
}: {
  /** ISO instant from which registration is closed. */
  closesAt: string;
  initiallyClosed?: boolean;
}) {
  const { locale, t } = useCopy();
  const c = t.apply.day1;
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, Day1IssueCode>>({});
  const [formError, setFormError] = useState<FormErrorState>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const submissionIdRef = useRef<string>("");
  const submittingRef = useRef(false);
  const startedRef = useRef(false);
  const [fallbackRequestId, setFallbackRequestId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [level, setLevel] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [done, setDone] = useState<Done | null>(initiallyClosed ? "closed" : null);

  // Closes the form if the page stays open until the deadline.
  useEffect(() => {
    const remaining = new Date(closesAt).getTime() - Date.now();
    // setTimeout overflows above 2^31 - 1 ms; the page is re-checked on submit anyway.
    if (remaining > 0 && remaining <= 2_147_483_647) {
      const timer = window.setTimeout(() => {
        setDone((current) => current ?? "closed");
      }, remaining);
      return () => window.clearTimeout(timer);
    }
  }, [closesAt]);

  // Funnel: the page was opened.
  useEffect(() => {
    capture("day1_form_viewed", {});
  }, []);

  // Restore a saved draft (never the CPF) and keep the same submission id.
  useEffect(() => {
    const draft = readDay1Draft();
    submissionIdRef.current = draft?.submissionId ?? newSubmissionId();
    const form = formRef.current;
    if (draft && form && Object.keys(draft.fields).length > 0) {
      restoreFields(form, draft.fields);
      // Defer state updates so they do not cascade inside the effect.
      const timer = window.setTimeout(() => {
        if (draft.fields.level) setLevel(draft.fields.level);
        setDraftRestored(true);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const saveDraft = () => {
    if (!formRef.current) return;
    if (!submissionIdRef.current) submissionIdRef.current = newSubmissionId();
    writeDay1Draft(submissionIdRef.current, readFields(formRef.current));
  };

  const markStarted = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    capture("day1_form_started", {});
  };

  const courseOptional = LEVELS_WITH_OPTIONAL_COURSE.includes(level as (typeof LEVELS)[number]);
  const errorText = (code: Day1IssueCode | undefined) =>
    code ? ((t.apply.errors as Record<string, string>)[code] ?? t.apply.errors.invalid) : undefined;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (Date.now() >= new Date(closesAt).getTime()) {
      setDone("closed");
      return;
    }
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    const body = {
      name: value("name"),
      email: value("email"),
      cpf: value("cpf"),
      birthState: value("birthState") || undefined,
      phone: value("phone"),
      city: value("city"),
      state: value("state") || undefined,
      level: value("level") || undefined,
      institution: value("institution"),
      course: value("level") === "high_school" ? "" : value("course"),
      currentPeriod: value("currentPeriod"),
      expectedGraduation: value("expectedGraduation"),
      linkedin: value("linkedin"),
      github: value("github"),
      website: value("website"),
      consent: data.get("consent") === "on" || undefined,
      consentSponsors: data.get("consentSponsors") === "on",
      consentEstudar: data.get("consentEstudar") === "on",
      locale,
      source: "register",
      [HONEYPOT_FIELD]: value(HONEYPOT_FIELD),
    };

    const issues = day1IssuesOf(body);
    setErrors(issues ?? {});
    setFormError(null);
    if (issues) return focusFirstError(formRef.current, issues as Record<string, never>);

    if (submittingRef.current) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setFormError({ message: c.errors.offline, whatsapp: false });
      capture("day1_submit_error", { code: "offline" });
      return;
    }

    if (!submissionIdRef.current) submissionIdRef.current = newSubmissionId();
    submittingRef.current = true;
    setLoading(true);
    capture("day1_submit_attempt", {});
    try {
      const result = await submitDay1({
        ...(body as Parameters<typeof submitDay1>[0]),
        submissionId: submissionIdRef.current,
      });
      capture(
        result.fallback ? "day1_submit_fallback" : result.duplicate ? "day1_submit_duplicate" : "day1_submit_success",
        {},
      );
      if (!result.fallback) {
        capture(result.duplicate ? "registration_day1_duplicate" : "registration_day1_submitted", {});
      }
      clearDay1Draft();
      setFallbackRequestId(result.requestId);
      setSubmittedEmail(body.email.trim());
      setDone(result.fallback ? "fallback" : result.duplicate ? "duplicate" : "created");
    } catch (error) {
      const status = error instanceof Day1ApiError ? error.status : undefined;
      if (error instanceof Day1ApiError && error.closed) {
        setDone("closed");
        setLoading(false);
        submittingRef.current = false;
        return;
      }
      if (error instanceof Day1ApiError && error.issues) {
        const serverIssues: Record<string, Day1IssueCode> = {};
        for (const [field, code] of Object.entries(error.issues)) {
          serverIssues[field] = (DAY1_ISSUE_CODES as readonly string[]).includes(code)
            ? (code as Day1IssueCode)
            : "invalid";
        }
        setErrors(serverIssues);
        focusFirstError(formRef.current, serverIssues as Record<string, never>);
      } else {
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        setFormError({
          message: offline ? c.errors.offline : c.errors.failed,
          requestId: error instanceof Day1ApiError ? error.requestId : undefined,
          whatsapp: !offline,
        });
      }
      const code =
        status === undefined ? "network" : error instanceof Day1ApiError && error.issues ? "validation" : "http_" + status;
      capture("day1_submit_error", { code });
      capture("registration_failed", { step: "day1", reason: status === undefined ? "network" : status >= 500 ? "server" : "validation" });
      setLoading(false);
      submittingRef.current = false;
    }
  };

  // The intro already appears in the result message, so show it only before submitting.
  const header = (showIntro: boolean) => (
    <section className="flex flex-col gap-4">
      <p className="m-0 border-l-2 border-htp-blue pl-4 text-[15px] leading-relaxed text-[#ccc]">{c.warning}</p>
      {showIntro ? <p className="m-0 text-lg leading-relaxed text-[#aaa]">{c.intro}</p> : null}
    </section>
  );

  const hackathonLink = (
    <p className="m-0 text-[15px] text-[#8a8a8a]">
      <Link href="/register/team" className="font-semibold text-white underline decoration-htp-blue underline-offset-4">
        {c.hackathonLink}
      </Link>
    </p>
  );

  if (done) {
    const message = done === "fallback" ? { ...c.fallback, back: c.success.back } : c[done === "created" ? "success" : done];
    const registered = done === "created" || done === "duplicate" || done === "fallback";
    return (
      <>
        {header(false)}
        <div
          role="status"
          className="flex flex-col items-start gap-5 rounded-[28px] border-[1.5px] border-htp-blue p-8 sm:p-10"
        >
          <p className="m-0 text-[clamp(32px,4vw,44px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
            {message.title}
          </p>
          <p className="m-0 max-w-[560px] text-lg leading-relaxed text-[#aaa]">{message.body}</p>
          {done === "fallback" && fallbackRequestId ? (
            <p className="m-0 text-sm text-[#8a8a8a]">
              {c.errors.code} <span className="font-mono text-[#ccc]">{fallbackRequestId}</span>
            </p>
          ) : null}
          {registered ? null : (
            <Link href="/" className={primaryButton}>
              {message.back}
            </Link>
          )}
        </div>
        <Day1Resend initialEmail={submittedEmail} />
        {registered ? (
          <section className="flex flex-col items-start gap-4">
            <div className="flex w-full flex-col items-start gap-4 rounded-[28px] border-[1.5px] border-[#3a3a3a] bg-[#111] p-8 sm:p-10">
              <h2 className="m-0 text-[clamp(24px,3vw,32px)] font-extrabold leading-tight tracking-[-0.02em]">
                {c.hackathonCta.heading}
              </h2>
              <p className="m-0 text-lg leading-relaxed text-[#aaa]">{c.hackathonCta.body}</p>
              <Link href="/register/team" className={primaryButton + " max-sm:px-4 text-center"}>
                {c.hackathonCta.button}
              </Link>
            </div>
            <Link href="/" className="text-[15px] text-[#aaa] underline underline-offset-4 hover:text-white">
              {message.back}
            </Link>
          </section>
        ) : (
          hackathonLink
        )}
      </>
    );
  }

  return (
    <>
      {header(true)}
      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        onInput={() => {
          markStarted();
          saveDraft();
        }}
        onChange={() => {
          markStarted();
          saveDraft();
        }}
        className="flex flex-col gap-6"
      >
        {draftRestored ? (
          <p role="status" className="m-0 text-sm text-[#8a8a8a]">
            {c.errors.draftRestored}
          </p>
        ) : null}
        <Honeypot name={HONEYPOT_FIELD} />

        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Field name="name" label={c.fields.name} error={errors.name as never} autoComplete="name" maxLength={120} required />
          <Field name="email" label={c.fields.email} error={errors.email as never} type="email" autoComplete="email" maxLength={254} required />
          <Field
            name="cpf"
            label={c.fields.cpf}
            error={errors.cpf as never}
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            maxLength={14}
            className={inputClass + " ph-no-capture"}
            onChange={(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
              event.currentTarget.value = maskCpf(event.currentTarget.value);
            }}
            required
          />
          <Field name="phone" label={c.fields.phone} error={errors.phone as never} type="tel" autoComplete="tel" maxLength={30} required />
          <Field name="city" label={c.fields.city} error={errors.city as never} autoComplete="address-level2" maxLength={120} required />

          <div className="flex flex-col gap-2">
            <label htmlFor="f-state" className="text-sm font-semibold text-white">
              {c.fields.state}
            </label>
            <select
              id="f-state"
              name="state"
              defaultValue=""
              required
              autoComplete="address-level1"
              aria-invalid={Boolean(errors.state)}
              aria-describedby="f-state-msg"
              className={inputClass}
            >
              <option value="" disabled>
                {c.fields.statePlaceholder}
              </option>
              {UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
            <p id="f-state-msg" className="m-0 text-sm text-[#ff6b7a]">
              {errorText(errors.state)}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="f-birthState" className="text-sm font-semibold text-white">
              {c.fields.birthState}
            </label>
            <select
              id="f-birthState"
              name="birthState"
              defaultValue=""
              required
              autoComplete="off"
              aria-invalid={Boolean(errors.birthState)}
              aria-describedby="f-birthState-msg"
              className={inputClass}
            >
              <option value="" disabled>
                {c.fields.statePlaceholder}
              </option>
              {UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
            <p id="f-birthState-msg" className="m-0 text-sm text-[#ff6b7a]">
              {errorText(errors.birthState)}
            </p>
          </div>
        </div>

        <Choice
          name="level"
          label={c.fields.level}
          options={LEVELS.map((value) => ({ value, label: t.apply.application.levels[value] }))}
          onChange={(next) => {
            setLevel(next);
            setErrors((current) => {
              const rest = { ...current };
              delete rest.course;
              delete rest.currentPeriod;
              return rest;
            });
          }}
          error={errors.level as never}
        />

        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Field
            name="institution"
            label={level === "high_school" ? c.fields.highSchoolInstitution : courseOptional ? `${c.fields.institution} ${c.optional}` : c.fields.institution}
            error={errors.institution as never}
            autoComplete="organization"
            maxLength={120}
          />
          {level === "high_school" ? null : (
            <Field
              name="course"
              label={courseOptional ? c.fields.courseOptional : c.fields.course}
              error={errors.course as never}
              maxLength={120}
            />
          )}
          {courseOptional ? null : (
            <>
              {level === "high_school" ? (
                <HighSchoolYear error={errorText(errors.currentPeriod)} readSavedYear={() => { const d = readDay1Draft(); return d?.fields.level === "high_school" ? d.fields.currentPeriod : undefined; }} />
              ) : (
                <Field
                  name="currentPeriod"
                  label={c.fields.currentPeriod}
                  error={errors.currentPeriod as never}
                  placeholder={c.fields.currentPeriodPlaceholder}
                  maxLength={60}
                />
              )}
              <Field
                name="expectedGraduation"
                label={level === "high_school" ? c.fields.highSchoolGraduation : c.fields.expectedGraduation}
                error={errors.expectedGraduation as never}
                placeholder={c.fields.expectedGraduationPlaceholder}
                inputMode="numeric"
                maxLength={7}
                onChange={(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                  event.currentTarget.value = maskMonthYear(event.currentTarget.value);
                }}
              />
            </>
          )}
        </div>

        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Field
            name="linkedin"
            label={c.fields.linkedin}
            error={errors.linkedin as never}
            placeholder={c.fields.linkedinPlaceholder}
            inputMode="url"
            maxLength={300}
          />
          <Field
            name="github"
            label={c.fields.github}
            error={errors.github as never}
            placeholder={c.fields.githubPlaceholder}
            autoComplete="off"
            maxLength={300}
          />
          <Field
            name="website"
            label={c.fields.website}
            error={errors.website as never}
            placeholder={c.fields.websitePlaceholder}
            inputMode="url"
            maxLength={300}
          />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="flex items-start gap-3 text-[15px] leading-relaxed text-[#ccc]">
              <input
                type="checkbox"
                name="consent"
                required
                aria-invalid={Boolean(errors.consent)}
                aria-describedby={errors.consent ? "f-consent-msg" : undefined}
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
            {errors.consent ? (
              <p id="f-consent-msg" className="m-0 pl-7 text-sm text-[#ff6b7a]">
                {errorText(errors.consent)}
              </p>
            ) : null}
          </div>

          {/* Optional and unchecked by default: refusing does not affect the registration. */}
          <label className="flex items-start gap-3 text-[15px] leading-relaxed text-[#ccc]">
            <input type="checkbox" name="consentSponsors" className="mt-1 h-4 w-4 shrink-0 accent-[#7a94fd]" />
            <span>{fill(c.sponsorsConsent, { sponsors: formatDay1Recipients(locale) })}</span>
          </label>

          {/* Separate, optional and unchecked by default; independent of the recruitment consent. */}
          <label className="flex items-start gap-3 rounded-2xl border border-[#3a3a3a] p-4 text-[15px] leading-relaxed text-[#ccc]">
            <input
              type="checkbox"
              name="consentEstudar"
              defaultChecked={false}
              className="mt-1 h-4 w-4 shrink-0 accent-[#7a94fd]"
            />
            <span>{c.estudarConsent}</span>
          </label>
        </div>

        {formError ? (
          <div role="alert" className="flex flex-col items-start gap-2 text-[15px] font-medium text-[#ff6b7a]">
            <p className="m-0">{formError.message}</p>
            {formError.requestId ? (
              <p className="m-0 text-sm font-normal text-[#aaa]">
                {c.errors.code} <span className="font-mono text-[#ccc]">{formError.requestId}</span>
              </p>
            ) : null}
            {formError.whatsapp ? (
              <a
                href={day1SupportWhatsAppUrl(c.errors.whatsappText + (formError.requestId ? " Código: " + formError.requestId : ""))}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-white underline decoration-htp-blue underline-offset-4"
              >
                {c.errors.whatsapp}
              </a>
            ) : null}
          </div>
        ) : null}

        <button type="submit" disabled={loading} className={primaryButton}>
          {loading ? c.submitting : c.submit}
        </button>
      </form>
      <Day1Resend />
      {hackathonLink}
    </>
  );
}
