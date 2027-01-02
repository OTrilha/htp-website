import { z } from "zod";

import { HONEYPOT_FIELD, ISSUE_CODES, LEVELS, type IssueCode } from "@/lib/register/schema";

import { isValidCpf } from "./day1-cpf";
import { isHighSchoolYear, withoutHighSchoolCourse } from "./education";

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

const cpf = z
  .string({ error: "required" })
  .trim()
  .min(1, { error: "required" })
  .max(14, { error: "invalid_cpf" })
  .transform((value, ctx) => {
    const digits = value.replace(/[.\-]/g, "");
    if (!/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(value) || !isValidCpf(digits)) {
      ctx.addIssue({ code: "custom", message: "invalid_cpf" });
      return z.NEVER;
    }
    return digits;
  });

const graduation = optionalText(10).transform((value, ctx) => {
  if (!value) return undefined;
  let match = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(value);
  let month: string;
  let year: string;
  if (match) {
    month = match[1];
    year = match[2];
  } else {
    match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
    if (!match) {
      ctx.addIssue({ code: "custom", message: "invalid_month" });
      return z.NEVER;
    }
    year = match[1];
    month = match[2];
  }
  if (Number(year) < 1900 || Number(year) > 2100) {
    ctx.addIssue({ code: "custom", message: "invalid_month" });
    return z.NEVER;
  }
  return year + "-" + month;
});

function parseWebUrl(value: string): URL | null {
  if (/\s/.test(value)) return null;
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(value);
  if (hasScheme && !/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(hasScheme ? value : "https://" + value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    if (!url.hostname.includes(".") || url.hostname.startsWith(".") || url.hostname.endsWith(".")) return null;
    return url;
  } catch {
    return null;
  }
}

const githubUsername = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;

const optionalGithub = optionalText(300).transform((value, ctx) => {
  if (!value) return undefined;
  const username = value.startsWith("@") ? value.slice(1) : value;
  if (githubUsername.test(username)) return "https://github.com/" + username;

  const url = parseWebUrl(value);
  if (url) {
    const host = url.hostname.toLowerCase();
    if (host === "github.com" || host === "www.github.com") {
      const first = url.pathname.split("/")[1] ?? "";
      if (githubUsername.test(first)) return valueWithScheme(value);
    }
  }
  ctx.addIssue({ code: "custom", message: "invalid_github" });
  return z.NEVER;
});

function valueWithScheme(value: string) {
  return /^https?:\/\//i.test(value) ? value : "https://" + value;
}

const optionalWebsite = optionalText(300).transform((value, ctx) => {
  if (!value) return undefined;
  if (!parseWebUrl(value)) {
    ctx.addIssue({ code: "custom", message: "invalid_url" });
    return z.NEVER;
  }
  return valueWithScheme(value);
});

const checkbox = z
  .union([z.boolean(), z.literal("on"), z.literal("true")])
  .optional()
  .transform((value) => value === true || value === "on" || value === "true");

const day1BaseSchema = z
  .object({
    name: text(120).refine((value) => /\S+\s+\S+/.test(value), { error: "full_name" }),
    email,
    phone: text(30).refine((value) => /^\d{10,13}$/.test(value.replace(/\D/g, "")), { error: "invalid_phone" }),
    city: text(120),
    state: z.enum(UFS, { error: "required" }),
    cpf,
    birthState: z.enum(UFS, { error: "required" }),
    currentPeriod: optionalText(60),
    expectedGraduation: graduation,
    level: z.enum(LEVELS, { error: "required" }),
    institution: optionalText(120),
    course: optionalText(120),
    linkedin: optionalLinkedin,
    github: optionalGithub,
    website: optionalWebsite,
    consent: z.literal(true, { error: "must_accept" }),
    consentSponsors: checkbox,
    consentEstudar: checkbox,
    locale: z.enum(["pt", "en"], { error: "invalid" }).default("pt"),
    source: z.enum(DAY1_SOURCES).optional(),
    [HONEYPOT_FIELD]: z.string().max(500).optional(),
    // Client-generated id, reused on retries so they cannot create a second row.
    submissionId: z.uuid({ error: "invalid" }).optional().catch(undefined),
  })
  .superRefine((value, ctx) => {
    if (!LEVELS_WITH_OPTIONAL_COURSE.includes(value.level)) {
      if (!value.institution) ctx.addIssue({ code: "custom", path: ["institution"], message: "required" });
      if (value.level !== "high_school" && !value.course) ctx.addIssue({ code: "custom", path: ["course"], message: "required" });
      if (!value.currentPeriod) ctx.addIssue({ code: "custom", path: ["currentPeriod"], message: "required" });
      else if (value.level === "high_school" && !isHighSchoolYear(value.currentPeriod)) {
        ctx.addIssue({ code: "custom", path: ["currentPeriod"], message: "invalid" });
      }
      if (!value.expectedGraduation) ctx.addIssue({ code: "custom", path: ["expectedGraduation"], message: "required" });
    }
  })
  .transform((value) =>
    LEVELS_WITH_OPTIONAL_COURSE.includes(value.level)
      ? { ...value, currentPeriod: undefined, expectedGraduation: undefined }
      : value.level === "high_school"
        ? { ...value, course: undefined }
        : value,
  );

export const day1Schema = z.preprocess(withoutHighSchoolCourse, day1BaseSchema);

export type Day1Input = z.input<typeof day1Schema>;
export type Day1Data = z.output<typeof day1Schema>;

export const DAY1_ISSUE_CODES = [...ISSUE_CODES, "full_name", "invalid_linkedin", "invalid_cpf", "invalid_month", "invalid_github"] as const;
export type Day1IssueCode = (typeof DAY1_ISSUE_CODES)[number];

/** First issue per field, as codes the form translates. */
export function day1IssuesOf(body: unknown): Record<string, Day1IssueCode> | null {
  const result = day1Schema.safeParse(body);
  if (result.success) return null;

  const issues: Record<string, Day1IssueCode> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join(".") || "form";
    const code = issue.code === "invalid_value" && (path === "state" || path === "birthState") ? "required" : issue.message;
    issues[path] ??= (DAY1_ISSUE_CODES as readonly string[]).includes(code)
      ? (code as Day1IssueCode)
      : "invalid";
  }
  return issues;
}

export type { IssueCode };
