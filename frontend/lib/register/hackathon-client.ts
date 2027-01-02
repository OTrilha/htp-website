import type { HackathonTeamSummary } from "./hackathon-repository";
import type { HackathonInput, HackathonRole } from "./hackathon-schema";

export class HackathonApiError extends Error {
  constructor(
    public status: number | undefined,
    public code?: string,
    public issues?: Record<string, string>,
    public requestId?: string,
    public leaderFirstName?: string,
    public message_?: string,
  ) {
    super(`hackathon api ${status ?? "network"} ${code ?? ""}`);
  }
}

export type HackathonSubmitResult = {
  role: HackathonRole;
  duplicate: boolean;
  fallback: boolean;
  teamCode?: string;
  leaderFirstName?: string;
  requestId?: string;
};

const RETRY_DELAYS_MS = [600, 1800];
const REQUEST_TIMEOUT_MS = 20000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryable(status: number | undefined) {
  return status === undefined || status === 502 || status === 504;
}

export async function lookupHackathonTeamClient(code: string): Promise<{
  team: HackathonTeamSummary;
  requestId?: string;
}> {
  let response: Response;
  try {
    response = await fetch("/api/register/hackathon/team?code=" + encodeURIComponent(code.trim()), {
      method: "GET",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new HackathonApiError(undefined, "network");
  }

  const payload = (await response.json().catch(() => ({}))) as {
    team?: HackathonTeamSummary;
    error?: string;
    requestId?: string;
  };
  const requestId = payload.requestId ?? response.headers.get("x-request-id") ?? undefined;
  if (!response.ok || !payload.team) {
    throw new HackathonApiError(
      response.status,
      payload.error ?? "server",
      undefined,
      requestId,
      payload.team?.leaderFirstName,
    );
  }
  return { team: payload.team, requestId };
}

export async function submitHackathon(input: HackathonInput): Promise<HackathonSubmitResult> {
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await fetch("/api/register/hackathon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      if (attempt < RETRY_DELAYS_MS.length && (typeof navigator === "undefined" || navigator.onLine)) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw new HackathonApiError(undefined, "network");
    }

    const payload = (await response.json().catch(() => ({}))) as {
      role?: HackathonRole;
      duplicate?: boolean;
      fallback?: boolean;
      teamCode?: string;
      leaderFirstName?: string;
      issues?: Record<string, string>;
      error?: string;
      requestId?: string;
      message?: string;
    };
    const requestId = payload.requestId ?? response.headers.get("x-request-id") ?? undefined;

    if (!response.ok) {
      if (retryable(response.status) && attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw new HackathonApiError(
        response.status,
        payload.error,
        payload.issues,
        requestId,
        payload.leaderFirstName,
        payload.message,
      );
    }

    return {
      role: payload.role ?? input.role,
      duplicate: Boolean(payload.duplicate),
      fallback: Boolean(payload.fallback),
      teamCode: payload.teamCode,
      leaderFirstName: payload.leaderFirstName,
      requestId,
    };
  }
}
