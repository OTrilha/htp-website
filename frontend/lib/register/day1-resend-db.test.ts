import { afterEach, describe, expect, it, vi } from "vitest";

const queries = vi.hoisted(() => [] as { sql: string; values: unknown[] }[]);

vi.mock("@neondatabase/serverless", () => ({
  neon: () => async (strings: TemplateStringsArray, ...values: unknown[]) => {
    queries.push({ sql: strings.join("?"), values });
    return [{ email: "ana@example.com", name: "Ana Exemplo", locale: "pt" }];
  },
}));

import { neonDay1Repository } from "@/lib/register/day1-repository";

afterEach(() => {
  vi.unstubAllEnvs();
  queries.length = 0;
});

describe("Day 1 resend database storage", () => {
  it("atomically reserves a resend within the hourly limit", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test");
    const now = new Date("2027-01-10T15:00:00Z");
    await expect(neonDay1Repository.claimResend("ana@example.com", now)).resolves.toEqual({
      email: "ana@example.com",
      name: "Ana Exemplo",
      locale: "pt",
    });
    expect(queries[0].sql).toContain("update day1_registrations");
    expect(queries[0].sql).toContain("resend_count");
    expect(queries[0].sql).toContain("resend_window_started_at");
    expect(queries[0].values).toContain("ana@example.com");
    expect(queries[0].values).toContain(3);
    expect(queries[0].values).toContain("2027-01-10T14:00:00.000Z");

    await neonDay1Repository.markConfirmationSent("ana@example.com", now);
    expect(queries[1].sql).toContain("confirmation_sent_at");
  });
});
