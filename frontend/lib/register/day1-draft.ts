/**
 * Draft of the Day 1 form in localStorage, so a refresh or dropped connection
 * does not lose what was typed. CPF is never saved. The draft is cleared on success.
 */
export const DAY1_DRAFT_KEY = "htp-day1-draft-v1";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const DAY1_DRAFT_FIELDS = [
  "name", "email", "phone", "city", "state", "birthState", "level", "institution", "course",
  "currentPeriod", "expectedGraduation", "linkedin", "github", "website",
] as const;

export type Day1Draft = {
  savedAt: number;
  submissionId: string;
  fields: Partial<Record<(typeof DAY1_DRAFT_FIELDS)[number], string>>;
};

export function newSubmissionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function readDay1Draft(storage: Pick<Storage, "getItem" | "removeItem"> | undefined = safeStorage()): Day1Draft | null {
  try {
    const raw = storage?.getItem(DAY1_DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Day1Draft;
    if (!draft || typeof draft.submissionId !== "string" || Date.now() - draft.savedAt > MAX_AGE_MS) {
      storage?.removeItem(DAY1_DRAFT_KEY);
      return null;
    }
    const fields: Day1Draft["fields"] = {};
    for (const key of DAY1_DRAFT_FIELDS) {
      const value = draft.fields?.[key];
      if (typeof value === "string") fields[key] = value;
    }
    return { savedAt: draft.savedAt, submissionId: draft.submissionId, fields };
  } catch {
    return null;
  }
}

export function writeDay1Draft(
  submissionId: string,
  values: Record<string, string>,
  storage: Pick<Storage, "setItem"> | undefined = safeStorage(),
) {
  try {
    const fields: Day1Draft["fields"] = {};
    for (const key of DAY1_DRAFT_FIELDS) if (values[key]) fields[key] = values[key];
    storage?.setItem(DAY1_DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), submissionId, fields } satisfies Day1Draft));
  } catch {
    // Storage may be blocked; the form still works.
  }
}

export function clearDay1Draft(storage: Pick<Storage, "removeItem"> | undefined = safeStorage()) {
  try {
    storage?.removeItem(DAY1_DRAFT_KEY);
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
