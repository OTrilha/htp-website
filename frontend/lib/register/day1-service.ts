import { privacyConfig } from "@/content/privacy";

import { isDay1Closed } from "./day1-closing";
import { buildDay1ConfirmationEmail, getEmailProvider, type EmailProvider } from "./day1-email";
import { getDay1Repository, type Day1Repository } from "./day1-repository";
import { HONEYPOT_FIELD, type Day1Data } from "./day1-schema";

export type Day1RegistrationResult =
  | { ok: true; duplicate: boolean }
  | { ok: false; closed: true };

export function isDay1HoneypotTriggered(data: Pick<Day1Data, typeof HONEYPOT_FIELD>) {
  return Boolean(data[HONEYPOT_FIELD]?.trim());
}

/**
 * Stores a Day 1 registration as pending and sends the confirmation email.
 * A repeated email is not an error: it answers duplicate = true.
 * A failed email never fails the registration.
 */
export async function registerDay1(
  data: Day1Data,
  meta: { userAgent?: string } = {},
  deps: { repository?: Day1Repository; email?: EmailProvider; now?: Date } = {},
): Promise<Day1RegistrationResult> {
  if (isDay1Closed(deps.now ?? new Date())) {
    return { ok: false, closed: true };
  }

  if (isDay1HoneypotTriggered(data)) {
    return { ok: true, duplicate: false };
  }

  const repository = deps.repository ?? getDay1Repository();
  const now = deps.now ?? new Date();

  const { inserted } = await repository.insert({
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
    userAgent: meta.userAgent,
    // Only the approval run creates 'hackathon' rows.
    source: data.source === "hackathon" ? "register" : (data.source ?? "register"),
  });

  if (!inserted) return { ok: true, duplicate: true };

  const provider = deps.email ?? getEmailProvider();
  if (provider.name !== "none") {
    try {
      await provider.send({ to: data.email, ...buildDay1ConfirmationEmail({ name: data.name, locale: data.locale, now }) });
      try {
        await repository.markConfirmationSent?.(data.email, now);
      } catch {
        console.error("[day1] Could not record confirmation email delivery.");
      }
    } catch {
      console.error("[day1] Confirmation email failed.");
    }
  }

  return { ok: true, duplicate: false };
}
