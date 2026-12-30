"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import {
  track as capture,
  waitlistFailureReason,
} from "@/lib/analytics/events";
import { fill } from "@/lib/fill";
import { useCopy } from "@/lib/i18n/context";
import {
  ApiError,
  getTeam,
  submitTeam,
  type TeamSummary,
} from "@/lib/register/client";
import {
  TEAM_MAX,
  TEAM_MIN,
  issuesOf,
  submitTeamSchema,
  type IssueCode,
} from "@/lib/register/schema";

import { Field, FormError, primaryButton, secondaryButton } from "./fields";

function CopyLink({ label, link }: { label: string; link: string }) {
  const { t } = useCopy();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex w-full flex-col gap-2">
      <span className="text-sm font-semibold">{label}</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <code className="block min-w-0 flex-1 break-all rounded-2xl border-[1.5px] border-[#3a3a3a] px-4 py-4 text-[15px]">
          {link}
        </code>
        <button
          type="button"
          className={secondaryButton}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? t.apply.panel.copied : t.apply.panel.copy}
        </button>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? t.apply.panel.copied : ""}
      </p>
    </div>
  );
}

/** The leader's page: invite link, who has applied, and the team submission with the video. */
export function LeaderPanel({ code }: { code: string }) {
  const { t } = useCopy();
  const c = t.apply.panel;
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const isNew = params.get("new") === "1";
  const [team, setTeam] = useState<TeamSummary | "missing" | null>(null);
  const [errors, setErrors] = useState<Record<string, IssueCode>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    () => getTeam(code).then(setTeam, () => setTeam("missing")),
    [code],
  );
  useEffect(() => {
    load();
  }, [load]);

  if (team === null) return <p className="m-0 text-[#aaa]">{c.loading}</p>;
  if (team === "missing" || !token) {
    return (
      <div className="flex flex-col items-start gap-4">
        <h1 className="m-0 text-[clamp(32px,4vw,44px)] font-extrabold tracking-[-0.02em]">
          {c.notFoundTitle}
        </h1>
        <p className="m-0 text-lg text-[#aaa]">{c.notFoundBody}</p>
      </div>
    );
  }

  const origin = window.location.origin;
  const inviteLink = `${origin}/register/team/${code}`;
  const panelLink = `${origin}/register/team/${code}/panel?token=${token}`;
  const count = team.members.length;
  const ready = count >= TEAM_MIN && count <= TEAM_MAX;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = { video: new FormData(event.currentTarget).get("video") };
    const issues = issuesOf(submitTeamSchema, body);
    setErrors(issues ?? {});
    setFormError("");
    if (issues) return;

    setLoading(true);
    try {
      await submitTeam(code, token, submitTeamSchema.parse(body).video!);
      capture("registration_team_submitted", { size: count });
      await load();
      window.scrollTo({ top: 0 });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined;
      capture("registration_failed", {
        step: "submit",
        reason: waitlistFailureReason(status),
      });
      setFormError(
        status === 403 ? t.apply.errors.forbidden : t.apply.errors.generic,
      );
      if (status === 422) load();
    } finally {
      setLoading(false);
    }
  };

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

      {team.submitted ? (
        <div
          role="status"
          className="flex flex-col items-start gap-4 rounded-[28px] border-[1.5px] border-htp-blue p-8 sm:p-10"
        >
          <p className="m-0 text-[clamp(32px,4vw,44px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
            {c.submittedTitle}
          </p>
          <p className="m-0 text-lg leading-relaxed text-[#aaa]">
            {c.submittedBody}
          </p>
        </div>
      ) : (
        <>
          {isNew ? (
            <section className="flex flex-col gap-4 rounded-[24px] border-[1.5px] border-htp-blue p-6">
              <h2 className="m-0 text-xl font-extrabold">{c.saveTitle}</h2>
              <p className="m-0 text-[15px] leading-relaxed text-[#ccc]">
                {c.saveBody}
              </p>
              <CopyLink label={c.panelLinkLabel} link={panelLink} />
            </section>
          ) : null}

          <section className="flex flex-col gap-4">
            <h2 className="m-0 text-xl font-extrabold">{c.inviteTitle}</h2>
            <p className="m-0 text-[15px] leading-relaxed text-[#aaa]">
              {c.inviteBody}
            </p>
            <CopyLink label={c.inviteLinkLabel} link={inviteLink} />
            <Link href={`/register/team/${code}`} className={primaryButton}>
              {c.applyMyself}
            </Link>
          </section>
        </>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="m-0 text-xl font-extrabold">
            {fill(c.membersTitle, { n: count, max: TEAM_MAX })}
          </h2>
          {!team.submitted ? (
            <button
              type="button"
              onClick={load}
              className="text-sm font-semibold text-[#8a8a8a] underline-offset-4 hover:text-white hover:underline"
            >
              {c.refresh}
            </button>
          ) : null}
        </div>
        {count ? (
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {team.members.map((name, i) => (
              <li
                key={`${name}-${i}`}
                className="flex items-center gap-3 rounded-[16px] border-[1.5px] border-[#2a2a2a] px-5 py-3"
              >
                <span className="text-[13px] font-bold text-htp-blue">
                  0{i + 1}
                </span>
                <span className="font-semibold">{name}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="m-0 text-[15px] text-[#8a8a8a]">{c.membersEmpty}</p>
        )}
        {!team.submitted ? (
          <p className="m-0 border-l-2 border-htp-blue pl-4 text-[15px] leading-relaxed text-[#ccc]">
            {count < TEAM_MIN
              ? fill(c.needMore, {
                  n: TEAM_MIN - count,
                  min: TEAM_MIN,
                  max: TEAM_MAX,
                })
              : count >= TEAM_MAX
                ? c.full
                : fill(c.ready, { max: TEAM_MAX })}
          </p>
        ) : null}
      </section>

      {!team.submitted ? (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-6"
        >
          <div className="flex flex-col gap-3 rounded-[20px] border-[1.5px] border-[#2a2a2a] p-6">
            <h2 className="m-0 text-xl font-extrabold">{c.videoTitle}</h2>
            <p className="m-0 text-[15px] leading-relaxed text-[#ccc]">{c.videoBody}</p>
          </div>
          <Field
            name="video"
            label={c.videoLabel}
            error={errors.video}
            hint={c.videoHint}
            type="url"
            placeholder="https://youtu.be/"
            maxLength={300}
          />
          <FormError message={formError} />
          <div className="flex flex-col gap-2">
            <button
              type="submit"
              disabled={!ready || loading}
              className={primaryButton}
            >
              {loading ? c.submitting : c.submit}
            </button>
            <p className="m-0 text-sm text-[#8a8a8a]">{c.submitNote}</p>
          </div>
        </form>
      ) : null}
    </div>
  );
}
