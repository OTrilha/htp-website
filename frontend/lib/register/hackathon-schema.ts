import { z } from "zod";

import {
  HACKATHON_PITCH_MAX_WORDS,
  HACKATHON_PITCH_MIN_WORDS,
  hackathonExtraQuestion,
} from "@/content/hackathon";
import { HONEYPOT_FIELD, ISSUE_CODES, LEVELS, SHIRTS } from "@/lib/register/schema";

import { isValidCpf } from "./day1-cpf";
import { isHighSchoolYear } from "./education";
import { DAY1_ISSUE_CODES, LEVELS_WITH_OPTIONAL_COURSE, UFS } from "./day1-schema";
import { isValidTeamCode, normalizeTeamCode } from "./hackathon-code";

export const HACKATHON_ROLES = ["leader", "member", "solo"] as const;
export type HackathonRole = (typeof HACKATHON_ROLES)[number];

export const HACKATHON_STATUSES = ["pending", "approved", "waitlist", "declined"] as const;
export type HackathonStatus = (typeof HACKATHON_STATUSES)[number];

export { HONEYPOT_FIELD, LEVELS, LEVELS_WITH_OPTIONAL_COURSE, SHIRTS, UFS };

/** Counts words separated by whitespace. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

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

function valueWithScheme(value: string) {
  return /^https?:\/\//i.test(value) ? value : "https://" + value;
}

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** Accepts YouTube watch, youtu.be and Shorts links and returns the canonical watch URL. */
export function normalizeYoutubeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.includes("\\")) return null;
  const url = parseWebUrl(trimmed);
  if (!url || url.port) return null;
  const host = url.hostname.toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be") {
    id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (url.pathname === "/watch") {
      const values = url.searchParams.getAll("v");
      id = values.length === 1 ? values[0] : null;
    } else {
      id = /^\/shorts\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
    }
  }
  if (!id || !YOUTUBE_ID.test(id)) return null;
  return "https://www.youtube.com/watch?v=" + id;
}

export function isAllowedVideoUrl(raw: string): boolean {
  return normalizeYoutubeUrl(raw) !== null;
}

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

const birthDate = z
  .string({ error: "required" })
  .trim()
  .min(1, { error: "required" })
  .refine((value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split("-").map(Number);
    const parsed = new Date(Date.UTC(y, m - 1, d));
    if (
      parsed.getUTCFullYear() !== y ||
      parsed.getUTCMonth() + 1 !== m ||
      parsed.getUTCDate() !== d
    ) {
      return false;
    }
    const year = new Date().getUTCFullYear();
    return y >= year - 100 && y <= year - 12;
  }, { error: "invalid_date" });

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

const optionalLinkedin = z
  .string({ error: "invalid" })
  .trim()
  .max(300, { error: "too_long" })
  .optional()
  .transform((value) => (value ? valueWithScheme(value) : undefined))
  .pipe(
    z
      .url({ protocol: /^https?$/, error: "invalid_url" })
      .refine((value) => {
        const host = new URL(value).hostname.toLowerCase();
        return host === "linkedin.com" || host.endsWith(".linkedin.com");
      }, { error: "invalid_linkedin" })
      .optional(),
  );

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

const pitch = z
  .string({ error: "required" })
  .trim()
  .min(1, { error: "required" })
  .max(4000, { error: "too_long" })
  .superRefine((value, ctx) => {
    const words = countWords(value);
    if (words < HACKATHON_PITCH_MIN_WORDS) {
      ctx.addIssue({ code: "custom", message: "pitch_too_short" });
    } else if (words > HACKATHON_PITCH_MAX_WORDS) {
      ctx.addIssue({ code: "custom", message: "pitch_too_long" });
    }
  });

export const hackathonSchema = z
  .object({
    role: z.enum(HACKATHON_ROLES, { error: "required" }),
    // Team fields: videoUrl for leader, teamCode for member.
    videoUrl: optionalText(400),
    teamCode: optionalText(20),

    // Personal & contact
    name: text(120).refine((value) => /\S+\s+\S+/.test(value), { error: "full_name" }),
    birthDate,
    email,
    phone: text(30).refine((value) => /^\d{10,13}$/.test(value.replace(/\D/g, "")), { error: "invalid_phone" }),
    city: text(120),
    state: z.enum(UFS, { error: "required" }),
    cpf,
    birthState: z.enum(UFS, { error: "required" }),

    // Education & profile
    level: z.enum(LEVELS, { error: "required" }),
    institution: optionalText(120),
    course: optionalText(120),
    currentPeriod: optionalText(60),
    expectedGraduation: graduation,
    shirt: z.enum(SHIRTS, { error: "required" }),
    github: optionalGithub,
    linkedin: optionalLinkedin,
    website: optionalWebsite,

    // Selection questions
    pitch,
    achievement1: text(2000),
    achievement2: text(2000),
    topProject: text(2000),
    topProjectRole: text(300),
    topProjectLink: optionalWebsite,
    extraAnswer: optionalText(hackathonExtraQuestion.maxLength),

    // Consents
    consent: z.literal(true, { error: "must_accept" }),
    consentSponsors: checkbox,
    consentEstudar: checkbox,

    locale: z.enum(["pt", "en"], { error: "invalid" }).default("pt"),
    [HONEYPOT_FIELD]: z.string().max(500).optional(),
    submissionId: z.uuid({ error: "invalid" }).optional().catch(undefined),
  })
  .superRefine((value, ctx) => {
    if (value.role === "leader") {
      if (!value.videoUrl) {
        ctx.addIssue({ code: "custom", path: ["videoUrl"], message: "required" });
      } else if (!isAllowedVideoUrl(value.videoUrl)) {
        ctx.addIssue({ code: "custom", path: ["videoUrl"], message: "invalid_video_url" });
      }
    }
    if (value.role === "member") {
      if (!value.teamCode) {
        ctx.addIssue({ code: "custom", path: ["teamCode"], message: "required" });
      } else if (!isValidTeamCode(value.teamCode)) {
        ctx.addIssue({ code: "custom", path: ["teamCode"], message: "invalid_team_code" });
      }
    }
    if (!LEVELS_WITH_OPTIONAL_COURSE.includes(value.level)) {
      if (!value.institution) ctx.addIssue({ code: "custom", path: ["institution"], message: "required" });
      if (value.level !== "high_school" && !value.course) ctx.addIssue({ code: "custom", path: ["course"], message: "required" });
      if (!value.currentPeriod) ctx.addIssue({ code: "custom", path: ["currentPeriod"], message: "required" });
      else if (value.level === "high_school" && !isHighSchoolYear(value.currentPeriod)) {
        ctx.addIssue({ code: "custom", path: ["currentPeriod"], message: "invalid" });
      }
      if (!value.expectedGraduation) ctx.addIssue({ code: "custom", path: ["expectedGraduation"], message: "required" });
    }
    if (hackathonExtraQuestion.enabled && hackathonExtraQuestion.required && !value.extraAnswer) {
      ctx.addIssue({ code: "custom", path: ["extraAnswer"], message: "required" });
    }
  }, { when: () => true })
  .transform((value) => ({
    ...value,
    teamCode: value.role === "member" && value.teamCode ? normalizeTeamCode(value.teamCode) : undefined,
    videoUrl: value.role === "leader" && value.videoUrl ? (normalizeYoutubeUrl(value.videoUrl) ?? undefined) : undefined,
    course: value.level === "high_school" ? undefined : value.course,
    currentPeriod: LEVELS_WITH_OPTIONAL_COURSE.includes(value.level) ? undefined : value.currentPeriod,
    expectedGraduation: LEVELS_WITH_OPTIONAL_COURSE.includes(value.level) ? undefined : value.expectedGraduation,
  }));

export type HackathonInput = z.input<typeof hackathonSchema>;
export type HackathonData = z.output<typeof hackathonSchema>;

export const HACKATHON_ISSUE_CODES = [
  ...ISSUE_CODES,
  ...DAY1_ISSUE_CODES,
  "invalid_date",
  "invalid_video_url",
  "invalid_team_code",
  "pitch_too_short",
  "pitch_too_long",
] as const;

export type HackathonIssueCode = (typeof HACKATHON_ISSUE_CODES)[number];

export function hackathonIssuesOf(body: unknown): Record<string, HackathonIssueCode> | null {
  const result = hackathonSchema.safeParse(body);
  if (result.success) return null;

  const issues: Record<string, HackathonIssueCode> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join(".") || "form";
    const code =
      issue.code === "invalid_value" && (path === "state" || path === "birthState")
        ? "required"
        : issue.message;
    issues[path] ??= (HACKATHON_ISSUE_CODES as readonly string[]).includes(code)
      ? (code as HackathonIssueCode)
      : "invalid";
  }
  return issues;
}
