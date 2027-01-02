import { createLogger, getRequestId } from "@/lib/observability/logger";
import { isDay1Closed } from "@/lib/register/day1-closing";
import {
  Day1Error,
  day1ErrorMessage,
  day1ErrorStatus,
  errorClassOf,
  errorCodeOf,
  errorMessageOf,
} from "@/lib/register/day1-errors";
import { day1Schema, HONEYPOT_FIELD } from "@/lib/register/day1-schema";
import { registerDay1 } from "@/lib/register/day1-service";

/**
 * POST /api/register/day1 — open day registration (replaces Luma).
 * Every response carries the request id in the x-request-id header.
 * 201 { ok: true }                  registered, status pending
 * 200 { ok: true, duplicate }       email already registered ("já recebemos sua inscrição")
 * 200 { ok: true, replayed }        same submission id sent again (retry or double click)
 * 202 { ok: true, fallback }        database unavailable; submission kept in the fallback
 * 400 { error, issues?, requestId } invalid JSON or validation failed
 * 410 { error: "closed", message }  registration closed
 * 5xx { error, message, requestId } nothing could store the submission
 */
const ROUTE = "/api/register/day1";

function json(body: unknown, status: number, requestId: string) {
  return Response.json(body, {
    status,
    headers: { "x-request-id": requestId, "Cache-Control": "no-store" },
  });
}

function closedResponse(locale: unknown, requestId: string) {
  const en = locale === "en";
  return json(
    {
      error: "closed",
      requestId,
      message: en
        ? "Registration for Day 1 is closed. If you submitted a registration, check your email for confirmation of your participation in Day 1."
        : "As inscrições para o Dia 1 estão encerradas. Se você enviou uma inscrição, acompanhe seu e-mail para receber a confirmação da participação no Dia 1.",
    },
    410,
    requestId,
  );
}

export async function POST(request: Request) {
  const started = Date.now();
  const requestId = getRequestId(request.headers);
  const log = createLogger({ requestId, route: ROUTE });
  const done = () => Date.now() - started;

  log.info("registration.attempt");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    log.warn("registration.invalid_json", { durationMs: done() });
    return json(
      { error: "invalid_request", requestId, message: day1ErrorMessage("invalid_request", "pt") },
      400,
      requestId,
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    log.warn("registration.invalid_json", { durationMs: done() });
    return json(
      { error: "invalid_request", requestId, message: day1ErrorMessage("invalid_request", "pt") },
      400,
      requestId,
    );
  }

  const raw = body as Record<string, unknown>;
  const locale = raw.locale === "en" ? "en" : "pt";

  try {
    if (isDay1Closed()) {
      log.info("registration.closed", { durationMs: done() });
      return closedResponse(locale, requestId);
    }
  } catch (error) {
    log.error("registration.config_error", {
      durationMs: done(),
      errorClass: errorClassOf(error),
      message: errorMessageOf(error),
    });
    return json(
      { error: "server", requestId, message: day1ErrorMessage("config", locale) },
      day1ErrorStatus("config"),
      requestId,
    );
  }

  // Bots fill the honeypot; answer as if it worked and store nothing.
  const honeypot = raw[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim()) {
    log.info("registration.honeypot", { durationMs: done() });
    return json({ ok: true, duplicate: false, requestId }, 201, requestId);
  }

  const parsed = day1Schema.safeParse(body);
  if (!parsed.success) {
    const issues: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      issues[key] ??= issue.message;
    }
    // Field names and codes only; never the submitted values.
    log.info("registration.validation_failed", { durationMs: done(), fields: Object.keys(issues) });
    return json({ error: "validation", issues, requestId }, 400, requestId);
  }

  try {
    const result = await registerDay1(
      parsed.data,
      { userAgent: request.headers.get("user-agent") ?? undefined },
      { requestId, log },
    );
    if (!result.ok) return closedResponse(parsed.data.locale, requestId);
    if ("fallback" in result && result.fallback) {
      log.warn("registration.fallback_response", { durationMs: done() });
      return json({ ...result, requestId }, 202, requestId);
    }
    log.info("registration.completed", {
      durationMs: done(),
      duplicate: result.duplicate,
      replayed: "replayed" in result ? Boolean(result.replayed) : false,
    });
    return json({ ...result, requestId }, result.duplicate ? 200 : 201, requestId);
  } catch (error) {
    const code = error instanceof Day1Error ? error.code : "server";
    // Database errors can include the submitted row (including CPF); log only class and code.
    log.error("registration.failed", {
      durationMs: done(),
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: "Registration could not be stored.",
    });
    return json(
      { error: code, requestId, message: day1ErrorMessage(code, parsed.data.locale) },
      code === "unavailable" ? 503 : 500,
      requestId,
    );
  }
}
