"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import {
  track as capture,
  waitlistFailureReason,
} from "@/lib/analytics/events";
import { useCopy } from "@/lib/i18n/context";
import { ApiError, createTeam } from "@/lib/register/client";
import {
  HONEYPOT_FIELD,
  issuesOf,
  teamSchema,
  type IssueCode,
} from "@/lib/register/schema";

import {
  Consent,
  Field,
  FormError,
  Honeypot,
  focusFirstError,
  primaryButton,
} from "./fields";

/** Step 1: the leader creates the team and lands on their panel, which holds the invite link. */
export function TeamForm() {
  const { locale, t } = useCopy();
  const c = t.apply.team;
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, IssueCode>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      leaderName: data.get("leaderName"),
      leaderEmail: data.get("leaderEmail"),
      consent: data.get("consent") === "on" || undefined,
      locale,
      [HONEYPOT_FIELD]: data.get(HONEYPOT_FIELD),
    };

    const issues = issuesOf(teamSchema, body);
    setErrors(issues ?? {});
    setFormError("");
    if (issues) return focusFirstError(formRef.current, issues);

    setLoading(true);
    try {
      const { code, leaderToken } = await createTeam(teamSchema.parse(body));
      capture("registration_team_created", {});
      router.push(`/register/team/${code}/panel?token=${leaderToken}&new=1`);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined;
      capture("registration_failed", {
        step: "team",
        reason: waitlistFailureReason(status),
      });
      setFormError(t.apply.errors.generic);
      setLoading(false);
    }
  };

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col gap-6"
    >
      <Honeypot name={HONEYPOT_FIELD} />
      <div className="flex flex-col gap-2">
        <h2 className="m-0 text-[clamp(26px,3vw,34px)] font-extrabold tracking-[-0.02em]">
          {c.formTitle}
        </h2>
        <p className="m-0 text-base text-[#aaa]">{c.formBody}</p>
      </div>

      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Field
          name="leaderName"
          label={c.leaderNameLabel}
          error={errors.leaderName}
          autoComplete="name"
          maxLength={120}
        />
        <Field
          name="leaderEmail"
          label={c.leaderEmailLabel}
          error={errors.leaderEmail}
          hint={c.leaderEmailHint}
          type="email"
          autoComplete="email"
          maxLength={254}
        />
      </div>

      <Consent error={errors.consent} />
      <FormError message={formError} />

      <button type="submit" disabled={loading} className={primaryButton}>
        {loading ? c.submitting : c.submit}
      </button>
    </form>
  );
}
