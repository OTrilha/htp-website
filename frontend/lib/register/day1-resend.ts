import { copy } from "@/content/copy";

import type { Logger } from "@/lib/observability/logger";

import { buildDay1ConfirmationEmail, getEmailProvider, type EmailProvider } from "./day1-email";
import { errorClassOf, errorCodeOf } from "./day1-errors";
import { DAY1_RESEND_WINDOW_MS, getDay1Repository, type Day1Repository } from "./day1-repository";
import { withDbRetry } from "./day1-retry";

export const DAY1_RESEND_IP_LIMIT = 20;
const MAX_TRACKED_IPS = 5000;

export function createResendIpLimiter(limit = DAY1_RESEND_IP_LIMIT) {
  const entries = new Map<string, { count: number; startedAt: number }>();

  return {
    allow(ip: string, now = Date.now()): boolean {
      const current = entries.get(ip);
      if (current && now - current.startedAt < DAY1_RESEND_WINDOW_MS) {
        if (current.count >= limit) return false;
        current.count += 1;
        return true;
      }
      entries.delete(ip);
      if (entries.size >= MAX_TRACKED_IPS) {
        for (const [key, value] of entries) {
          if (now - value.startedAt >= DAY1_RESEND_WINDOW_MS) entries.delete(key);
        }
        if (entries.size >= MAX_TRACKED_IPS) {
          const oldest = entries.keys().next().value;
          if (oldest !== undefined) entries.delete(oldest);
        }
      }
      entries.set(ip, { count: 1, startedAt: now });
      return true;
    },
  };
}

// IPs stay only in process memory and expire after one hour (best effort on serverless).
const globalStore = globalThis as typeof globalThis & {
  __htpDay1ResendIpLimiter?: ReturnType<typeof createResendIpLimiter>;
};

export function getResendIpLimiter() {
  globalStore.__htpDay1ResendIpLimiter ??= createResendIpLimiter();
  return globalStore.__htpDay1ResendIpLimiter;
}

export function resendClientIp(headers: Headers): string {
  const vercel = process.env.VERCEL ? headers.get("x-vercel-forwarded-for") : null;
  const value =
    vercel ||
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for") ||
    "unknown";
  return value.split(",")[0].trim().slice(0, 100) || "unknown";
}

export function resendMessage(locale: "pt" | "en") {
  return copy[locale].apply.day1.resend.message;
}

export type Day1ResendOutcome = "sent" | "not_sent" | "skipped" | "email_failed";

export async function resendDay1Confirmation(
  email: string,
  deps: { repository?: Day1Repository; email?: EmailProvider; now?: Date; log?: Logger } = {},
): Promise<Day1ResendOutcome> {
  const repository = deps.repository ?? getDay1Repository();
  const now = deps.now ?? new Date();
  const recipient = await withDbRetry((signal) => repository.claimResend(email, now, { signal }), {
    onRetry: ({ attempt, delayMs }) => deps.log?.warn("resend.db_retry", { attempt, delayMs }),
  });
  if (!recipient) {
    // Unknown email or the per-email limit (3 per hour) was reached. The response stays generic.
    deps.log?.info("resend.not_eligible");
    return "not_sent";
  }

  const provider = deps.email ?? getEmailProvider();
  if (provider.name === "none") {
    deps.log?.warn("resend.email_skipped", { message: "Email provider not configured." });
    return "skipped";
  }

  try {
    await provider.send({
      to: recipient.email,
      ...buildDay1ConfirmationEmail({ name: recipient.name, locale: recipient.locale, now }),
    });
  } catch (error) {
    deps.log?.error("resend.email_failed", { errorClass: errorClassOf(error), errorCode: errorCodeOf(error) });
    return "email_failed";
  }
  deps.log?.info("resend.email_sent");
  try {
    await repository.markConfirmationSent(recipient.email, now);
  } catch (error) {
    deps.log?.warn("resend.email_record_failed", { errorClass: errorClassOf(error), errorCode: errorCodeOf(error) });
  }
  return "sent";
}
