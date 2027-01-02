import { z } from "zod";

/**
 * Contracts for the hackathon registration API. The forms run them for instant
 * feedback and the API must run them again as the authority. Error messages are
 * short codes, never prose: the forms turn each one into the visitor's language.
 *
 * Day 1 alone is registered on Luma (siteConfig.links.openDayRegistration);
 * only hackathon teams come through the site.
 */

/** Team size, leader included. The leader can submit the team only within this range. */
export const TEAM_MIN = 3;
export const TEAM_MAX = 4;

/** First day of the event: applicants must be 18 by then. */
export const EVENT_DATE = "2027-02-20";

export const LEVELS = ["high_school", "technical", "undergrad", "graduate", "graduated"] as const;
export const SHIRTS = ["pp", "p", "m", "g", "gg", "xgg"] as const;
export const AREAS = ["engineering", "product", "research", "other"] as const;
export const YES_NO = ["yes", "no"] as const;

export const ISSUE_CODES = [
  "required",
  "too_long",
  "too_short",
  "invalid_email",
  "invalid_url",
  "invalid_youtube",
  "invalid_phone",
  "under_age",
  "must_accept",
  "invalid",
] as const;
export type IssueCode = (typeof ISSUE_CODES)[number];

/** Honeypot. A name autofill never targets, so a real person is never mistaken for a bot. */
export const HONEYPOT_FIELD = "hp_field_7c2";

const text = (max: number) =>
  z.string({ error: "required" }).trim().min(1, { error: "required" }).max(max, { error: "too_long" });

const optionalText = (max: number) => z.string({ error: "invalid" }).trim().max(max, { error: "too_long" }).optional();

const email = z
  .string({ error: "required" })
  .trim()
  .min(1, { error: "required" })
  .max(254, { error: "too_long" })
  .pipe(z.email({ error: "invalid_email" }))
  .transform((value) => value.toLowerCase());

const optionalUrl = z
  .string({ error: "invalid" })
  .trim()
  .max(300, { error: "too_long" })
  .transform((value) => value || undefined)
  .pipe(z.url({ protocol: /^https?$/, error: "invalid_url" }).optional())
  .optional();

const accepted = z.literal(true, { error: "must_accept" });

const common = {
  consent: accepted,
  locale: z.enum(["pt", "en"], { error: "invalid" }),
  [HONEYPOT_FIELD]: z.string().max(500).optional(),
};

/** Whole years between a YYYY-MM-DD birth date and `on`. */
export function ageOn(birthDate: string, on = EVENT_DATE) {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [y, m, d] = on.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** POST /api/register/team: the leader creates the team and gets its links back. Members join through the invite link. */
export const teamSchema = z.object({
  leaderName: text(120),
  leaderEmail: email,
  ...common,
});

export type TeamInput = z.input<typeof teamSchema>;

/** POST /api/register/team/:code/submit: the leader sends the team for selection, with the video. */
export const submitTeamSchema = z.object({
  video: optionalUrl
    .refine((value) => value !== undefined, { error: "required" })
    .refine((value) => !value || isYouTube(value), { error: "invalid_youtube" }),
});

/** youtube.com (watch, shorts, live), its subdomains, and youtu.be. */
export function isYouTube(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  return host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com");
}

/** Step 1 of the individual application. */
const personal = {
  name: text(120),
  birthDate: z.iso.date({ error: "required" }).refine((value) => ageOn(value) >= 18, { error: "under_age" }),
  email,
  phone: text(30).refine((value) => /^\d{10,13}$/.test(value.replace(/\D/g, "")), { error: "invalid_phone" }),
  institution: text(120),
  course: text(120),
  level: z.enum(LEVELS, { error: "required" }),
  role: optionalText(120),
  github: optionalUrl,
  linkedin: optionalUrl,
  site: optionalUrl,
  shirt: z.enum(SHIRTS, { error: "required" }),
};

/** Step 2: the questions the selection reads. */
const selection = {
  about: text(1500),
  fiveYears: text(1500),
  proudest: text(1500),
  whyHtp: text(1500),
  area: z.enum(AREAS, { error: "required" }),
  areaOther: optionalText(60),
  building: z.enum(YES_NO, { error: "required" }),
  product: optionalText(1500),
  funding: optionalText(500),
};

/** Which fields each step owns, so a step validates only what it shows. */
export const STEP_FIELDS = {
  personal: Object.keys(personal),
  selection: Object.keys(selection),
};

/** POST /api/register: one person's application (leader included), reached through the team's invite link. */
export const applicationSchema = z
  .object({
    teamCode: z.string({ error: "invalid" }).min(1, { error: "invalid" }).max(64),
    ...personal,
    ...selection,
    ...common,
  })
  .superRefine((value, ctx) => {
    const require = (field: "areaOther" | "product" | "funding") => {
      if (!value[field]) ctx.addIssue({ code: "custom", path: [field], message: "required" });
    };
    if (value.area === "other") require("areaOther");
    if (value.building === "yes") {
      require("product");
      require("funding");
    }
    // Run even when other fields failed: the form validates one step at a time, so consent is still unticked here.
  }, { when: () => true });

export type ApplicationInput = z.input<typeof applicationSchema>;

/** First issue per field, as codes the form can translate. */
export function issuesOf(schema: z.ZodType, body: unknown): Record<string, IssueCode> | null {
  const result = schema.safeParse(body);
  if (result.success) return null;

  const issues: Record<string, IssueCode> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join(".") || "form";
    const code = (ISSUE_CODES as readonly string[]).includes(issue.message) ? (issue.message as IssueCode) : "invalid";
    issues[path] ??= code;
  }
  return issues;
}
