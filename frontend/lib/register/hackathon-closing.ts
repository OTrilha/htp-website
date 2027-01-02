import { getDay1Closing } from "./day1-closing";

/**
 * Hackathon registration closing date.
 * Uses HACKATHON_REGISTRATION_CLOSES_AT when set; otherwise shares the Day 1
 * closing date (DAY1_REGISTRATION_CLOSES_AT, default end of 2027-01-18 UTC-3).
 */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const HAS_OFFSET = /(?:Z|[+-]\d{2}:\d{2})$/i;

export function getHackathonClosing(env = process.env.HACKATHON_REGISTRATION_CLOSES_AT): Date {
  const raw = env?.trim();
  if (!raw) return getDay1Closing();
  if (DATE_ONLY.test(raw)) {
    const startOfDay = new Date(raw + "T00:00:00-03:00");
    if (Number.isNaN(startOfDay.getTime())) throw new Error("Invalid HACKATHON_REGISTRATION_CLOSES_AT.");
    return new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
  }
  if (!HAS_OFFSET.test(raw)) {
    throw new Error("HACKATHON_REGISTRATION_CLOSES_AT must include a timezone offset or be YYYY-MM-DD.");
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid HACKATHON_REGISTRATION_CLOSES_AT.");
  return date;
}

export function isHackathonClosed(now = new Date(), env = process.env.HACKATHON_REGISTRATION_CLOSES_AT): boolean {
  return now.getTime() >= getHackathonClosing(env).getTime();
}
