import { neon } from "@neondatabase/serverless";

import type { Day1ApprovalPlan } from "./day1-approval";
import type { HackathonApproved } from "./day1-hackathon";
import type { Day1Status } from "./day1-schema";

export type Day1InsertInput = {
  email: string;
  name: string;
  phone: string;
  city: string;
  state: string;
  educationLevel: string;
  institution?: string;
  course?: string;
  linkedin?: string;
  cpf?: string;
  birthState?: string;
  currentPeriod?: string;
  expectedGraduation?: string;
  github?: string;
  website?: string;
  consentEstudar?: boolean;
  consentEstudarAt?: Date | null;
  locale: string;
  consentPrivacyVersion: string;
  consentPrivacyAt: Date;
  consentSponsors: boolean;
  consentSponsorsAt: Date | null;
  userAgent?: string;
  source?: string;
  submissionId?: string;
  importedFromFallback?: boolean;
};

export type Day1InsertResult = {
  /** False when the email already has a registration. */
  inserted: boolean;
  /** True when this submission id was already stored by an earlier attempt. */
  replayed: boolean;
};

export type Day1DbOptions = { signal?: AbortSignal };

export type Day1Row = {
  id: string;
  email: string;
  status: Day1Status;
  createdAt: Date;
  source?: string | null;
  confirmationSentAt?: Date;
};

export type Day1ResendRecipient = {
  email: string;
  name: string;
  locale: "pt" | "en";
};

export const DAY1_RESEND_LIMIT = 3;
export const DAY1_RESEND_WINDOW_MS = 60 * 60 * 1000;

export interface Day1Repository {
  /** Atomically reserves a resend. Null when the email is unknown or the limit was reached. */
  claimResend(email: string, now: Date, options?: Day1DbOptions): Promise<Day1ResendRecipient | null>;
  markConfirmationSent(email: string, at: Date): Promise<void>;
  /** Inserts the registration; `inserted` is false when the email is already registered. */
  insert(input: Day1InsertInput, options?: Day1DbOptions): Promise<Day1InsertResult>;
  /** Checks connectivity. Throws when the database cannot be reached. */
  ping(options?: Day1DbOptions): Promise<void>;
  /** Every registration, oldest first. Used by the approval run. */
  list(): Promise<Day1Row[]>;
  setStatus(ids: string[], status: Day1Status, at: Date): Promise<void>;
  applyApproval(plan: Day1ApprovalPlan, newHackathon: HackathonApproved[], at: Date): Promise<void>;
}

function db(options: Day1DbOptions = {}) {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("Missing DATABASE_URL.");
  }

  return neon(url, options.signal ? { fetchOptions: { signal: options.signal } } : undefined);
}

export const neonDay1Repository: Day1Repository = {
  async claimResend(email, now, options) {
    const at = now.toISOString();
    const cutoff = new Date(now.getTime() - DAY1_RESEND_WINDOW_MS).toISOString();
    const rows = await db(options)`
      update day1_registrations
      set resend_count = case
            when resend_window_started_at is null or resend_window_started_at <= ${cutoff}::timestamptz then 1
            else resend_count + 1
          end,
          resend_window_started_at = case
            when resend_window_started_at is null or resend_window_started_at <= ${cutoff}::timestamptz then ${at}::timestamptz
            else resend_window_started_at
          end
      where email = ${email}
        and (
          resend_window_started_at is null
          or resend_window_started_at <= ${cutoff}::timestamptz
          or resend_count < ${DAY1_RESEND_LIMIT}
        )
      returning email, name, locale
    `;
    const row = rows[0];
    if (!row) return null;
    return {
      email: String(row.email),
      name: String(row.name),
      locale: row.locale === "en" ? "en" : "pt",
    };
  },

  async markConfirmationSent(email, at) {
    await db()`
      update day1_registrations set confirmation_sent_at = ${at.toISOString()}::timestamptz
      where email = ${email}
    `;
  },

  async ping(options) {
    await db(options)`select 1`;
  },

  async insert(input, options) {
    const sql = db(options);
    let rows: Record<string, unknown>[];
    try {
      rows = await sql`
      insert into day1_registrations (
        email, name, phone, city, state, education_level, institution, course, linkedin, locale,
        consent_privacy_version, consent_privacy_at, consent_sponsors, consent_sponsors_at,
        user_agent, source, cpf, birth_state, current_period, expected_graduation, github, website,
        consent_estudar, consent_estudar_at, submission_id, imported_from_fallback
      )
      values (
        ${input.email}, ${input.name}, ${input.phone}, ${input.city}, ${input.state},
        ${input.educationLevel}, ${input.institution ?? null}, ${input.course ?? null},
        ${input.linkedin ?? null}, ${input.locale},
        ${input.consentPrivacyVersion}, ${input.consentPrivacyAt.toISOString()},
        ${input.consentSponsors}, ${input.consentSponsorsAt?.toISOString() ?? null},
        ${input.userAgent ?? null}, ${input.source ?? null},
        ${input.cpf ?? null}, ${input.birthState ?? null}, ${input.currentPeriod ?? null},
        ${input.expectedGraduation ?? null}, ${input.github ?? null}, ${input.website ?? null},
        ${input.consentEstudar ?? false}, ${input.consentEstudarAt?.toISOString() ?? null},
        ${input.submissionId ?? null}, ${input.importedFromFallback ?? false}
      )
      on conflict (email) do nothing
      returning id
    `;
    } catch (error) {
      // A retry that raced with the first attempt can hit the submission_id unique index.
      if (!input.submissionId || (error as { code?: string }).code !== "23505") throw error;
      rows = [];
    }

    if (rows.length > 0) return { inserted: true, replayed: false };
    if (input.submissionId) {
      const same = await sql`
        select 1 from day1_registrations
        where submission_id = ${input.submissionId}::uuid and email = ${input.email}
      `;
      if (same.length > 0) return { inserted: false, replayed: true };
    }
    return { inserted: false, replayed: false };
  },

  async list() {
    const rows = await db()`
      select id, email, status, created_at, source from day1_registrations order by created_at, id
    `;
    return rows.map((row) => ({
      id: String(row.id),
      email: String(row.email),
      status: row.status as Day1Status,
      createdAt: new Date(row.created_at as string),
      source: (row.source as string | null) ?? null,
    }));
  },

  async setStatus(ids, status, at) {
    if (ids.length === 0) return;
    await db()`
      update day1_registrations
      set status = ${status},
          approved_at = case when ${status} = 'approved' then ${at.toISOString()}::timestamptz else approved_at end
      where id = any(${ids}::uuid[])
    `;
  },
  async applyApproval(plan, newHackathon, at) {
    const sql = db();
    const timestamp = at.toISOString();
    const approved = [...plan.hackathonApproved, ...plan.publicApproved];
    const rows = JSON.stringify(newHackathon);

    await sql.transaction([
      sql`update day1_registrations
          set status = 'approved', approved_at = ${timestamp}::timestamptz
          where id = any(${approved}::uuid[])`,
      sql`update day1_registrations
          set status = 'waitlist'
          where id = any(${plan.waitlist}::uuid[])`,
      sql`insert into day1_registrations (
            email, name, phone, city, state, education_level, institution, course, linkedin, locale,
            status, created_at, approved_at, consent_privacy_version, consent_privacy_at,
            consent_sponsors, consent_sponsors_at, source
          )
          select x.email, x.name, x.phone, x.city, x.state, x.education_level, x.institution, x.course, x.linkedin, x.locale,
                 'approved', ${timestamp}::timestamptz, ${timestamp}::timestamptz,
                 x.consent_privacy_version, x.consent_privacy_at, x.consent_sponsors, x.consent_sponsors_at, 'hackathon'
          from jsonb_to_recordset(${rows}::jsonb) as x(
            email text, name text, phone text, city text, state text, education_level text,
            institution text, course text, linkedin text, locale text,
            consent_privacy_version text, consent_privacy_at timestamptz,
            consent_sponsors boolean, consent_sponsors_at timestamptz
          )
          on conflict (email) do update
            set status = 'approved', approved_at = excluded.approved_at
            where day1_registrations.status not in ('cancelled', 'declined')`,
    ]);
  },
};

/**
 * In-memory store for local development without a database. Only used when
 * NEXT_PUBLIC_REGISTER_MOCK=1 outside production (see getDay1Repository).
 * It lives for as long as the dev server process does.
 */
export function createMemoryDay1Repository(seed: Day1Row[] = []): Day1Repository & { emails: Set<string>; imported: HackathonApproved[]; records: Day1InsertInput[] } {
  const rows = [...seed];
  const emails = new Set(seed.map((row) => row.email));
  const imported: HackathonApproved[] = [];
  const records: Day1InsertInput[] = [];
  const submissions = new Map<string, string>();
  const resends = new Map<string, { count: number; startedAt: number }>();
  let counter = 0;

  return {
    emails,
    imported,
    records,
    async claimResend(email, now) {
      const record = records.find((item) => item.email === email);
      const importedPerson = imported.find((item) => item.email === email);
      const row = rows.find((item) => item.email === email);
      if (!row) return null;
      const previous = resends.get(email);
      const active = previous && now.getTime() - previous.startedAt < DAY1_RESEND_WINDOW_MS;
      if (active && previous.count >= DAY1_RESEND_LIMIT) return null;
      resends.set(email, {
        count: active ? previous.count + 1 : 1,
        startedAt: active ? previous.startedAt : now.getTime(),
      });
      return {
        email: row.email,
        name: record?.name ?? importedPerson?.name ?? "",
        locale: (record?.locale ?? importedPerson?.locale) === "en" ? "en" : "pt",
      };
    },
    async markConfirmationSent(email, at) {
      const row = rows.find((item) => item.email === email);
      if (row) row.confirmationSentAt = at;
    },
    async ping() {},
    async insert(input) {
      if (process.env.DAY1_MOCK_DB_DOWN === "1") {
        throw Object.assign(new Error("fetch failed"), { code: "ECONNREFUSED" });
      }
      if (input.submissionId && submissions.get(input.submissionId) === input.email) {
        return { inserted: false, replayed: true };
      }
      if (emails.has(input.email)) return { inserted: false, replayed: false };
      emails.add(input.email);
      if (input.submissionId) submissions.set(input.submissionId, input.email);
      records.push({ ...input });
      counter += 1;
      rows.push({ id: `mock-${counter}`, email: input.email, status: "pending", createdAt: new Date() });
      return { inserted: true, replayed: false };
    },
    async list() {
      return [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    },
    async setStatus(ids, status) {
      for (const row of rows) if (ids.includes(row.id)) row.status = status;
    },
    async applyApproval(plan, newHackathon, at) {
      await this.setStatus([...plan.hackathonApproved, ...plan.publicApproved], "approved", at);
      await this.setStatus(plan.waitlist, "waitlist", at);
      for (const person of newHackathon) {
        if (emails.has(person.email)) {
          const existing = rows.find((row) => row.email === person.email);
          if (existing && existing.status !== "cancelled" && existing.status !== "declined") existing.status = "approved";
          continue;
        }
        emails.add(person.email);
        imported.push(person);
        counter += 1;
        rows.push({ id: "mock-" + counter, email: person.email, status: "approved", createdAt: at, source: "hackathon" });
      }
    },
  };
}

const globalStore = globalThis as typeof globalThis & { __htpDay1Memory?: Day1Repository };

export function isDay1MockMode() {
  return process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_REGISTER_MOCK === "1";
}

export function getDay1Repository(): Day1Repository {
  if (isDay1MockMode()) {
    globalStore.__htpDay1Memory ??= createMemoryDay1Repository();
    return globalStore.__htpDay1Memory;
  }
  return neonDay1Repository;
}
