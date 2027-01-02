import type { Day1Input } from "./day1-schema";

export class Day1ApiError extends Error {
  constructor(
    public status: number | undefined,
    public issues?: Record<string, string>,
    public closed = false,
  ) {
    super(`day1 api ${status ?? "network"}`);
  }
}

/** Sends the Day 1 form to POST /api/register/day1. */
export async function submitDay1(input: Day1Input): Promise<{ duplicate: boolean }> {
  let response: Response;
  try {
    response = await fetch("/api/register/day1", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Day1ApiError(undefined);
  }

  const payload = (await response.json().catch(() => ({}))) as {
    duplicate?: boolean;
    issues?: Record<string, string>;
    error?: string;
  };
  if (!response.ok) throw new Day1ApiError(response.status, payload.issues, payload.error === "closed");
  return { duplicate: Boolean(payload.duplicate) };
}
