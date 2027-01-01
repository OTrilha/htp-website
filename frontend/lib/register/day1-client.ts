import type { Day1Input } from "./day1-schema";

export class Day1ApiError extends Error {
  constructor(
    public status: number | undefined,
    public issues?: Record<string, string>,
    public closed = false,
    public requestId?: string,
    public message_?: string,
  ) {
    super(`day1 api ${status ?? "network"}`);
  }
}

export type Day1SubmitResult = {
  duplicate: boolean;
  fallback: boolean;
  requestId?: string;
};

const RETRY_DELAYS_MS = [600, 1800];
const REQUEST_TIMEOUT_MS = 20000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryable(status: number | undefined) {
  return status === undefined || status === 502 || status === 503 || status === 504;
}

/**
 * Sends the Day 1 form to POST /api/register/day1.
 * Network errors and gateway failures are retried with the same submission id,
 * so a retry cannot create a second registration.
 */
export async function submitDay1(input: Day1Input): Promise<Day1SubmitResult> {
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await fetch("/api/register/day1", {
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
      throw new Day1ApiError(undefined);
    }

    const payload = (await response.json().catch(() => ({}))) as {
      duplicate?: boolean;
      fallback?: boolean;
      issues?: Record<string, string>;
      error?: string;
      requestId?: string;
      message?: string;
    };
    const requestId = payload.requestId ?? response.headers.get("x-request-id") ?? undefined;

    if (!response.ok) {
      if (retryable(response.status) && attempt < RETRY_DELAYS_MS.length && response.status !== 503) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      const error = new Day1ApiError(response.status, payload.issues, payload.error === "closed", requestId);
      error.message_ = payload.message;
      throw error;
    }
    return { duplicate: Boolean(payload.duplicate), fallback: Boolean(payload.fallback), requestId };
  }
}
