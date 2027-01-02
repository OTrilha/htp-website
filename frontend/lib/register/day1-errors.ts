import { copy } from "@/content/copy";

export type Day1ErrorCode =
  | "invalid_request"
  | "validation"
  | "closed"
  | "unavailable"
  | "server"
  | "config";

export class Day1Error extends Error {
  constructor(
    public readonly code: Day1ErrorCode,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "Day1Error";
  }
}

const STATUS: Record<Day1ErrorCode, number> = {
  invalid_request: 400,
  validation: 400,
  closed: 410,
  unavailable: 503,
  server: 500,
  config: 500,
};

export function day1ErrorStatus(code: Day1ErrorCode): number {
  return STATUS[code];
}

export function day1ErrorMessage(code: Day1ErrorCode, locale: "pt" | "en"): string {
  const messages = copy[locale].apply.day1.errors;
  if (code === "closed") return copy[locale].apply.day1.closed.body;
  if (code === "invalid_request" || code === "validation") return messages.invalidRequest;
  return messages.failed;
}

/** Postgres SQLSTATE or Node error code, safe to log. */
export function errorCodeOf(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const e = error as { code?: unknown; cause?: unknown; sourceError?: unknown };
  if (typeof e.code === "string" && /^[A-Za-z0-9_]{1,40}$/.test(e.code)) return e.code;
  return errorCodeOf(e.cause) ?? errorCodeOf(e.sourceError);
}

export function errorClassOf(error: unknown): string {
  if (error instanceof Error) return error.name || "Error";
  return typeof error;
}

/** Short, log-safe description. Callers must still pass it through redaction. */
export function errorMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

const TRANSIENT_CODES = new Set([
  "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "EPIPE",
  "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_SOCKET", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT",
  "ABORT_ERR", "DAY1_TIMEOUT",
  // Postgres: connection exceptions, admin shutdown, too many connections, serialization failure, deadlock.
  "08000", "08001", "08003", "08004", "08006", "08007", "08P01",
  "57P01", "57P02", "57P03", "53300", "53400", "40001", "40P01",
]);

/** True for failures that may succeed if tried again. */
export function isTransientDbError(error: unknown): boolean {
  if (error instanceof Day1Error) return error.code === "unavailable";
  const code = errorCodeOf(error);
  if (code && TRANSIENT_CODES.has(code)) return true;
  if (code && /^(22|23|42)/.test(code)) return false;
  const message = error instanceof Error ? error.message : "";
  const name = error instanceof Error ? error.name : "";
  if (name === "AbortError" || name === "TimeoutError") return true;
  if (/fetch failed|network|timeout|timed out|socket|connection|ECONN|503|502|504/i.test(message)) return true;
  const source = (error as { sourceError?: unknown } | null)?.sourceError;
  return source ? isTransientDbError(source) : false;
}
