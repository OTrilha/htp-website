import { newSubmissionId } from "./day1-draft";
import type { HackathonRole } from "./hackathon-schema";

/**
 * Draft of the hackathon form in localStorage. CPF is never saved.
 * Cleared on successful submission.
 */
export const HACKATHON_DRAFT_KEY = "htp-hackathon-draft-v1";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const HACKATHON_DRAFT_FIELDS = [
  "videoUrl", "teamCode",
  "name", "birthDate", "email", "phone", "city", "state", "birthState",
  "level", "institution", "course", "currentPeriod", "expectedGraduation",
  "shirt", "github", "linkedin", "website",
  "pitch", "achievement1", "achievement2", "topProject", "topProjectRole", "topProjectLink", "extraAnswer",
] as const;

export type HackathonDraft = {
  savedAt: number;
  submissionId: string;
  role?: HackathonRole;
  fields: Partial<Record<(typeof HACKATHON_DRAFT_FIELDS)[number], string>>;
};

export { newSubmissionId };

export function readHackathonDraft(
  storage: Pick<Storage, "getItem" | "removeItem"> | undefined = safeStorage(),
): HackathonDraft | null {
  try {
    const raw = storage?.getItem(HACKATHON_DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as HackathonDraft;
    if (!draft || typeof draft.submissionId !== "string" || Date.now() - draft.savedAt > MAX_AGE_MS) {
      storage?.removeItem(HACKATHON_DRAFT_KEY);
      return null;
    }
    const fields: HackathonDraft["fields"] = {};
    for (const key of HACKATHON_DRAFT_FIELDS) {
      const value = draft.fields?.[key];
      if (typeof value === "string") fields[key] = value;
    }
    return { savedAt: draft.savedAt, submissionId: draft.submissionId, role: draft.role, fields };
  } catch {
    return null;
  }
}

export function writeHackathonDraft(
  submissionId: string,
  role: HackathonRole | undefined,
  values: Record<string, string>,
  storage: Pick<Storage, "setItem"> | undefined = safeStorage(),
) {
  try {
    const fields: HackathonDraft["fields"] = {};
    for (const key of HACKATHON_DRAFT_FIELDS) if (values[key]) fields[key] = values[key];
    storage?.setItem(
      HACKATHON_DRAFT_KEY,
      JSON.stringify({ savedAt: Date.now(), submissionId, role, fields } satisfies HackathonDraft),
    );
  } catch {
    // Ignore storage errors.
  }
}

export function clearHackathonDraft(storage: Pick<Storage, "removeItem"> | undefined = safeStorage()) {
  try {
    storage?.removeItem(HACKATHON_DRAFT_KEY);
  } catch {
    // Ignore.
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
