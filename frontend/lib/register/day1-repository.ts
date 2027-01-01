import { neon } from "@neondatabase/serverless";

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
  locale: string;
  consentPrivacyVersion: string;
  consentPrivacyAt: Date;
  consentSponsors: boolean;
  consentSponsorsAt: Date | null;
  userAgent?: string;
  source?: string;
};

export type Day1Row = {
  id: string;
  email: string;
  status: Day1Status;
  createdAt: Date;
};

export interface Day1Repository {
  /** Inserts the registration; `inserted` is false when the email is already registered. */
  insert(input: Day1InsertInput): Promise<{ inserted: boolean }>;
  /** Every registration, oldest first. Used by the approval run. */
  list(): Promise<Day1Row[]>;
  setStatus(ids: string[], status: Day1Status, at: Date): Promise<void>;
}

function db() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("Missing DATABASE_URL.");
  }

  return neon(url);
}

export const neonDay1Repository: Day1Repository = {
  async insert(input) {
    const rows = await db()`
      insert into day1_registrations (
        email, name, phone, city, state, education_level, institution, course, linkedin, locale,
        consent_privacy_version, consent_privacy_at, consent_sponsors, consent_sponsors_at,
        user_agent, source
      )
      values (
        ${input.email}, ${input.name}, ${input.phone}, ${input.city}, ${input.state},
        ${input.educationLevel}, ${input.institution ?? null}, ${input.course ?? null},
        ${input.linkedin ?? null}, ${input.locale},
        ${input.consentPrivacyVersion}, ${input.consentPrivacyAt.toISOString()},
        ${input.consentSponsors}, ${input.consentSponsorsAt?.toISOString() ?? null},
        ${input.userAgent ?? null}, ${input.source ?? null}
      )
      on conflict (email) do nothing
      returning id
    `;

    return { inserted: rows.length > 0 };
  },

  async list() {
    const rows = await db()`
      select id, email, status, created_at from day1_registrations order by created_at, id
    `;
    return rows.map((row) => ({
      id: String(row.id),
      email: String(row.email),
      status: row.status as Day1Status,
      createdAt: new Date(row.created_at as string),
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
};

/**
 * In-memory store for local development without a database. Only used when
 * NEXT_PUBLIC_REGISTER_MOCK=1 outside production (see getDay1Repository).
 * It lives for as long as the dev server process does.
 */
export function createMemoryDay1Repository(seed: Day1Row[] = []): Day1Repository & { emails: Set<string> } {
  const rows = [...seed];
  const emails = new Set(seed.map((row) => row.email));
  let counter = 0;

  return {
    emails,
    async insert(input) {
      if (emails.has(input.email)) return { inserted: false };
      emails.add(input.email);
      counter += 1;
      rows.push({ id: `mock-${counter}`, email: input.email, status: "pending", createdAt: new Date() });
      return { inserted: true };
    },
    async list() {
      return [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    },
    async setStatus(ids, status) {
      for (const row of rows) if (ids.includes(row.id)) row.status = status;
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
