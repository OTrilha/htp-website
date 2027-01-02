import { createLogger, getRequestId } from "@/lib/observability/logger";
import {
  Day1Error,
  day1ErrorMessage,
  day1ErrorStatus,
  errorClassOf,
  errorCodeOf,
  errorMessageOf,
} from "@/lib/register/day1-errors";
import { isHackathonClosed } from "@/lib/register/hackathon-closing";
import { hackathonSchema, HONEYPOT_FIELD } from "@/lib/register/hackathon-schema";
import { registerHackathon } from "@/lib/register/hackathon-service";

const ROUTE = "/api/register/hackathon";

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
        ? "Hackathon registrations are closed. If you registered, check your email for the selection result."
        : "As inscrições para o hackathon estão encerradas. Se você se inscreveu, acompanhe seu e-mail para o resultado da seleção.",
    },
    410,
    requestId,
  );
}

/**
 * POST /api/register/hackathon
 * 201 { ok: true, role, teamCode?, leaderFirstName?, requestId }
 * 200 { ok: true, role, duplicate: true, requestId }
 * 202 { ok: true, role, fallback: true, requestId }
 * 400 { error, issues?, requestId }
 * 404 { error: "team_not_found", requestId }
 * 409 { error: "team_full", leaderFirstName, requestId }
 * 410 { error: "closed", message, requestId }
 * 5xx { error, message, requestId }
 */
export async function POST(request: Request) {
  const started = Date.now();
  const requestId = getRequestId(request.headers);
  const log = createLogger({ requestId, route: ROUTE });
  const done = () => Date.now() - started;

  log.info("hackathon.attempt");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    log.warn("hackathon.invalid_json", { durationMs: done() });
    return json(
      { error: "invalid_request", requestId, message: day1ErrorMessage("invalid_request", "pt") },
      400,
      requestId,
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    log.warn("hackathon.invalid_json", { durationMs: done() });
    return json(
      { error: "invalid_request", requestId, message: day1ErrorMessage("invalid_request", "pt") },
      400,
      requestId,
    );
  }

  const raw = body as Record<string, unknown>;
  const locale = raw.locale === "en" ? "en" : "pt";

  try {
    if (isHackathonClosed()) {
      log.info("hackathon.closed", { durationMs: done() });
      return closedResponse(locale, requestId);
    }
  } catch (error) {
    log.error("hackathon.config_error", {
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

  const honeypot = raw[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim()) {
    log.info("hackathon.honeypot", { durationMs: done() });
    return json({ ok: true, role: raw.role ?? "solo", duplicate: false, requestId }, 201, requestId);
  }

  const parsed = hackathonSchema.safeParse(body);
  if (!parsed.success) {
    const issues: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      issues[key] ??= issue.message;
    }
    log.info("hackathon.validation_failed", { durationMs: done(), fields: Object.keys(issues) });
    return json({ error: "validation", issues, requestId }, 400, requestId);
  }

  try {
    const result = await registerHackathon(
      parsed.data,
      { userAgent: request.headers.get("user-agent") ?? undefined },
      { requestId, log },
    );
    if (!result.ok) {
      if (result.reason === "closed") return closedResponse(parsed.data.locale, requestId);
      if (result.reason === "team_not_found") {
        return json({ error: "team_not_found", requestId }, 404, requestId);
      }
      return json({ error: "team_full", leaderFirstName: result.leaderFirstName, requestId }, 409, requestId);
    }
    if ("fallback" in result && result.fallback) {
      log.warn("hackathon.fallback_response", { durationMs: done(), role: result.role });
      return json({ ...result, requestId }, 202, requestId);
    }
    log.info("hackathon.completed", {
      durationMs: done(),
      role: result.role,
      duplicate: result.duplicate,
      replayed: "replayed" in result ? Boolean(result.replayed) : false,
    });
    return json({ ...result, requestId }, result.duplicate ? 200 : 201, requestId);
  } catch (error) {
    const code = error instanceof Day1Error ? error.code : "server";
    log.error("hackathon.failed", {
      durationMs: done(),
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
      message: "Hackathon registration could not be stored.",
    });
    return json(
      { error: code, requestId, message: day1ErrorMessage(code, parsed.data.locale) },
      code === "unavailable" ? 503 : 500,
      requestId,
    );
  }
}
