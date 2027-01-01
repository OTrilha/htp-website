import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { generatedStudentFields } from "@/lib/register/day1-test-data";

import type { EmailProvider } from "@/lib/register/day1-email";
import { createMemoryDay1Repository } from "@/lib/register/day1-repository";
import { day1Schema } from "@/lib/register/day1-schema";
import { registerDay1 } from "@/lib/register/day1-service";

const data = day1Schema.parse({
  name: "Ana Lima",
  email: "Ana@Email.com",
  phone: "83999990000",
  city: "João Pessoa",
  ...generatedStudentFields,
  state: "PB",
  level: "undergrad",
  institution: "UFPB",
  course: "Computação",
  consent: true,
  consentSponsors: true,
  locale: "pt",
});

function fakeEmail(): EmailProvider & { sent: { to: string; attachments?: unknown[] }[] } {
  const sent: { to: string; attachments?: unknown[] }[] = [];
  return {
    name: "fake",
    sent,
    async send(message) {
      sent.push({ to: message.to, attachments: message.attachments });
    },
  };
}

describe("registerDay1", () => {
  beforeAll(() => {
    vi.stubEnv("DAY1_REGISTRATION_CLOSES_AT", "");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-10T12:00:00-03:00"));
  });
  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("stores a new registration as pending and sends the confirmation with the .ics", async () => {
    const repository = createMemoryDay1Repository();
    const email = fakeEmail();

    const result = await registerDay1(data, { userAgent: "test" }, { repository, email });

    expect(result).toEqual({ ok: true, duplicate: false });
    const rows = await repository.list();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: "ana@email.com", status: "pending" });
    expect(email.sent).toHaveLength(1);
    expect(email.sent[0].to).toBe("ana@email.com");
    expect(email.sent[0].attachments).toHaveLength(1);
  });

  it("answers a repeated email as a duplicate, without error and without a second email", async () => {
    const repository = createMemoryDay1Repository();
    const email = fakeEmail();

    await registerDay1(data, {}, { repository, email });
    const again = await registerDay1(
      day1Schema.parse({ ...data, email: " ANA@email.com " }),
      {},
      { repository, email },
    );

    expect(again).toEqual({ ok: true, duplicate: true });
    expect(await repository.list()).toHaveLength(1);
    expect(email.sent).toHaveLength(1);
  });

  it("still registers when the confirmation email fails", async () => {
    const repository = createMemoryDay1Repository();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const email: EmailProvider = {
      name: "broken",
      async send() {
        throw new Error("down");
      },
    };

    await expect(registerDay1(data, {}, { repository, email })).resolves.toEqual({ ok: true, duplicate: false });
    expect(await repository.list()).toHaveLength(1);
    error.mockRestore();
  });

  it("stores nothing when the honeypot is filled", async () => {
    const repository = createMemoryDay1Repository();
    const bot = day1Schema.parse({ ...data, hp_field_7c2: "spam" });
    await registerDay1(bot, {}, { repository, email: fakeEmail() });
    expect(await repository.list()).toHaveLength(0);
  });
});
