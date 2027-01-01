import { Day1Error, isTransientDbError } from "./day1-errors";

export type RetryOptions = {
  attempts?: number;
  timeoutMs?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  onRetry?: (info: { attempt: number; error: unknown; delayMs: number }) => void;
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(Object.assign(new Error("Database attempt timed out."), { code: "DAY1_TIMEOUT" }));
    }, timeoutMs);
  });
  try {
    return await Promise.race([run(controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Retries transient database failures with exponential backoff and jitter. */
export async function withDbRetry<T>(
  run: (signal: AbortSignal, attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const attempts = options.attempts ?? 3;
  const timeoutMs = options.timeoutMs ?? 5000;
  const baseDelayMs = options.baseDelayMs ?? 150;
  const sleep = options.sleep ?? wait;
  const random = options.random ?? Math.random;

  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await withTimeout((signal) => run(signal, attempt), timeoutMs);
    } catch (error) {
      lastError = error;
      if (attempt === attempts || !isTransientDbError(error)) break;
      const delayMs = Math.round(baseDelayMs * 2 ** (attempt - 1) * (0.5 + random()));
      options.onRetry?.({ attempt, error, delayMs });
      await sleep(delayMs);
    }
  }
  if (isTransientDbError(lastError)) {
    throw new Day1Error("unavailable", "Database unavailable after retries.", lastError);
  }
  throw lastError;
}
