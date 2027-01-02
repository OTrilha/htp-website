import { HACKATHON_CONSENT_VERSION } from "@/content/hackathon";
import { logger, type Logger } from "@/lib/observability/logger";
import { emailForLog } from "@/lib/observability/redact";

import { getEmailProvider, type EmailProvider } from "./day1-email";
import { errorClassOf, errorCodeOf, errorMessageOf, isTransientDbError } from "./day1-errors";
import type { FallbackResult } from "./day1-fallback";
import type { Day1DbOptions } from "./day1-repository";
import { withDbRetry, type RetryOptions } from "./day1-retry";
import { isHackathonClosed } from "./hackathon-closing";
import { generateTeamCode, isValidTeamCode, normalizeTeamCode } from "./hackathon-code";
import { buildHackathonConfirmationEmail } from "./hackathon-email";
import { saveHackathonFallback, type HackathonFallbackRecord } from "./hackathon-fallback";
import {
  getHackathonRepository,
  type HackathonInsertInput,
  type HackathonInsertOutcome,
  type HackathonRepository,
  type HackathonTeamSummary,
} from "./hackathon-repository";
import { HONEYPOT_FIELD, type HackathonData, type HackathonRole } from "./hackathon-schema";

export type HackathonRegistrationResult =
  | { ok: true; role: HackathonRole; duplicate: boolean; replayed?: boolean; teamCode?: string; leaderFirstName?: string }
  | { ok: true; role: HackathonRole; duplicate: false; fallback: true }
  | { ok: false; reason: "closed" | "team_not_found" | "team_full"; leaderFirstName?: string };

export type HackathonServiceDeps = {
  repository?: HackathonRepository;
  email?: EmailProvider;
  fallbackEmail?: EmailProvider;
  now?: Date;
  requestId?: string;
  log?: Logger;
  retry?: RetryOptions;
  codeGenerator?: () => string;
  saveFallback?: (record: HackathonFallbackRecord) => Promise<FallbackResult>;
};

export function isHackathonHoneypotTriggered(data: Pick<HackathonData, typeof HONEYPOT_FIELD>) {
  return Boolean(data[HONEYPOT_FIELD]?.trim());
}

export async function lookupHackathonTeam(
  rawCode: string,
  deps: Pick<HackathonServiceDeps, "repository" | "log" | "retry" | "now"> = {},
): Promise<
  | { ok: true; team: HackathonTeamSummary }
  | { ok: false; reason: "closed" | "invalid_code" | "team_not_found" | "team_full"; team?: HackathonTeamSummary }
> {
  const log = deps.log ?? logger;
  if (isHackathonClosed(deps.now ?? new Date())) {
    log.info("hackathon.closed");
    return { ok: false, reason: "closed" };
  }
  const code = normalizeTeamCode(rawCode);
  if (!isValidTeamCode(code)) {
    log.info("hackathon.team_lookup_invalid");
    return { ok: false, reason: "invalid_code" };
  }
  const repository = deps.repository ?? getHackathonRepository();
  const team = await withDbRetry(
    (signal: AbortSignal) => repository.findTeamByCode(code, { signal } satisfies Day1DbOptions),
    {
      ...deps.retry,
      onRetry: ({ attempt, error, delayMs }) =>
        log.warn("hackathon.db_retry", {
          attempt,
          delayMs,
          errorClass: errorClassOf(error),
          errorCode: errorCodeOf(error),
        }),
    },
  );
  if (!team) {
    log.info("hackathon.team_not_found");
    return { ok: false, reason: "team_not_found" };
  }
  if (team.isFull) {
    log.info("hackathon.team_full", { memberCount: team.memberCount });
    return { ok: false, reason: "team_full", team };
  }
  log.info("hackathon.team_lookup_ok", { memberCount: team.memberCount });
  return { ok: true, team };
}

function toInsertInput(data: HackathonData, now: Date, userAgent?: string): HackathonInsertInput {
  return {
    role: data.role,
    videoUrl: data.videoUrl,
    teamCode: data.teamCode,
    email: data.email,
    name: data.name,
    birthDate: data.birthDate,
    phone: data.phone,
    city: data.city,
    state: data.state,
    cpf: data.cpf,
    birthState: data.birthState,
    educationLevel: data.level,
    institution: data.institution,
    course: data.course,
    currentPeriod: data.currentPeriod,
    expectedGraduation: data.expectedGraduation,
    shirt: data.shirt,
    github: data.github,
    linkedin: data.linkedin,
    website: data.website,
    pitch: data.pitch,
    achievement1: data.achievement1,
    achievement2: data.achievement2,
    topProject: data.topProject,
    topProjectRole: data.topProjectRole,
    topProjectLink: data.topProjectLink,
    extraAnswer: data.extraAnswer,
    locale: data.locale,
    consentPrivacyVersion: HACKATHON_CONSENT_VERSION,
    consentPrivacyAt: now,
    consentSponsors: data.consentSponsors,
    consentSponsorsAt: data.consentSponsors ? now : null,
    consentEstudar: data.consentEstudar,
    consentEstudarAt: data.consentEstudar ? now : null,
    userAgent,
    submissionId: data.submissionId,
  };
}

/** Sends the hackathon confirmation email. Never throws: the DB is the source of truth. */
export async function sendHackathonConfirmation(
  data: { email: string; name: string; role: HackathonRole; leaderFirstName?: string; teamCode?: string; locale: "pt" | "en" },
  deps: { repository?: HackathonRepository; email?: EmailProvider; now?: Date; log?: Logger } = {},
): Promise<boolean> {
  const log = deps.log ?? logger;
  const now = deps.now ?? new Date();
  let provider: EmailProvider;
  try {
    provider = deps.email ?? getEmailProvider();
  } catch (error) {
    log.error("hackathon.email_failed", {
      ...emailForLog(data.email),
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: "Email provider configuration failed.",
    });
    return false;
  }
  if (provider.name === "none") {
    log.warn("hackathon.email_skipped", { ...emailForLog(data.email), message: "Email provider not configured." });
    return false;
  }

  let message;
  try {
    message = buildHackathonConfirmationEmail({
      name: data.name,
      role: data.role,
      leaderFirstName: data.leaderFirstName,
      teamCode: data.teamCode,
      locale: data.locale,
    });
  } catch (error) {
    log.error("hackathon.email_failed", {
      ...emailForLog(data.email),
      errorClass: errorClassOf(error),
      message: "Could not build confirmation email.",
    });
    return false;
  }

  try {
    await provider.send({ to: data.email, ...message });
  } catch (error) {
    log.error("hackathon.email_failed", {
      ...emailForLog(data.email),
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: "Confirmation email failed.",
    });
    return false;
  }

  log.info("hackathon.email_sent", emailForLog(data.email));
  try {
    await deps.repository?.markConfirmationSent(data.email, now);
  } catch (error) {
    log.warn("hackathon.email_record_failed", {
      ...emailForLog(data.email),
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
    });
  }
  return true;
}

export async function registerHackathon(
  data: HackathonData,
  meta: { userAgent?: string } = {},
  deps: HackathonServiceDeps = {},
): Promise<HackathonRegistrationResult> {
  const log = (deps.log ?? logger).child({ ...emailForLog(data.email), role: data.role });

  if (isHackathonClosed(deps.now ?? new Date())) {
    log.info("hackathon.closed");
    return { ok: false, reason: "closed" };
  }

  if (isHackathonHoneypotTriggered(data)) {
    log.info("hackathon.honeypot");
    return { ok: true, role: data.role, duplicate: false };
  }

  log.info("hackathon.validated", { submissionId: data.submissionId });

  const repository = deps.repository ?? getHackathonRepository();
  const now = deps.now ?? new Date();
  const input = toInsertInput(data, now, meta.userAgent);

  let outcome: HackathonInsertOutcome;
  try {
    outcome = await withDbRetry(
      (signal: AbortSignal) => {
        const options: Day1DbOptions = { signal };
        if (input.role === "leader") {
          return repository.insertLeader(input, deps.codeGenerator ?? generateTeamCode, options);
        }
        if (input.role === "member") {
          return repository.insertMember(input, options);
        }
        return repository.insertSolo(input, options);
      },
      {
        ...deps.retry,
        onRetry: ({ attempt, error, delayMs }) =>
          log.warn("hackathon.db_retry", {
            attempt,
            delayMs,
            errorClass: errorClassOf(error),
            errorCode: errorCodeOf(error),
            message: errorMessageOf(error),
          }),
      },
    );
  } catch (error) {
    log.error("hackathon.db_error", {
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: errorMessageOf(error),
      submissionId: data.submissionId,
    });
    if (!isTransientDbError(error)) throw error;
    return saveToFallback(input, data, now, deps, log, error);
  }

  if (outcome.kind === "team_not_found") {
    log.info("hackathon.team_not_found");
    return { ok: false, reason: "team_not_found" };
  }
  if (outcome.kind === "team_full") {
    log.info("hackathon.team_full");
    return { ok: false, reason: "team_full", leaderFirstName: outcome.leaderFirstName };
  }
  if (outcome.kind === "duplicate") {
    log.info("hackathon.duplicate");
    return { ok: true, role: data.role, duplicate: true };
  }
  if (outcome.kind === "replayed") {
    log.info("hackathon.idempotent_replay", { submissionId: data.submissionId });
    return {
      ok: true,
      role: data.role,
      duplicate: false,
      replayed: true,
      teamCode: outcome.teamCode,
      leaderFirstName: outcome.leaderFirstName,
    };
  }

  log.info("hackathon.db_insert_ok", { submissionId: data.submissionId });
  await sendHackathonConfirmation(
    {
      email: data.email,
      name: data.name,
      role: data.role,
      leaderFirstName: outcome.leaderFirstName,
      teamCode: outcome.teamCode,
      locale: data.locale,
    },
    { repository, email: deps.email, now, log },
  );

  return {
    ok: true,
    role: data.role,
    duplicate: false,
    teamCode: outcome.teamCode,
    leaderFirstName: outcome.leaderFirstName,
  };
}

async function saveToFallback(
  input: HackathonInsertInput,
  data: HackathonData,
  now: Date,
  deps: HackathonServiceDeps,
  log: Logger,
  dbError: unknown,
): Promise<HackathonRegistrationResult> {
  const record: HackathonFallbackRecord = {
    version: 1,
    kind: "hackathon",
    submissionId: data.submissionId ?? crypto.randomUUID(),
    requestId: deps.requestId ?? "unknown",
    receivedAt: now.toISOString(),
    data: input,
  };
  try {
    const save =
      deps.saveFallback ??
      ((item: HackathonFallbackRecord) => saveHackathonFallback(item, { email: deps.fallbackEmail }));
    const saved = await save(record);
    if (saved.saved) {
      log.warn("hackathon.fallback_saved", { via: saved.via, submissionId: record.submissionId });
      return { ok: true, role: data.role, duplicate: false, fallback: true };
    }
    log.error("hackathon.fallback_failed", { via: saved.via, message: "No fallback destination configured." });
  } catch (error) {
    log.error("hackathon.fallback_failed", {
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: "Fallback could not store the submission.",
    });
  }
  throw dbError;
}
