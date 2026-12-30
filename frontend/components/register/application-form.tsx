"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import {
  track as capture,
  waitlistFailureReason,
} from "@/lib/analytics/events";
import { fill } from "@/lib/fill";
import { useCopy } from "@/lib/i18n/context";
import {
  ApiError,
  getTeam,
  submitApplication,
  type TeamSummary,
} from "@/lib/register/client";
import {
  AREAS,
  HONEYPOT_FIELD,
  LEVELS,
  SHIRTS,
  STEP_FIELDS,
  TEAM_MAX,
  TEAM_MIN,
  YES_NO,
  applicationSchema,
  issuesOf,
  type IssueCode,
} from "@/lib/register/schema";

import {
  Choice,
  Consent,
  Field,
  FormError,
  Honeypot,
  focusFirstError,
  primaryButton,
  secondaryButton,
} from "./fields";

const STEPS = ["personal", "selection"] as const;

/** Step 2 of the flow: each person's own application (leader included), reached through the team's invite link. */
export function ApplicationForm({ code }: { code: string }) {
  const { locale, t } = useCopy();
  const c = t.apply.application;
  const formRef = useRef<HTMLFormElement>(null);
  const [team, setTeam] = useState<TeamSummary | "missing" | null>(null);
  const [step, setStep] = useState(0);
  const [area, setArea] = useState("");
  const [building, setBuilding] = useState("");
  const [errors, setErrors] = useState<Record<string, IssueCode>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    getTeam(code).then(setTeam, () => setTeam("missing"));
  }, [code]);

  if (team === null) return <p className="m-0 text-[#aaa]">{c.loading}</p>;

  if (team === "missing") {
    return (
      <div className="flex flex-col items-start gap-4">
        <h1 className="m-0 text-[clamp(32px,4vw,44px)] font-extrabold tracking-[-0.02em]">
          {c.notFoundTitle}
        </h1>
        <p className="m-0 text-lg text-[#aaa]">{c.notFoundBody}</p>
      </div>
    );
  }

  if (done) {
    return (
      <div
        role="status"
        className="flex flex-col items-start gap-5 rounded-[28px] border-[1.5px] border-htp-blue p-8 sm:p-10"
      >
        <p className="m-0 text-[clamp(32px,4vw,44px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
          {c.success.title}
        </p>
        <p className="m-0 max-w-[560px] text-lg leading-relaxed text-[#aaa]">
          {fill(c.success.body, { min: TEAM_MIN, max: TEAM_MAX })}
        </p>
        <Link href="/" className={primaryButton}>
          {c.success.back}
        </Link>
      </div>
    );
  }

  if (team.submitted || team.members.length >= TEAM_MAX) {
    return (
      <div className="flex flex-col items-start gap-4">
        <h1 className="m-0 text-[clamp(32px,4vw,44px)] font-extrabold tracking-[-0.02em]">
          {c.closedTitle}
        </h1>
        <p className="m-0 text-lg text-[#aaa]">
          {fill(c.closedBody, { leader: team.leaderName })}
        </p>
      </div>
    );
  }

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  const collect = (): Record<string, unknown> => {
    const data = new FormData(formRef.current!);
    const value = (key: string) =>
      (data.get(key) as string | null) ?? undefined;
    return {
      teamCode: code,
      ...Object.fromEntries(
        [...STEP_FIELDS.personal, ...STEP_FIELDS.selection].map((key) => [
          key,
          value(key),
        ]),
      ),
      consent: data.get("consent") === "on" || undefined,
      locale,
      [HONEYPOT_FIELD]: value(HONEYPOT_FIELD),
    };
  };

  /** Issues for the fields shown up to this step; consent sits on the last one. */
  const issuesUpTo = (index: number) => {
    const owned = new Set<string>(
      STEPS.slice(0, index + 1).flatMap((s) => STEP_FIELDS[s]),
    );
    if (index === STEPS.length - 1) owned.add("consent");
    const all = issuesOf(applicationSchema, collect()) ?? {};
    const issues = Object.fromEntries(
      Object.entries(all).filter(([key]) => owned.has(key)),
    );
    return Object.keys(issues).length ? issues : null;
  };

  const goNext = () => {
    const issues = issuesUpTo(step);
    setErrors(issues ?? {});
    if (issues) return focusFirstError(formRef.current, issues);
    capture("registration_step", { step: current });
    setStep(step + 1);
    window.scrollTo({ top: 0 });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!last) return goNext();

    const issues = issuesUpTo(step);
    setErrors(issues ?? {});
    setFormError("");
    if (issues) {
      // An earlier step can only be wrong if it was edited after leaving it; send the person back there.
      const back = STEPS.findIndex((s) =>
        STEP_FIELDS[s].some((f) => f in issues),
      );
      if (back !== -1 && back !== step) setStep(back);
      return requestAnimationFrame(() =>
        focusFirstError(formRef.current, issues),
      );
    }

    setLoading(true);
    try {
      await submitApplication(applicationSchema.parse(collect()));
      capture("registration_submitted", {});
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined;
      capture("registration_failed", {
        step: "application",
        reason: waitlistFailureReason(status),
      });
      setFormError(
        status === 409
          ? t.apply.errors.taken
          : status === 410
            ? t.apply.errors.full
            : t.apply.errors.generic,
      );
    } finally {
      setLoading(false);
    }
  };

  const f = c.fields;
  const options = <K extends string>(
    keys: readonly K[],
    labels: Record<K, string>,
  ) => keys.map((value) => ({ value, label: labels[value] }));

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <p className="m-0 w-fit bg-htp-blue px-3 py-[6px] text-[13px] font-bold uppercase tracking-[0.06em] text-black">
          {fill(c.eyebrow, { leader: team.leaderName.split(" ")[0] })}
        </p>
        <h1 className="m-0 text-[clamp(36px,4vw,60px)] leading-[0.98] tracking-[-0.035em]">
          <span className="font-light">{c.headingLine1}</span>{" "}
          <strong className="font-extrabold">{c.headingLine2}</strong>
        </h1>
      </div>

      <p className="m-0 text-[15px] leading-relaxed text-[#aaa]">
        {team.members.length
          ? fill(c.teamLine, {
              leader: team.leaderName,
              members: team.members.join(", "),
            })
          : fill(c.teamLineEmpty, { leader: team.leaderName })}
      </p>

      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-10"
      >
        <Honeypot name={HONEYPOT_FIELD} />

        <ol
          className="m-0 flex list-none flex-wrap gap-2 p-0"
          aria-label={fill(c.stepOf, { n: step + 1, total: STEPS.length })}
        >
          {STEPS.map((s, i) => (
            <li
              key={s}
              aria-current={i === step ? "step" : undefined}
              className={`rounded-full border-[1.5px] px-4 py-2 text-[13px] font-bold uppercase tracking-[0.06em] ${
                i === step
                  ? "border-htp-blue bg-htp-blue text-black"
                  : i < step
                    ? "border-htp-blue text-htp-blue"
                    : "border-[#3a3a3a] text-[#8a8a8a]"
              }`}
            >
              {i + 1}. {c.steps[s]}
            </li>
          ))}
        </ol>

        <div hidden={current !== "personal"} className="flex flex-col gap-6">
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field
              name="name"
              label={f.name}
              error={errors.name}
              autoComplete="name"
              maxLength={120}
            />
            <Field
              name="birthDate"
              label={f.birthDate}
              error={errors.birthDate}
              type="date"
              autoComplete="bday"
            />
            <Field
              name="email"
              label={f.email}
              error={errors.email}
              type="email"
              autoComplete="email"
              maxLength={254}
            />
            <Field
              name="phone"
              label={f.phone}
              error={errors.phone}
              type="tel"
              autoComplete="tel"
              placeholder="(83) 99999-9999"
              maxLength={30}
            />
            <Field
              name="institution"
              label={f.institution}
              error={errors.institution}
              autoComplete="organization"
              maxLength={120}
            />
            <Field
              name="course"
              label={f.course}
              error={errors.course}
              maxLength={120}
            />
          </div>
          <Choice
            name="level"
            label={f.level}
            options={options(LEVELS, c.levels)}
            error={errors.level}
          />
          <Field
            name="role"
            label={f.role}
            error={errors.role}
            placeholder={f.rolePlaceholder}
            maxLength={120}
          />
          <fieldset className="m-0 flex flex-col border-0 p-0">
            <legend className="mb-4 p-0 text-sm font-semibold text-white">
              {f.links}
            </legend>
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
              <Field
                name="github"
                label={f.github}
                error={errors.github}
                type="url"
                placeholder="https://github.com/"
                maxLength={300}
              />
              <Field
                name="linkedin"
                label={f.linkedin}
                error={errors.linkedin}
                type="url"
                placeholder="https://linkedin.com/in/"
                maxLength={300}
              />
              <Field
                name="site"
                label={f.site}
                error={errors.site}
                type="url"
                placeholder="https://"
                maxLength={300}
              />
            </div>
          </fieldset>
          <Choice
            name="shirt"
            label={f.shirt}
            options={options(SHIRTS, c.shirts)}
            error={errors.shirt}
          />
        </div>

        <div hidden={current !== "selection"} className="flex flex-col gap-6">
          <Field
            textarea
            name="about"
            label={f.about}
            error={errors.about}
            maxLength={1500}
          />
          <Field
            textarea
            name="fiveYears"
            label={f.fiveYears}
            error={errors.fiveYears}
            maxLength={1500}
          />
          <Field
            textarea
            name="proudest"
            label={f.proudest}
            error={errors.proudest}
            maxLength={1500}
          />
          <Field
            textarea
            name="whyHtp"
            label={f.whyHtp}
            error={errors.whyHtp}
            maxLength={1500}
          />
          <Choice
            name="area"
            label={f.area}
            options={options(AREAS, c.areas)}
            onChange={setArea}
            error={errors.area}
          />
          {area === "other" ? (
            <Field
              name="areaOther"
              label={f.areaOther}
              error={errors.areaOther}
              maxLength={60}
            />
          ) : null}
          <Choice
            name="building"
            label={f.building}
            options={options(YES_NO, { yes: c.yes, no: c.no })}
            onChange={setBuilding}
            error={errors.building}
          />
          {building === "yes" ? (
            <div className="flex flex-col gap-6 border-l-2 border-htp-blue pl-5">
              <Field
                textarea
                name="product"
                label={f.product}
                error={errors.product}
                maxLength={1500}
              />
              <Field
                textarea
                name="funding"
                label={f.funding}
                error={errors.funding}
                rows={3}
                maxLength={500}
              />
            </div>
          ) : null}
        </div>

        {last ? <Consent error={errors.consent} /> : null}

        <FormError message={formError} />

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          {step > 0 ? (
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                setErrors({});
                setStep(step - 1);
                window.scrollTo({ top: 0 });
              }}
            >
              {c.prev}
            </button>
          ) : null}
          <button type="submit" disabled={loading} className={primaryButton}>
            {last ? (loading ? c.submitting : c.submit) : c.next}
          </button>
        </div>
      </form>
    </div>
  );
}
