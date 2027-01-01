import { privacyConfig } from "@/content/privacy";

import { logger, type Logger } from "@/lib/observability/logger";
import { emailForLog } from "@/lib/observability/redact";

import { isDay1Closed } from "./day1-closing";
import { buildDay1ConfirmationEmail, getEmailProvider, type EmailProvider } from "./day1-email";
import { errorClassOf, errorCodeOf, errorMessageOf, isTransientDbError } from "./day1-errors";
import { saveDay1Fallback, type Day1FallbackRecord, type FallbackResult } from "./day1-fallback";
import {
  getDay1Repository,
  type Day1DbOptions,
  type Day1InsertInput,
  type Day1Repository,
} from "./day1-repository";
import { withDbRetry, type RetryOptions } from "./day1-retry";
import { HONEYPOT_FIELD, type Day1Data } from "./day1-schema";

export type Day1RegistrationResult =
  | { ok: true; duplicate: boolean; replayed?: boolean }
  | { ok: true; duplicate: false; fallback: true }
  | { ok: false; closed: true };

export function isDay1HoneypotTriggered(data: Pick<Day1Data, typeof HONEYPOT_FIELD>) {
  return Boolean(data[HONEYPOT_FIELD]?.trim());
}

export type Day1ServiceDeps = {
  repository?: Day1Repository;
  email?: EmailProvider;
  fallbackEmail?: EmailProvider;
  now?: Date;
  requestId?: string;
  log?: Logger;
  retry?: RetryOptions;
  saveFallback?: (record: Day1FallbackRecord) => Promise<FallbackResult>;
};

function toInsertInput(data: Day1Data, now: Date, userAgent?: string): Day1InsertInput {
  return {
    email: data.email,
    name: data.name,
    phone: data.phone,
    city: data.city,
    state: data.state,
    educationLevel: data.level,
    institution: data.institution,
    course: data.course,
    linkedin: data.linkedin,
    cpf: data.cpf,
    birthState: data.birthState,
    currentPeriod: data.currentPeriod,
    expectedGraduation: data.expectedGraduation,
    github: data.github,
    website: data.website,
    locale: data.locale,
    consentPrivacyVersion: privacyConfig.day1ConsentVersion,
    consentPrivacyAt: now,
    consentSponsors: data.consentSponsors,
    consentSponsorsAt: data.consentSponsors ? now : null,
    consentEstudar: data.consentEstudar,
    consentEstudarAt: data.consentEstudar ? now : null,
    userAgent,
    submissionId: data.submissionId,
    // Only the approval run creates 'hackathon' rows.
    source: data.source === "hackathon" ? "register" : (data.source ?? "register"),
  };
}

/** Sends the confirmation email. Never throws: the stored registration is the source of truth. */
export async function sendDay1Confirmation(
  data: { email: string; name: string; locale: "pt" | "en" },
  deps: { repository?: Day1Repository; email?: EmailProvider; now?: Date; log?: Logger } = {},
): Promise<boolean> {
  const log = deps.log ?? logger;
  const now = deps.now ?? new Date();
  let provider: EmailProvider;
  try {
    provider = deps.email ?? getEmailProvider();
  } catch (error) {
    log.error("registration.email_failed", {
      ...emailForLog(data.email),
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: "Email provider configuration failed.",
    });
    return false;
  }
  if (provider.name === "none") {
    log.warn("registration.email_skipped", { ...emailForLog(data.email), message: "Email provider not configured." });
    return false;
  }

  let message;
  try {
    message = buildDay1ConfirmationEmail({ name: data.name, locale: data.locale, now });
  } catch (error) {
    log.error("registration.email_failed", {
      ...emailForLog(data.email),
      errorClass: errorClassOf(error),
      message: "Could not build the confirmation email or calendar invite.",
    });
    return false;
  }

  try {
    await provider.send({ to: data.email, ...message });
  } catch (error) {
    log.error("registration.email_failed", {
      ...emailForLog(data.email),
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: "Confirmation email failed.",
    });
    return false;
  }

  log.info("registration.email_sent", emailForLog(data.email));
  try {
    await deps.repository?.markConfirmationSent(data.email, now);
  } catch (error) {
    log.warn("registration.email_record_failed", {
      ...emailForLog(data.email),
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
    });
  }
  return true;
}

/**
 * Stores a Day 1 registration as pending and sends the confirmation email.
 * A repeated email is not an error: it answers duplicate = true.
 * A retry with the same submissionId answers replayed = true.
 * If the database stays unavailable, the submission goes to the fallback.
 * A failed email never fails the registration.
 */
export async function registerDay1(
  data: Day1Data,
  meta: { userAgent?: string } = {},
  deps: Day1ServiceDeps = {},
): Promise<Day1RegistrationResult> {
  const log = (deps.log ?? logger).child(emailForLog(data.email));

  if (isDay1Closed(deps.now ?? new Date())) {
    log.info("registration.closed");
    return { ok: false, closed: true };
  }

  if (isDay1HoneypotTriggered(data)) {
    log.info("registration.honeypot");
    return { ok: true, duplicate: false };
  }

  log.info("registration.validated", { submissionId: data.submissionId });

  const repository = deps.repository ?? getDay1Repository();
  const now = deps.now ?? new Date();
  const input = toInsertInput(data, now, meta.userAgent);

  let result;
  try {
    result = await withDbRetry(
      (signal: AbortSignal) => repository.insert(input, { signal } satisfies Day1DbOptions),
      {
        ...deps.retry,
        onRetry: ({ attempt, error, delayMs }) =>
          log.warn("registration.db_retry", {
            attempt,
            delayMs,
            errorClass: errorClassOf(error),
            errorCode: errorCodeOf(error),
            message: errorMessageOf(error),
          }),
      },
    );
  } catch (error) {
    log.error("registration.db_error", {
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: errorMessageOf(error),
      submissionId: data.submissionId,
    });
    // Only an unavailable database goes to the fallback. A constraint or schema
    // error would fail again on re-import, so it is reported as a failure.
    if (!isTransientDbError(error)) throw error;
    return saveToFallback(input, data, now, deps, log, error);
  }

  if (result.replayed) {
    log.info("registration.idempotent_replay", { submissionId: data.submissionId });
    return { ok: true, duplicate: false, replayed: true };
  }

  if (!result.inserted) {
    log.info("registration.duplicate");
    return { ok: true, duplicate: true };
  }

  log.info("registration.db_insert_ok", { submissionId: data.submissionId });
  await sendDay1Confirmation(
    { email: data.email, name: data.name, locale: data.locale },
    { repository, email: deps.email, now, log },
  );

  return { ok: true, duplicate: false };
}

async function saveToFallback(
  input: Day1InsertInput,
  data: Day1Data,
  now: Date,
  deps: Day1ServiceDeps,
  log: Logger,
  dbError: unknown,
): Promise<Day1RegistrationResult> {
  const record: Day1FallbackRecord = {
    version: 1,
    submissionId: data.submissionId ?? crypto.randomUUID(),
    requestId: deps.requestId ?? "unknown",
    receivedAt: now.toISOString(),
    data: input,
  };
  try {
    const save = deps.saveFallback ?? ((item: Day1FallbackRecord) => saveDay1Fallback(item, { email: deps.fallbackEmail }));
    const saved = await save(record);
    if (saved.saved) {
      log.warn("registration.fallback_saved", { via: saved.via, submissionId: record.submissionId });
      return { ok: true, duplicate: false, fallback: true };
    }
    log.error("registration.fallback_failed", { via: saved.via, message: "No fallback destination configured." });
  } catch (error) {
    log.error("registration.fallback_failed", {
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: "Fallback could not store the submission.",
    });
  }
  throw dbError;
}
