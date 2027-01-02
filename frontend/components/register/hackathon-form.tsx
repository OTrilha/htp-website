"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { day1SupportWhatsAppUrl, formatDay1Recipients } from "@/content/day1";
import {
  HACKATHON_PITCH_MAX_WORDS,
  HACKATHON_PITCH_MIN_WORDS,
  hackathonExtraQuestion,
} from "@/content/hackathon";
import { siteConfig } from "@/content/site";
import { track as capture } from "@/lib/analytics/events";
import { fill } from "@/lib/fill";
import { useCopy } from "@/lib/i18n/context";
import { maskCpf, maskMonthYear } from "@/lib/register/day1-cpf";
import {
  HackathonApiError,
  lookupHackathonTeamClient,
  submitHackathon,
} from "@/lib/register/hackathon-client";
import {
  clearHackathonDraft,
  HACKATHON_DRAFT_FIELDS,
  newSubmissionId,
  readHackathonDraft,
  writeHackathonDraft,
} from "@/lib/register/hackathon-draft";
import type { HackathonTeamSummary } from "@/lib/register/hackathon-repository";
import {
  countWords,
  HACKATHON_ISSUE_CODES,
  hackathonIssuesOf,
  HONEYPOT_FIELD,
  LEVELS,
  LEVELS_WITH_OPTIONAL_COURSE,
  SHIRTS,
  UFS,
  type HackathonIssueCode,
  type HackathonRole,
} from "@/lib/register/hackathon-schema";

import {
  Choice,
  Field,
  Honeypot,
  focusFirstError,
  inputClass,
  primaryButton,
  secondaryButton,
} from "./fields";
import { HackathonResend } from "./hackathon-resend";
import { HighSchoolYear } from "./high-school-year";

type DoneState =
  | { kind: "created"; role: HackathonRole; teamCode?: string; leaderFirstName?: string }
  | { kind: "duplicate" }
  | { kind: "fallback"; role: HackathonRole; requestId?: string }
  | { kind: "closed" };

type ErrorBanner = { message: string; requestId?: string; whatsapp: boolean } | null;

function readFields(form: HTMLFormElement) {
  const data = new FormData(form);
  const values: Record<string, string> = {};
  for (const key of HACKATHON_DRAFT_FIELDS) values[key] = String(data.get(key) ?? "");
  return values;
}

function restoreFields(form: HTMLFormElement, fields: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(fields)) {
    if (!value) continue;
    const controls = form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      `[name="${key}"]`,
    );
    controls.forEach((control) => {
      if (control instanceof HTMLInputElement && (control.type === "radio" || control.type === "checkbox")) {
        control.checked = control.value === value;
      } else {
        control.value = value;
      }
    });
  }
}

export function HackathonForm({
  closesAt,
  initiallyClosed = false,
}: {
  closesAt: string;
  initiallyClosed?: boolean;
}) {
  const { locale, t } = useCopy();
  const c = t.apply.hackathon;
  const d1 = t.apply.day1;

  const formRef = useRef<HTMLFormElement>(null);
  const submissionIdRef = useRef<string>("");
  const submittingRef = useRef(false);

  const [role, setRole] = useState<HackathonRole | null>(null);
  const [teamCodeInput, setTeamCodeInput] = useState("");
  const [confirmedTeam, setConfirmedTeam] = useState<HackathonTeamSummary | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<ErrorBanner>(null);

  const [errors, setErrors] = useState<Record<string, HackathonIssueCode>>({});
  const [formError, setFormError] = useState<ErrorBanner>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [level, setLevel] = useState("");
  const [pitchWords, setPitchWords] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [done, setDone] = useState<DoneState | null>(initiallyClosed ? { kind: "closed" } : null);

  useEffect(() => {
    const remaining = new Date(closesAt).getTime() - Date.now();
    if (remaining > 0 && remaining <= 2_147_483_647) {
      const timer = window.setTimeout(() => {
        setDone((current) => current ?? { kind: "closed" });
      }, remaining);
      return () => window.clearTimeout(timer);
    }
  }, [closesAt]);

  useEffect(() => {
    capture("hackathon_form_viewed", {});
    const draft = readHackathonDraft();
    submissionIdRef.current = draft?.submissionId ?? newSubmissionId();
  }, []);

  // Restore saved draft fields (excluding CPF) when the form becomes visible.
  const showForm = role === "leader" || role === "solo" || (role === "member" && confirmedTeam !== null);

  useEffect(() => {
    if (!showForm) return;
    const draft = readHackathonDraft();
    const form = formRef.current;
    if (draft && form && Object.keys(draft.fields).length > 0) {
      restoreFields(form, draft.fields);
      const timer = window.setTimeout(() => {
        if (draft.fields.level) setLevel(draft.fields.level);
        if (draft.fields.pitch) setPitchWords(countWords(draft.fields.pitch));
        setDraftRestored(true);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [showForm]);

  const saveDraft = () => {
    if (!formRef.current) return;
    if (!submissionIdRef.current) submissionIdRef.current = newSubmissionId();
    writeHackathonDraft(submissionIdRef.current, role ?? undefined, readFields(formRef.current));
  };

  const selectRole = (next: HackathonRole) => {
    setRole(next);
    setConfirmedTeam(null);
    setLookupError(null);
    setFormError(null);
    setErrors({});
    capture("hackathon_mode_selected", { role: next });
  };

  const handleLookup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLookupError(null);
    if (!teamCodeInput.trim()) {
      setLookupError({ message: c.lookup.invalidCode, whatsapp: false });
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setLookupError({ message: d1.errors.offline, whatsapp: false });
      return;
    }
    setLookupLoading(true);
    try {
      const { team } = await lookupHackathonTeamClient(teamCodeInput);
      setConfirmedTeam(team);
      setTeamCodeInput(team.code);
      capture("hackathon_team_lookup", { outcome: "ok" });
    } catch (error) {
      const apiErr = error instanceof HackathonApiError ? error : null;
      const code = apiErr?.code ?? "server";
      capture("hackathon_team_lookup", { outcome: code });
      if (code === "closed") {
        setDone({ kind: "closed" });
      } else if (code === "invalid_code") {
        setLookupError({ message: c.lookup.invalidCode, whatsapp: false });
      } else if (code === "team_not_found") {
        setLookupError({ message: c.lookup.notFound, whatsapp: false });
      } else if (code === "team_full") {
        setLookupError({
          message: apiErr?.leaderFirstName ? fill(c.lookup.full, { team: apiErr.leaderFirstName }) : c.lookup.fullGeneric,
          whatsapp: false,
        });
      } else {
        setLookupError({
          message: c.lookup.unavailable,
          requestId: apiErr?.requestId,
          whatsapp: true,
        });
      }
    } finally {
      setLookupLoading(false);
    }
  };

  const courseOptional = LEVELS_WITH_OPTIONAL_COURSE.includes(level as (typeof LEVELS)[number]);
  const errorText = (code: HackathonIssueCode | undefined) =>
    code ? ((t.apply.errors as Record<string, string>)[code] ?? t.apply.errors.invalid) : undefined;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!role) return;
    if (Date.now() >= new Date(closesAt).getTime()) {
      setDone({ kind: "closed" });
      return;
    }

    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    const body = {
      role,
      videoUrl: role === "leader" ? value("videoUrl") : undefined,
      teamCode: role === "member" ? confirmedTeam?.code ?? teamCodeInput : undefined,
      name: value("name"),
      birthDate: value("birthDate"),
      email: value("email"),
      phone: value("phone"),
      city: value("city"),
      state: value("state") || undefined,
      cpf: value("cpf"),
      birthState: value("birthState") || undefined,
      level: value("level") || undefined,
      institution: value("institution"),
      course: value("level") === "high_school" ? "" : value("course"),
      currentPeriod: value("currentPeriod"),
      expectedGraduation: value("expectedGraduation"),
      shirt: value("shirt") || undefined,
      github: value("github"),
      linkedin: value("linkedin"),
      website: value("website"),
      pitch: value("pitch"),
      achievement1: value("achievement1"),
      achievement2: value("achievement2"),
      topProject: value("topProject"),
      topProjectRole: value("topProjectRole"),
      topProjectLink: value("topProjectLink"),
      extraAnswer: hackathonExtraQuestion.enabled ? value("extraAnswer") : undefined,
      consent: data.get("consent") === "on" || undefined,
      consentSponsors: data.get("consentSponsors") === "on",
      consentEstudar: data.get("consentEstudar") === "on",
      locale,
      [HONEYPOT_FIELD]: value(HONEYPOT_FIELD),
    };

    const issues = hackathonIssuesOf(body);
    setErrors(issues ?? {});
    setFormError(null);
    if (issues) return focusFirstError(formRef.current, issues as Record<string, never>);

    if (submittingRef.current) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setFormError({ message: d1.errors.offline, whatsapp: false });
      capture("hackathon_submit_error", { code: "offline", role });
      return;
    }

    if (!submissionIdRef.current) submissionIdRef.current = newSubmissionId();
    submittingRef.current = true;
    setLoading(true);
    capture("hackathon_submit_attempt", { role });

    try {
      const result = await submitHackathon({
        ...(body as Parameters<typeof submitHackathon>[0]),
        submissionId: submissionIdRef.current,
      });
      clearHackathonDraft();
      setSubmittedEmail(body.email.trim());

      if (result.fallback) {
        capture("hackathon_submit_fallback", { role });
        setDone({ kind: "fallback", role, requestId: result.requestId });
      } else if (result.duplicate) {
        capture("hackathon_submit_duplicate", { role });
        setDone({ kind: "duplicate" });
      } else {
        capture("hackathon_submit_success", { role });
        setDone({
          kind: "created",
          role: result.role,
          teamCode: result.teamCode,
          leaderFirstName: result.leaderFirstName,
        });
      }
    } catch (error) {
      const apiErr = error instanceof HackathonApiError ? error : null;
      const status = apiErr?.status;
      const code = apiErr?.code;

      if (code === "closed") {
        setDone({ kind: "closed" });
        setLoading(false);
        submittingRef.current = false;
        return;
      }
      if (apiErr?.issues) {
        const serverIssues: Record<string, HackathonIssueCode> = {};
        for (const [field, issueCode] of Object.entries(apiErr.issues)) {
          serverIssues[field] = (HACKATHON_ISSUE_CODES as readonly string[]).includes(issueCode)
            ? (issueCode as HackathonIssueCode)
            : "invalid";
        }
        setErrors(serverIssues);
        focusFirstError(formRef.current, serverIssues as Record<string, never>);
      } else if (code === "team_full") {
        setFormError({
          message: (apiErr?.leaderFirstName ?? confirmedTeam?.leaderFirstName) ? fill(c.lookup.full, { team: apiErr?.leaderFirstName ?? confirmedTeam?.leaderFirstName ?? "" }) : c.lookup.fullGeneric,
          requestId: apiErr?.requestId,
          whatsapp: false,
        });
      } else if (code === "team_not_found") {
        setFormError({
          message: c.lookup.notFound,
          requestId: apiErr?.requestId,
          whatsapp: false,
        });
      } else {
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        setFormError({
          message: offline ? d1.errors.offline : d1.errors.failed,
          requestId: apiErr?.requestId,
          whatsapp: !offline,
        });
      }
      const trackCode =
        status === undefined ? "network" : apiErr?.issues ? "validation" : code ?? "http_" + status;
      capture("hackathon_submit_error", { code: trackCode, role });
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const ruleNote = (
    <p className="m-0 border-l-2 border-htp-blue pl-4 text-[15px] leading-relaxed text-[#ccc]">{c.ruleNote}</p>
  );

  const day1Link = (
    <p className="m-0 text-[15px] text-[#8a8a8a]">
      <Link href="/register/day1" className="font-semibold text-white underline decoration-htp-blue underline-offset-4">
        {c.day1Link}
      </Link>
    </p>
  );

  // Confirmation / closed screens
  if (done) {
    if (done.kind === "closed") {
      return (
        <>
          {ruleNote}
          <div role="status" className="flex flex-col items-start gap-5 rounded-[28px] border-[1.5px] border-htp-blue p-8 sm:p-10">
            <p className="m-0 text-[clamp(30px,4vw,42px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
              {c.closed.title}
            </p>
            <p className="m-0 max-w-[560px] text-lg leading-relaxed text-[#aaa]">{c.closed.body}</p>
            <Link href="/" className={primaryButton}>
              {c.closed.back}
            </Link>
          </div>
          <HackathonResend />
          {day1Link}
        </>
      );
    }

    if (done.kind === "duplicate") {
      return (
        <>
          <div role="status" className="flex flex-col items-start gap-5 rounded-[28px] border-[1.5px] border-htp-blue p-8 sm:p-10">
            <p className="m-0 text-[clamp(30px,4vw,42px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
              {c.duplicate.title}
            </p>
            <p className="m-0 max-w-[560px] text-lg leading-relaxed text-[#aaa]">{c.duplicate.body}</p>
            <Link href="/" className="text-[15px] text-[#aaa] underline underline-offset-4 hover:text-white">
              {c.duplicate.back}
            </Link>
          </div>
          <HackathonResend initialEmail={submittedEmail} />
          {day1Link}
        </>
      );
    }

    if (done.kind === "fallback") {
      return (
        <>
          <div role="status" className="flex flex-col items-start gap-5 rounded-[28px] border-[1.5px] border-htp-blue p-8 sm:p-10">
            <p className="m-0 text-[clamp(30px,4vw,42px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
              {c.fallback.title}
            </p>
            <p className="m-0 max-w-[560px] text-lg leading-relaxed text-[#aaa]">
              {done.role === "leader" ? c.fallback.leaderBody : c.fallback.body}
            </p>
            {done.requestId ? (
              <p className="m-0 text-sm text-[#8a8a8a]">
                {d1.errors.code} <span className="font-mono text-[#ccc]">{done.requestId}</span>
              </p>
            ) : null}
            <Link href="/" className="text-[15px] text-[#aaa] underline underline-offset-4 hover:text-white">
              {c.success.back}
            </Link>
          </div>
          {day1Link}
        </>
      );
    }

    // Created: leader, member or solo
    const teamUrl =
      typeof window !== "undefined"
        ? window.location.origin + "/register/team"
        : new URL("/register/team", siteConfig.url + "/").toString();

    const whatsappShareHref =
      done.role === "leader" && done.teamCode
        ? "https://wa.me/?text=" +
          encodeURIComponent(
            fill(c.codeBox.whatsappShare, {
              code: done.teamCode,
              url: teamUrl,
            }),
          )
        : undefined;

    const title =
      done.role === "leader"
        ? c.success.leaderTitle
        : done.role === "member"
          ? fill(c.success.memberTitle, { team: done.leaderFirstName ?? "" })
          : c.success.soloTitle;

    const bodyText =
      done.role === "leader"
        ? c.success.leaderBody
        : done.role === "member"
          ? c.success.memberBody
          : c.success.soloBody;

    return (
      <>
        <div role="status" className="flex flex-col items-start gap-6 rounded-[28px] border-[1.5px] border-htp-blue p-8 sm:p-10">
          <p className="m-0 text-[clamp(30px,4vw,42px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
            {title}
          </p>

          {done.role === "leader" && done.teamCode ? (
            <div className="flex w-full flex-col gap-4 rounded-[20px] border border-[#2f2f2f] bg-[#0e0e0e] p-6">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a8a8a]">
                {c.codeBox.label}
              </span>
              <p
                data-testid="team-code"
                className="m-0 font-mono text-[clamp(32px,5vw,44px)] font-extrabold tracking-[0.08em] text-htp-blue"
              >
                {done.teamCode}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(done.teamCode ?? "").catch(() => {});
                    setCopiedCode(true);
                    window.setTimeout(() => setCopiedCode(false), 2500);
                  }}
                  className={primaryButton}
                >
                  {copiedCode ? c.codeBox.copied : c.codeBox.copy}
                </button>
                {whatsappShareHref ? (
                  <a
                    href={whatsappShareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={secondaryButton}
                  >
                    {c.codeBox.whatsapp}
                  </a>
                ) : null}
              </div>
              <p className="m-0 text-sm leading-relaxed text-[#aaa]">{c.codeBox.hint}</p>
            </div>
          ) : null}

          <p className="m-0 max-w-[560px] text-lg leading-relaxed text-[#aaa]">{bodyText}</p>
          <Link href="/" className="text-[15px] text-[#aaa] underline underline-offset-4 hover:text-white">
            {c.success.back}
          </Link>
        </div>
        <HackathonResend initialEmail={submittedEmail} />
        {day1Link}
      </>
    );
  }

  // Step 1: Choose mode
  if (!role) {
    const cards: { id: HackathonRole; title: string; body: string }[] = [
      { id: "leader", title: c.modes.leader.title, body: c.modes.leader.body },
      { id: "member", title: c.modes.member.title, body: c.modes.member.body },
      { id: "solo", title: c.modes.solo.title, body: c.modes.solo.body },
    ];
    return (
      <>
        {ruleNote}
        <section className="flex flex-col gap-5">
          <h2 className="m-0 text-xl font-bold text-white">{c.choiceHeading}</h2>
          <div className="grid gap-4">
            {cards.map((card) => (
              <button
                key={card.id}
                type="button"
                data-testid={"mode-" + card.id}
                onClick={() => selectRole(card.id)}
                className="group flex cursor-pointer flex-col items-start gap-2 rounded-[24px] border-[1.5px] border-[#2f2f2f] bg-[#0b0b0b] p-6 text-left transition-colors hover:border-htp-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-htp-blue sm:p-7"
              >
                <span className="flex w-full items-center justify-between text-xl font-extrabold text-white transition-colors group-hover:text-htp-blue">
                  <span>{card.title}</span>
                  <span aria-hidden="true" className="text-htp-blue">
                    →
                  </span>
                </span>
                <span className="text-[15px] leading-relaxed text-[#aaa]">{card.body}</span>
              </button>
            ))}
          </div>
        </section>
        <HackathonResend />
        {day1Link}
      </>
    );
  }

  // Step 2a: Member enters team code
  if (role === "member" && !confirmedTeam) {
    return (
      <>
        {ruleNote}
        <div className="flex items-center justify-between gap-4">
          <h2 className="m-0 text-xl font-bold text-white">{c.lookup.heading}</h2>
          <button
            type="button"
            onClick={() => setRole(null)}
            className="cursor-pointer border-0 bg-transparent p-0 text-sm text-[#aaa] underline underline-offset-4 hover:text-white"
          >
            {c.changeMode}
          </button>
        </div>

        <form onSubmit={handleLookup} noValidate className="flex flex-col gap-5 rounded-[24px] border border-[#2a2a2a] bg-[#0b0b0b] p-6 sm:p-8">
          <div className="flex flex-col gap-2">
            <label htmlFor="f-team-code-lookup" className="text-sm font-semibold text-white">
              {c.lookup.label}
            </label>
            <input
              id="f-team-code-lookup"
              name="teamCodeLookup"
              type="text"
              autoComplete="off"
              placeholder={c.lookup.placeholder}
              value={teamCodeInput}
              onChange={(event) => setTeamCodeInput(event.target.value.toUpperCase())}
              className={inputClass + " font-mono uppercase tracking-[0.08em]"}
            />
          </div>

          {lookupError ? (
            <div role="alert" className="flex flex-col items-start gap-2 text-[15px] font-medium text-[#ff6b7a]">
              <p className="m-0">{lookupError.message}</p>
              {lookupError.requestId ? (
                <p className="m-0 text-sm font-normal text-[#aaa]">
                  {d1.errors.code} <span className="font-mono text-[#ccc]">{lookupError.requestId}</span>
                </p>
              ) : null}
              {lookupError.whatsapp ? (
                <a
                  href={day1SupportWhatsAppUrl(
                    "Oi! Tentei entrar numa equipe no hackathon do Hack The Path e deu erro." +
                      (lookupError.requestId ? " Código: " + lookupError.requestId : ""),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-semibold text-white underline decoration-htp-blue underline-offset-4"
                >
                  {d1.errors.whatsapp}
                </a>
              ) : null}
            </div>
          ) : null}

          <button type="submit" disabled={lookupLoading} className={primaryButton}>
            {lookupLoading ? c.lookup.checking : c.lookup.button}
          </button>
        </form>
        <HackathonResend />
      </>
    );
  }

  // Step 2b: Individual form (Leader / Member with confirmed team / Solo)
  const pitchInRange = pitchWords >= HACKATHON_PITCH_MIN_WORDS && pitchWords <= HACKATHON_PITCH_MAX_WORDS;
  const submitLabel =
    role === "leader" ? c.submitLeader : role === "member" ? c.submitMember : c.submitSolo;

  return (
    <>
      {ruleNote}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full border border-htp-blue/60 bg-htp-blue/10 px-4 py-1.5 text-sm font-semibold text-htp-blue">
          {role === "leader"
            ? c.modes.leader.title
            : role === "member"
              ? c.modes.member.title
              : c.modes.solo.title}
        </span>
        <button
          type="button"
          onClick={() => {
            setRole(null);
            setConfirmedTeam(null);
            setFormError(null);
            setErrors({});
          }}
          className="cursor-pointer border-0 bg-transparent p-0 text-sm text-[#aaa] underline underline-offset-4 hover:text-white"
        >
          {c.changeMode}
        </button>
      </div>

      {role === "member" && confirmedTeam ? (
        <div
          role="status"
          data-testid="confirmed-team-banner"
          className="flex flex-col gap-2 rounded-[20px] border-[1.5px] border-htp-blue bg-[#0d1018] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-lg font-bold text-white">
              {fill(c.lookup.confirmedTitle, { team: confirmedTeam.leaderFirstName })}
            </p>
            <span className="font-mono text-sm font-bold text-htp-blue">{confirmedTeam.code}</span>
          </div>
          {confirmedTeam.memberFirstNames.some((_, index) => index > 0) ? (
            <p className="m-0 text-sm text-[#bbb]">
              {fill(c.lookup.confirmedMembers, {
                names: confirmedTeam.memberFirstNames.slice(1).join(", "),
              })}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setConfirmedTeam(null);
              setLookupError(null);
            }}
            className="w-fit cursor-pointer border-0 bg-transparent p-0 text-xs text-[#aaa] underline underline-offset-4 hover:text-white"
          >
            {c.lookup.changeCode}
          </button>
        </div>
      ) : null}

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        onInput={() => saveDraft()}
        onChange={() => saveDraft()}
        className="flex flex-col gap-8"
      >
        {draftRestored ? (
          <p role="status" className="m-0 text-sm text-[#8a8a8a]">
            {d1.errors.draftRestored}
          </p>
        ) : null}
        <Honeypot name={HONEYPOT_FIELD} />

        {/* Team section for leader */}
        {role === "leader" ? (
          <section className="flex flex-col gap-5 rounded-[24px] border border-[#2a2a2a] bg-[#0b0b0b] p-6 sm:p-7">
            <h2 className="m-0 text-lg font-bold text-white">{c.teamSection.heading}</h2>
            <div className="flex flex-col gap-2 rounded-2xl border border-[#262626] bg-black p-4">
              <p className="m-0 text-sm font-bold text-htp-blue">{c.teamSection.videoTitle}</p>
              <p className="m-0 text-sm leading-relaxed text-[#ccc]">{c.teamSection.videoPrompt}</p>
            </div>
            <Field
              name="videoUrl"
              label={c.teamSection.videoLabel}
              placeholder={c.teamSection.videoPlaceholder}
              hint={c.teamSection.videoHint}
              error={errors.videoUrl as never}
              errorMessage={errors.videoUrl === "invalid_video_url" ? c.teamSection.videoError : undefined}
              type="url"
              maxLength={400}
              required
            />
          </section>
        ) : null}

        {/* Personal & contact details */}
        <section className="flex flex-col gap-5">
          <h2 className="m-0 text-lg font-bold text-white">{c.personalSection}</h2>

          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field name="name" label={d1.fields.name} error={errors.name as never} autoComplete="name" maxLength={120} required />
            <Field
              name="birthDate"
              label={c.fields.birthDate}
              error={errors.birthDate as never}
              type="date"
              required
            />
          </div>

          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field name="email" label={d1.fields.email} error={errors.email as never} type="email" autoComplete="email" maxLength={254} required />
            <Field
              name="phone"
              label={d1.fields.phone}
              error={errors.phone as never}
              type="tel"
              autoComplete="tel"
              placeholder="(83) 99999-9999"
              maxLength={30}
              required
            />
          </div>

          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field
              name="cpf"
              label={d1.fields.cpf}
              placeholder="000.000.000-00"
              error={errors.cpf as never}
              inputMode="numeric"
              maxLength={14}
              required
              onChange={(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                event.target.value = maskCpf(event.target.value);
              }}
            />
            <div className="flex flex-col gap-2">
              <label htmlFor="f-birthState" className="text-sm font-semibold text-white">
                {d1.fields.birthState}
              </label>
              <select
                id="f-birthState"
                name="birthState"
                defaultValue=""
                aria-invalid={Boolean(errors.birthState)}
                className={inputClass}
              >
                <option value="">{d1.fields.statePlaceholder}</option>
                {UFS.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
              {errors.birthState ? (
                <p className="m-0 text-sm text-[#ff6b7a]">{errorText(errors.birthState)}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field name="city" label={d1.fields.city} error={errors.city as never} autoComplete="address-level2" maxLength={120} required />
            <div className="flex flex-col gap-2">
              <label htmlFor="f-state" className="text-sm font-semibold text-white">
                {d1.fields.state}
              </label>
              <select
                id="f-state"
                name="state"
                defaultValue=""
                aria-invalid={Boolean(errors.state)}
                className={inputClass}
              >
                <option value="">{d1.fields.statePlaceholder}</option>
                {UFS.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
              {errors.state ? (
                <p className="m-0 text-sm text-[#ff6b7a]">{errorText(errors.state)}</p>
              ) : null}
            </div>
          </div>

          <Choice
            name="level"
            label={d1.fields.level}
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
              label={level === "high_school" ? d1.fields.highSchoolInstitution : d1.fields.institution}
              error={errors.institution as never}
              maxLength={120}
              required={!courseOptional}
            />
            {level === "high_school" ? null : (
              <Field
                name="course"
                label={courseOptional ? d1.fields.courseOptional : d1.fields.course}
                error={errors.course as never}
                maxLength={120}
                required={!courseOptional}
              />
            )}
          </div>

          {courseOptional ? null : (
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {level === "high_school" ? (
                <HighSchoolYear
                  error={errorText(errors.currentPeriod)}
                  required
                  readSavedYear={() => {
                    const draft = readHackathonDraft();
                    return draft?.fields.level === "high_school" ? draft.fields.currentPeriod : undefined;
                  }}
                />
              ) : (
                <Field
                  name="currentPeriod"
                  label={d1.fields.currentPeriod}
                  placeholder="Ex.: 5º período"
                  error={errors.currentPeriod as never}
                  maxLength={60}
                  required
                />
              )}
              <Field
                name="expectedGraduation"
                label={level === "high_school" ? d1.fields.highSchoolGraduation : d1.fields.expectedGraduation}
                placeholder="MM/AAAA"
                error={errors.expectedGraduation as never}
                inputMode="numeric"
                maxLength={7}
                required
                onChange={(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                  event.target.value = maskMonthYear(event.target.value);
                }}
              />
            </div>
          )}

          <Choice
            name="shirt"
            label={c.fields.shirt}
            options={SHIRTS.map((value) => ({ value, label: value.toUpperCase() }))}
            error={errors.shirt as never}
          />

          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
            <Field
              name="github"
              label={d1.fields.github}
              placeholder={d1.fields.githubPlaceholder}
              error={errors.github as never}
              maxLength={300}
            />
            <Field
              name="linkedin"
              label={d1.fields.linkedin}
              placeholder={d1.fields.linkedinPlaceholder}
              error={errors.linkedin as never}
              maxLength={300}
            />
            <Field
              name="website"
              label={d1.fields.website}
              placeholder={d1.fields.websitePlaceholder}
              error={errors.website as never}
              maxLength={300}
            />
          </div>
        </section>

        {/* Selection questions */}
        <section className="flex flex-col gap-5">
          <h2 className="m-0 text-lg font-bold text-white">{c.questionsSection}</h2>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor="f-pitch" className="text-sm font-semibold text-white">
                {c.fields.pitch}
              </label>
              <span
                data-testid="pitch-word-count"
                className={
                  "text-xs font-semibold " +
                  (pitchWords === 0
                    ? "text-[#8a8a8a]"
                    : pitchInRange
                      ? "text-[#7ee787]"
                      : "text-[#f2cc60]")
                }
              >
                {fill(c.wordCount, { count: String(pitchWords) })}
              </span>
            </div>
            <textarea
              id="f-pitch"
              name="pitch"
              rows={7}
              aria-invalid={Boolean(errors.pitch)}
              className={inputClass + " resize-y"}
              required
              onChange={(event) => setPitchWords(countWords(event.target.value))}
            />
            <p className={"m-0 text-sm " + (errors.pitch ? "text-[#ff6b7a]" : "text-[#8a8a8a]")}>
              {errors.pitch ? errorText(errors.pitch) : c.fields.pitchHint}
            </p>
          </div>

          <Field
            name="achievement1"
            label={c.fields.achievement1}
            hint={c.fields.achievementsHint}
            error={errors.achievement1 as never}
            textarea
            maxLength={2000}
            required
          />

          <Field
            name="achievement2"
            label={c.fields.achievement2}
            hint={c.fields.achievementsHint}
            error={errors.achievement2 as never}
            textarea
            maxLength={2000}
            required
          />

          <Field
            name="topProject"
            label={c.fields.topProject}
            hint={c.fields.topProjectHint}
            error={errors.topProject as never}
            textarea
            maxLength={2000}
            required
          />

          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field
              name="topProjectRole"
              label={c.fields.topProjectRole}
              placeholder={c.fields.topProjectRolePlaceholder}
              error={errors.topProjectRole as never}
              maxLength={300}
              required
            />
            <Field
              name="topProjectLink"
              label={c.fields.topProjectLink}
              placeholder={c.fields.topProjectLinkPlaceholder}
              error={errors.topProjectLink as never}
              maxLength={300}
            />
          </div>

          {hackathonExtraQuestion.enabled ? (
            <Field
              name={hackathonExtraQuestion.key}
              label={locale === "en" ? hackathonExtraQuestion.labelEn : hackathonExtraQuestion.labelPt}
              hint={locale === "en" ? hackathonExtraQuestion.hintEn : hackathonExtraQuestion.hintPt}
              error={errors.extraAnswer as never}
              textarea
              maxLength={hackathonExtraQuestion.maxLength}
              required={hackathonExtraQuestion.required}
            />
          ) : null}
        </section>

        {/* Consents */}
        <div className="flex flex-col gap-4 border-t border-[#2a2a2a] pt-6">
          <div className="flex flex-col gap-1">
            <label className="flex items-start gap-3 text-[15px] leading-relaxed text-[#ccc]">
              <input
                type="checkbox"
                name="consent"
                aria-invalid={Boolean(errors.consent)}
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
              <p className="m-0 pl-7 text-sm text-[#ff6b7a]">{errorText(errors.consent)}</p>
            ) : null}
          </div>

          <label className="flex items-start gap-3 text-[15px] leading-relaxed text-[#ccc]">
            <input
              type="checkbox"
              name="consentSponsors"
              className="mt-1 h-4 w-4 shrink-0 accent-[#7a94fd]"
            />
            <span>{fill(d1.sponsorsConsent, { sponsors: formatDay1Recipients(locale) })}</span>
          </label>

          <label className="flex items-start gap-3 text-[15px] leading-relaxed text-[#ccc]">
            <input
              type="checkbox"
              name="consentEstudar"
              className="mt-1 h-4 w-4 shrink-0 accent-[#7a94fd]"
            />
            <span>{d1.estudarConsent}</span>
          </label>
        </div>

        {formError ? (
          <div role="alert" className="flex flex-col items-start gap-2 text-[15px] font-medium text-[#ff6b7a]">
            <p className="m-0">{formError.message}</p>
            {formError.requestId ? (
              <p className="m-0 text-sm font-normal text-[#aaa]">
                {d1.errors.code} <span className="font-mono text-[#ccc]">{formError.requestId}</span>
              </p>
            ) : null}
            {formError.whatsapp ? (
              <a
                href={day1SupportWhatsAppUrl(
                  "Oi! Tentei me inscrever no hackathon do Hack The Path e deu erro." +
                    (formError.requestId ? " Código: " + formError.requestId : ""),
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-white underline decoration-htp-blue underline-offset-4"
              >
                {d1.errors.whatsapp}
              </a>
            ) : null}
          </div>
        ) : null}

        <button type="submit" disabled={loading} className={primaryButton}>
          {loading ? c.submitting : submitLabel}
        </button>
      </form>
      <HackathonResend />
      {day1Link}
    </>
  );
}
