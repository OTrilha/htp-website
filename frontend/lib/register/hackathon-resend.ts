import { copy } from "@/content/copy";
import type { Logger } from "@/lib/observability/logger";

import { getEmailProvider, type EmailProvider } from "./day1-email";
import { errorClassOf, errorCodeOf } from "./day1-errors";
import type { Day1DbOptions } from "./day1-repository";
import { withDbRetry } from "./day1-retry";
import { buildHackathonConfirmationEmail } from "./hackathon-email";
import { getHackathonRepository, type HackathonRepository } from "./hackathon-repository";

export const HACKATHON_RESEND_IP_LIMIT = 20;
export const HACKATHON_RESEND_IP_WINDOW_MS = 60 * 60 * 1000;

type Bucket = { count: number; startedAt: number };

const globalIpStore = globalThis as typeof globalThis & { __htpHackathonResendIps?: Map<string, Bucket> };

function ipBuckets() {
  globalIpStore.__htpHackathonResendIps ??= new Map();
  return globalIpStore.__htpHackathonResendIps;
}

export function clearHackathonResendIpBuckets() {
  ipBuckets().clear();
}

export function allowHackathonResendIp(ip: string, now: Date): boolean {
  const store = ipBuckets();
  if (store.size > 5000) {
    const cutoff = now.getTime() - HACKATHON_RESEND_IP_WINDOW_MS;
    for (const [key, value] of store) {
      if (value.startedAt <= cutoff) store.delete(key);
    }
  }
  const existing = store.get(ip);
  if (!existing || now.getTime() - existing.startedAt >= HACKATHON_RESEND_IP_WINDOW_MS) {
    store.set(ip, { count: 1, startedAt: now.getTime() });
    return true;
  }
  if (existing.count >= HACKATHON_RESEND_IP_LIMIT) return false;
  existing.count += 1;
  return true;
}

export function hackathonResendMessage(locale: "pt" | "en") {
  return copy[locale].apply.day1.resend.message;
}

export async function resendHackathonConfirmation(
  email: string,
  deps: { repository?: HackathonRepository; email?: EmailProvider; now?: Date; log?: Logger } = {},
): Promise<"sent" | "not_sent" | "skipped"> {
  const repository = deps.repository ?? getHackathonRepository();
  const now = deps.now ?? new Date();
  const recipient = await withDbRetry(
    (signal: AbortSignal) => repository.claimResend(email, now, { signal } satisfies Day1DbOptions),
    {
      onRetry: ({ attempt, delayMs }) => deps.log?.warn("hackathon.resend_db_retry", { attempt, delayMs }),
    },
  );
  if (!recipient) {
    deps.log?.info("hackathon.resend_not_eligible");
    return "not_sent";
  }

  const provider = deps.email ?? getEmailProvider();
  if (provider.name === "none") {
    deps.log?.warn("hackathon.resend_email_skipped", { message: "Email provider not configured." });
    return "skipped";
  }

  try {
    await provider.send({
      to: recipient.email,
      ...buildHackathonConfirmationEmail({
        name: recipient.name,
        role: recipient.role,
        leaderFirstName: recipient.leaderFirstName,
        teamCode: recipient.teamCode,
        locale: recipient.locale,
      }),
    });
  } catch (error) {
    deps.log?.error("hackathon.resend_email_failed", {
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
    });
    return "not_sent";
  }

  deps.log?.info("hackathon.resend_email_sent");
  try {
    await repository.markConfirmationSent(recipient.email, now);
  } catch (error) {
    deps.log?.warn("hackathon.resend_email_record_failed", {
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
    });
  }
  return "sent";
}
