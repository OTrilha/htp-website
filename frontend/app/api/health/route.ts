import { createLogger, getRequestId } from "@/lib/observability/logger";
import { errorClassOf, errorCodeOf } from "@/lib/register/day1-errors";
import { getDay1Repository, isDay1MockMode } from "@/lib/register/day1-repository";
import { withTimeout } from "@/lib/register/day1-retry";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — 200 { ok: true } when the database answers, 503 { ok: false } otherwise.
 * No details are exposed. Use it for uptime monitoring.
 */
export async function GET(request: Request) {
  const started = Date.now();
  const requestId = getRequestId(request.headers);
  const log = createLogger({ requestId, route: "/api/health" });
  const headers = { "Cache-Control": "no-store", "x-request-id": requestId };

  try {
    await withTimeout((signal) => getDay1Repository().ping({ signal }), 4000);
    log.info("health.ok", { durationMs: Date.now() - started, mock: isDay1MockMode() });
    return Response.json({ ok: true }, { status: 200, headers });
  } catch (error) {
    log.error("health.db_unreachable", {
      durationMs: Date.now() - started,
      errorClass: errorClassOf(error),
      errorCode: errorCodeOf(error),
    });
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
