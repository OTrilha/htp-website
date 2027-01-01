import { after } from "next/server";

import { createLogger, getRequestId, type Logger } from "@/lib/observability/logger";
import { emailForLog } from "@/lib/observability/redact";
import { errorClassOf, errorCodeOf } from "@/lib/register/day1-errors";

import {
  getResendIpLimiter,
  resendClientIp,
  resendDay1Confirmation,
  resendMessage,
} from "@/lib/register/day1-resend";
import { day1ResendSchema } from "@/lib/register/day1-resend-schema";
import { HONEYPOT_FIELD } from "@/lib/register/schema";

/**
 * POST /api/register/day1/resend
 * Responds the same way whether or not the email is registered, or a limit was reached.
 * Available after registration closes, so people can still recover their email.
 */
function genericResponse(locale: "pt" | "en", requestId: string) {
  return Response.json(
    { ok: true, message: resendMessage(locale), requestId },
    { status: 200, headers: { "Cache-Control": "no-store", "x-request-id": requestId } },
  );
}

export async function POST(request: Request) {
  const started = Date.now();
  const requestId = getRequestId(request.headers);
  const log = createLogger({ requestId, route: "/api/register/day1/resend" });
  log.info("resend.requested");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    log.warn("resend.invalid_json", { durationMs: Date.now() - started });
    return Response.json({ error: "invalid_request", requestId }, { status: 400, headers: { "x-request-id": requestId } });
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    log.warn("resend.invalid_json", { durationMs: Date.now() - started });
    return Response.json({ error: "invalid_request", requestId }, { status: 400, headers: { "x-request-id": requestId } });
  }

  const data = body as Record<string, unknown>;
  const locale = data.locale === "en" ? "en" : "pt";

  const honeypot = data[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim()) {
    log.info("resend.honeypot", { durationMs: Date.now() - started });
    return genericResponse(locale, requestId);
  }

  const parsed = day1ResendSchema.safeParse(body);
  if (!parsed.success) {
    log.info("resend.validation_failed", { durationMs: Date.now() - started });
    return Response.json(
      { error: "validation", issues: { email: parsed.error.issues[0]?.message ?? "invalid" }, requestId },
      { status: 400, headers: { "x-request-id": requestId } },
    );
  }

  const emailLog = log.child(emailForLog(parsed.data.email));
  if (getResendIpLimiter().allow(resendClientIp(request.headers))) {
    // Sending after the response avoids revealing registered emails through response timing.
    after(() => runResend(parsed.data.email, emailLog));
  } else {
    emailLog.warn("resend.rate_limited", { scope: "ip" });
  }

  emailLog.info("resend.accepted", { durationMs: Date.now() - started });
  return genericResponse(parsed.data.locale, requestId);
}

async function runResend(email: string, log: Logger) {
  try {
    const outcome = await resendDay1Confirmation(email, { log });
    log.info("resend." + outcome);
  } catch (error) {
    // Never log the email, the IP or the error object, which may contain personal data.
    log.error("resend.failed", { errorClass: errorClassOf(error), errorCode: errorCodeOf(error) });
  }
}
