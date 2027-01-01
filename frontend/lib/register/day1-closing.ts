/**
 * Day 1 registration closes at the end of 18/01/2027 in America/Fortaleza (UTC-3).
 * DAY1_REGISTRATION_CLOSES_AT overrides it with either:
 * - YYYY-MM-DD: open through the end of that day in America/Fortaleza;
 * - an ISO date-time with an offset: open until that instant.
 */
export const DEFAULT_DAY1_CLOSES_AT = "2027-01-18";

/** The first instant at which Day 1 registration is closed. */
export function getDay1Closing(config: string | undefined = process.env.DAY1_REGISTRATION_CLOSES_AT): Date {
  const value = config?.trim() || DEFAULT_DAY1_CLOSES_AT;
  const invalid = () =>
    new Error("Invalid DAY1_REGISTRATION_CLOSES_AT: use YYYY-MM-DD or an ISO date-time with a time zone.");

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const utc = new Date(value + "T00:00:00Z");
    if (Number.isNaN(utc.getTime()) || utc.toISOString().slice(0, 10) !== value) throw invalid();
    return new Date(new Date(value + "T00:00:00-03:00").getTime() + 24 * 60 * 60 * 1000);
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  throw invalid();
}

export function isDay1Closed(now: Date = new Date(), closing: Date = getDay1Closing()): boolean {
  return now.getTime() >= closing.getTime();
}
