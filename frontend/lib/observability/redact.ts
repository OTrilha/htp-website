import { createHmac } from "node:crypto";

/**
 * Helpers that keep personal data out of logs.
 * Emails are masked (a***@dominio.com) and, when DAY1_LOG_SALT is set, also
 * hashed so support can match logs for the same person without seeing the email.
 */

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
// CPF with or without punctuation, and phone-like runs of 10 to 13 digits.
const CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;
const PHONE = /\+?\d[\d\s().-]{8,}\d/g;

export function maskEmail(email: string): string {
  const value = email.trim().toLowerCase();
  const at = value.lastIndexOf("@");
  if (at <= 0) return "***";
  return value[0] + "***@" + value.slice(at + 1);
}

export function hashEmail(email: string, salt = process.env.DAY1_LOG_SALT): string | undefined {
  if (!salt) return undefined;
  return createHmac("sha256", salt).update(email.trim().toLowerCase()).digest("hex").slice(0, 16);
}

/** Email fields safe to log: masked, plus a salted hash when configured. */
export function emailForLog(email: string | undefined | null): { emailMasked?: string; emailHash?: string } {
  if (!email) return {};
  const hash = hashEmail(email);
  return { emailMasked: maskEmail(email), ...(hash ? { emailHash: hash } : {}) };
}

/** Removes emails, CPFs and phone numbers from free text such as error messages. */
export function redactText(text: string): string {
  return text
    .replace(EMAIL, (match) => maskEmail(match))
    .replace(CPF, "[cpf]")
    .replace(PHONE, (match) => (match.replace(/\D/g, "").length >= 10 ? "[telefone]" : match));
}

/** Identifiers that must stay readable so support can find a request. */
const SAFE_KEYS = /^(requestId|submissionId|route|event|level|time|errorCode|errorClass|digest)$/;

const SENSITIVE_KEYS = /^(cpf|phone|telefone|email|e-mail|name|nome|linkedin|github|website|user_?agent|ip)$/i;

/** Deep-copies a value, dropping sensitive keys and redacting strings. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[...]";
  if (typeof value === "string") return redactText(value);
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.test(key)) continue;
      out[key] = SAFE_KEYS.test(key) ? item : redact(item, depth + 1);
    }
    return out;
  }
  return value;
}
