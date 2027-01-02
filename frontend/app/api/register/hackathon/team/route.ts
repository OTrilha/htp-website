import { createLogger, getRequestId } from "@/lib/observability/logger";
import { Day1Error, errorClassOf, errorCodeOf } from "@/lib/register/day1-errors";
import { lookupHackathonTeam } from "@/lib/register/hackathon-service";

export const dynamic = "force-dynamic";

const ROUTE = "/api/register/hackathon/team";

function json(body: unknown, status: number, requestId: string) {
  return Response.json(body, {
    status,
    headers: { "x-request-id": requestId, "Cache-Control": "no-store" },
  });
}

/**
 * GET /api/register/hackathon/team?code=HTP-XXXX
 * Validates a team code and returns the leader's first name and current members' first names.
 * 200 { ok: true, team, requestId }
 * 400 { error: "invalid_code", requestId }
 * 404 { error: "team_not_found", requestId }
 * 409 { error: "team_full", team, requestId }
 * 410 { error: "closed", requestId }
 * 503 { error: "unavailable", requestId }
 */
export async function GET(request: Request) {
  const started = Date.now();
  const requestId = getRequestId(request.headers);
  const log = createLogger({ requestId, route: ROUTE });
  const code = new URL(request.url).searchParams.get("code") ?? "";

  try {
    const result = await lookupHackathonTeam(code, { log });
    if (!result.ok) {
      const status =
        result.reason === "closed"
          ? 410
          : result.reason === "invalid_code"
            ? 400
            : result.reason === "team_full"
              ? 409
              : 404;
      return json(
        {
          error: result.reason,
          ...(result.team ? { team: result.team } : {}),
          requestId,
        },
        status,
        requestId,
      );
    }
    return json({ ok: true, team: result.team, requestId }, 200, requestId);
  } catch (error) {
    const errCode = error instanceof Day1Error ? error.code : "server";
    log.error("hackathon.team_lookup_error", {
      durationMs: Date.now() - started,
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
    });
    return json(
      { error: errCode === "unavailable" ? "unavailable" : "server", requestId },
      errCode === "unavailable" ? 503 : 500,
      requestId,
    );
  }
}
