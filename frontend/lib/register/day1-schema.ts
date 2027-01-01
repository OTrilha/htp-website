import { z } from "zod";

import { HONEYPOT_FIELD, ISSUE_CODES, LEVELS, type IssueCode } from "@/lib/register/schema";

/**
 * Contract for POST /api/register/day1 (open day registration, replacing Luma).
 * The form runs it for instant feedback and the route runs it again as the
 * authority. Error messages are the short codes the forms translate.
 */

export const DAY1_STATUSES = ["pending", "approved", "waitlist", "declined", "cancelled"] as const;
export type Day1Status = (typeof DAY1_STATUSES)[number];

export const DAY1_SOURCES = ["register", "hackathon"] as const;
export type Day1Source = (typeof DAY1_SOURCES)[number];

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

/** Levels whose course is optional: someone who already graduated may not have one to name. */
export const LEVELS_WITH_OPTIONAL_COURSE: readonly (typeof LEVELS)[number][] = ["graduated"];

export { HONEYPOT_FIELD, LEVELS };

const text = (max: number) =>
  z.string({ error: "required" }).trim().min(1, { error: "required" }).max(max, { error: "too_long" });

const optionalText = (max: number) =>
  z
    .string({ error: "invalid" })
    .trim()
    .max(max, { error: "too_long" })
    .optional()
    .transform((value) => value || undefined);

const email = z
  .string({ error: "required" })
  .trim()
  .min(1, { error: "required" })
  .max(254, { error: "too_long" })
  .pipe(z.email({ error: "invalid_email" }))
  .transform((value) => value.toLowerCase());

/** Accepts "linkedin.com/in/ana" as well as a full URL; stores it with https://. */
const optionalLinkedin = z
  .string({ error: "invalid" })
  .trim()
  .max(300, { error: "too_long" })
  .optional()
  .transform((value) => (value ? (/^https?:\/\//i.test(value) ? value : `https://${value}`) : undefined))
  .pipe(
    z
      .url({ protocol: /^https?$/, error: "invalid_url" })
      .refine((value) => {
        const host = new URL(value).hostname.toLowerCase();
        return host === "linkedin.com" || host.endsWith(".linkedin.com");
      }, { error: "invalid_linkedin" })
      .optional(),
  );

const checkbox = z
  .union([z.boolean(), z.literal("on"), z.literal("true")])
  .optional()
  .transform((value) => value === true || value === "on" || value === "true");

export const day1Schema = z
  .object({
    name: text(120).refine((value) => /\S+\s+\S+/.test(value), { error: "full_name" }),
    email,
    phone: text(30).refine((value) => /^\d{10,13}$/.test(value.replace(/\D/g, "")), { error: "invalid_phone" }),
    city: text(120),
    state: z.enum(UFS, { error: "required" }),
    level: z.enum(LEVELS, { error: "required" }),
    institution: optionalText(120),
    course: optionalText(120),
    linkedin: optionalLinkedin,
    consent: z.literal(true, { error: "must_accept" }),
    consentSponsors: checkbox,
    locale: z.enum(["pt", "en"], { error: "invalid" }).default("pt"),
    source: z.enum(DAY1_SOURCES).optional(),
    [HONEYPOT_FIELD]: z.string().max(500).optional(),
  })
  .superRefine((value, ctx) => {
    if (!LEVELS_WITH_OPTIONAL_COURSE.includes(value.level)) {
      if (!value.institution) ctx.addIssue({ code: "custom", path: ["institution"], message: "required" });
      if (!value.course) ctx.addIssue({ code: "custom", path: ["course"], message: "required" });
    }
  });

export type Day1Input = z.input<typeof day1Schema>;
export type Day1Data = z.output<typeof day1Schema>;

export const DAY1_ISSUE_CODES = [...ISSUE_CODES, "full_name", "invalid_linkedin"] as const;
export type Day1IssueCode = (typeof DAY1_ISSUE_CODES)[number];

/** First issue per field, as codes the form translates. */
export function day1IssuesOf(body: unknown): Record<string, Day1IssueCode> | null {
  const result = day1Schema.safeParse(body);
  if (result.success) return null;

  const issues: Record<string, Day1IssueCode> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join(".") || "form";
    const code = issue.code === "invalid_value" && path === "state" ? "required" : issue.message;
    issues[path] ??= (DAY1_ISSUE_CODES as readonly string[]).includes(code)
      ? (code as Day1IssueCode)
      : "invalid";
  }
  return issues;
}

export type { IssueCode };
