import { redact, redactText } from "./redact";

export type LogLevel = "info" | "warn" | "error";

export type LogFields = {
  requestId?: string;
  route?: string;
  durationMs?: number;
  errorCode?: string;
  errorClass?: string;
  message?: string;
  [key: string]: unknown;
};

export type Logger = {
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
};

const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;

/** Uses a valid incoming x-request-id, otherwise creates one. */
export function getRequestId(headers?: Headers): string {
  const incoming = headers?.get("x-request-id")?.trim();
  return incoming && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
}

function write(level: LogLevel, event: string, fields: LogFields) {
  const safe = redact(fields) as LogFields;
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    event,
    ...safe,
    ...(typeof fields.message === "string" ? { message: redactText(fields.message).slice(0, 300) } : {}),
  });
  // Vercel captures stdout/stderr as structured logs when each line is JSON.
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export function createLogger(base: LogFields = {}): Logger {
  return {
    info: (event, fields) => write("info", event, { ...base, ...fields }),
    warn: (event, fields) => write("warn", event, { ...base, ...fields }),
    error: (event, fields) => write("error", event, { ...base, ...fields }),
    child: (fields) => createLogger({ ...base, ...fields }),
  };
}

export const logger = createLogger();
