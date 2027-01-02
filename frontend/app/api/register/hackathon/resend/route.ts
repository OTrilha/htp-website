import { after } from "next/server";

import { createLogger, getRequestId } from "@/lib/observability/logger";
import { emailForLog } from "@/lib/observability/redact";
import { errorClassOf, errorCodeOf } from "@/lib/register/day1-errors";
import { day1ResendSchema } from "@/lib/register/day1-resend-schema";
import { HONEYPOT_FIELD } from "@/lib/register/day1-schema";
import {
  allowHackathonResendIp,
  hackathonResendMessage,
  resendHackathonConfirmation,
} from "@/lib/register/hackathon-resend";

const ROUTE = "/api/register/hackathon/resend";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function genericResponse(locale: "pt" | "en", requestId: string) {
  return Response.json(
    { ok: true, message: hackathonResendMessage(locale), requestId },
    { status: 200, headers: { "x-request-id": requestId, "Cache-Control": "no-store" } },
  );
}

/**
 * POST /api/register/hackathon/resend — resends the hackathon confirmation email.
 * Always answers with the same generic message to avoid email enumeration.
 */
export async function POST(request: Request) {
  const started = Date.now();
  const requestId = getRequestId(request.headers);
  const log = createLogger({ requestId, route: ROUTE });
  log.info("hackathon.resend_requested");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    log.warn("hackathon.resend_invalid_json", { durationMs: Date.now() - started });
    return Response.json({ error: "invalid_request", requestId }, { status: 400, headers: { "x-request-id": requestId } });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    log.warn("hackathon.resend_invalid_json", { durationMs: Date.now() - started });
    return Response.json({ error: "invalid_request", requestId }, { status: 400, headers: { "x-request-id": requestId } });
  }

  const raw = body as Record<string, unknown>;
  const locale = raw.locale === "en" ? "en" : "pt";

  const honeypot = raw[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim()) {
    log.info("hackathon.resend_honeypot", { durationMs: Date.now() - started });
    return genericResponse(locale, requestId);
  }

  const parsed = day1ResendSchema.safeParse(body);
  if (!parsed.success) {
    log.info("hackathon.resend_validation_failed", { durationMs: Date.now() - started });
    return Response.json(
      { error: "validation", issues: { email: "invalid_email" }, requestId },
      { status: 400, headers: { "x-request-id": requestId } },
    );
  }

  const now = new Date();
  const emailLog = log.child(emailForLog(parsed.data.email));
  const allowed = allowHackathonResendIp(clientIp(request), now);
  if (allowed) {
    const task = () => runResend(parsed.data.email, now, emailLog);
    try {
      after(task);
    } catch {
      await task();
    }
  } else {
    emailLog.warn("hackathon.resend_rate_limited", { scope: "ip" });
  }

  emailLog.info("hackathon.resend_accepted", { durationMs: Date.now() - started });
  return genericResponse(parsed.data.locale, requestId);
}

async function runResend(email: string, now: Date, log: ReturnType<typeof createLogger>) {
  try {
    const outcome = await resendHackathonConfirmation(email, { now, log });
    log.info("hackathon.resend_" + outcome);
  } catch (error) {
    log.error("hackathon.resend_failed", { errorClass: errorClassOf(error), errorCode: errorCodeOf(error) });
  }
}
