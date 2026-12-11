import { neon } from "@neondatabase/serverless";

export type WaitlistInsertInput = {
  email: string;
  source?: string;
  consentAt: Date;
  consentVersion: string;
  userAgent?: string;
};

function db() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("Missing DATABASE_URL.");
  }

  return neon(url);
}

export async function insertWaitlistEntry(
  input: WaitlistInsertInput,
): Promise<{ inserted: boolean }> {
  const rows = await db()`
    insert into waitlist (email, source, consent_at, consent_version, user_agent)
    values (
      ${input.email},
      ${input.source ?? null},
      ${input.consentAt.toISOString()},
      ${input.consentVersion},
      ${input.userAgent ?? null}
    )
    on conflict (email) do nothing
    returning id
  `;

  return { inserted: rows.length > 0 };
}
