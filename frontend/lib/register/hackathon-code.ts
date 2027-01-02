import { randomInt } from "node:crypto";

/**
 * Unambiguous team codes: HTP-XXXX without 0/O/1/I.
 * 32^4 = 1,048,576 combinations; collisions are retried on unique constraint.
 */
export const TEAM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const TEAM_CODE_REGEX = /^HTP-[A-HJ-NP-Z2-9]{4}$/;

export function generateTeamCode(): string {
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += TEAM_CODE_ALPHABET[randomInt(0, TEAM_CODE_ALPHABET.length)];
  }
  return "HTP-" + suffix;
}

/** Normalizes user input such as "htp-ab23", "AB23", or "HTP AB23" into "HTP-AB23". */
export function normalizeTeamCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/[\s_]+/g, "-");
  if (/^[A-HJ-NP-Z2-9]{4}$/.test(cleaned)) return "HTP-" + cleaned;
  if (/^HTP[A-HJ-NP-Z2-9]{4}$/.test(cleaned)) return "HTP-" + cleaned.slice(3);
  return cleaned;
}

export function isValidTeamCode(input: string): boolean {
  return TEAM_CODE_REGEX.test(normalizeTeamCode(input));
}
