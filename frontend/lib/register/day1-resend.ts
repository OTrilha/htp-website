import { copy } from "@/content/copy";

import { buildDay1ConfirmationEmail, getEmailProvider, type EmailProvider } from "./day1-email";
import { DAY1_RESEND_WINDOW_MS, getDay1Repository, type Day1Repository } from "./day1-repository";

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

export async function resendDay1Confirmation(
  email: string,
  deps: { repository?: Day1Repository; email?: EmailProvider; now?: Date } = {},
): Promise<void> {
  const repository = deps.repository ?? getDay1Repository();
  const now = deps.now ?? new Date();
  const recipient = await repository.claimResend(email, now);
  if (!recipient) return;

  const provider = deps.email ?? getEmailProvider();
  if (provider.name === "none") return;

  await provider.send({
    to: recipient.email,
    ...buildDay1ConfirmationEmail({ name: recipient.name, locale: recipient.locale, now }),
  });
  await repository.markConfirmationSent(recipient.email, now);
}
