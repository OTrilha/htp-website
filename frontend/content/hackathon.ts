/**
 * Configuration for Day 2 hackathon registration (team code model).
 * Reuses sponsors and WhatsApp support from content/day1.ts.
 */
export const HACKATHON_MIN_TEAM_SIZE = 3;
export const HACKATHON_MAX_TEAM_SIZE = 4;

/** Displayed target range for the personal pitch. */
export const HACKATHON_PITCH_TARGET_MIN = 250;
export const HACKATHON_PITCH_TARGET_MAX = 300;

/** Server-side validation range (with tolerance around 250–300 words). */
export const HACKATHON_PITCH_MIN_WORDS = 200;
export const HACKATHON_PITCH_MAX_WORDS = 350;

// v2: shorter Estudar consent, shared only if selected.
export const HACKATHON_CONSENT_VERSION = "v2";

/**
 * Optional hook for one extra selection question (e.g. partner/AI question).
 * Keep enabled = false until confirmed; turning it on renders the field in the
 * form and persists the answer in hackathon_registrations.extra_answer.
 */
export const hackathonExtraQuestion = {
  enabled: false,
  key: "extraAnswer",
  labelPt: "",
  labelEn: "",
  hintPt: "",
  hintEn: "",
  maxLength: 1500,
  required: false,
} as const;
