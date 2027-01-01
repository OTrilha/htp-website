import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/register/day1/resend/route";
import { day1SupportWhatsAppUrl } from "@/content/day1";
import { createMemoryDay1Repository, type Day1Repository } from "@/lib/register/day1-repository";
import { createResendIpLimiter, DAY1_RESEND_IP_LIMIT, resendClientIp } from "@/lib/register/day1-resend";
import { day1Schema, HONEYPOT_FIELD } from "@/lib/register/day1-schema";
import { registerDay1 } from "@/lib/register/day1-service";
import { generatedStudentFields } from "@/lib/register/day1-test-data";
import type { EmailProvider } from "@/lib/register/day1-email";

const state = vi.hoisted(() => ({
  tasks: [] as (() => unknown)[],
  repository: null as unknown,
  send: vi.fn(),
}));

vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    state.tasks.push(task);
  },
}));

vi.mock("@/lib/register/day1-repository", async (original) => {
  const actual = await original<typeof import("@/lib/register/day1-repository")>();
  return {
    ...actual,
    getDay1Repository: () => state.repository ?? actual.getDay1Repository(),
  };
});

vi.mock("@/lib/register/day1-email", async (original) => {
  const actual = await original<typeof import("@/lib/register/day1-email")>();
  return {
    ...actual,
    getEmailProvider: () => ({ name: "fake", send: state.send }),
  };
});

const generic =
  "Se houver uma inscrição com esse e-mail, reenviamos a confirmação. Confira também a caixa de spam.";

const registration = (email = "ana@example.com", locale: "pt" | "en" = "pt") =>
  day1Schema.parse({
    ...generatedStudentFields,
    name: "Ana Exemplo",
    email,
    phone: "83999990000",
    city: "João Pessoa",
    state: "PB",
    level: "undergrad",
    institution: "UFPB",
    course: "Computação",
    consent: true,
    locale,
  });

let repository: ReturnType<typeof createMemoryDay1Repository>;
let ipCounter = 0;

async function flush() {
  const tasks = state.tasks.splice(0);
  for (const task of tasks) await task();
}

async function resend(body: unknown, ip = "ip-" + ++ipCounter) {
  const response = await POST(
    new Request("http://localhost/api/register/day1/resend", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": ip },
      body: JSON.stringify(body),
    }),
  );
  await flush();
  return { status: response.status, body: await response.json() };
}

const fake: EmailProvider = { name: "fake", send: async () => {} };

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-10T12:00:00-03:00"));
  vi.stubEnv("DAY1_REGISTRATION_CLOSES_AT", "");
  state.tasks.length = 0;
  state.send.mockReset();
  repository = createMemoryDay1Repository();
  state.repository = repository;
  await registerDay1(registration(), {}, { repository, email: fake });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Day 1 confirmation resend", () => {
  it("returns the same generic response for registered and unknown emails", async () => {
    const known = await resend({ email: "ana@example.com", locale: "pt" });
    const unknown = await resend({ email: "ninguem@example.com", locale: "pt" });
    expect(known).toEqual({ status: 200, body: { ok: true, message: generic, requestId: expect.any(String) } });
    // Each request has its own id; everything else must be identical.
    expect({ ...unknown, body: { ...unknown.body, requestId: undefined } }).toEqual({
      ...known,
      body: { ...known.body, requestId: undefined },
    });
    expect(unknown.body.requestId).toEqual(expect.any(String));
  });

  it("resends only to a registered email, with the calendar invite and hackathon link", async () => {
    await resend({ email: "ninguem@example.com" });
    expect(state.send).not.toHaveBeenCalled();

    await resend({ email: "  ANA@Example.com  " });
    expect(state.send).toHaveBeenCalledTimes(1);
    const message = state.send.mock.calls[0][0];
    expect(message.to).toBe("ana@example.com");
    expect(message.subject).toContain("Recebemos sua inscrição");
    expect(message.attachments[0].filename).toBe("hack-the-path-dia-1.ics");
    expect(message.html).toContain("/register/team");
    expect(message.text).toContain("Inscrever-se no hackathon");
    expect((await repository.list())[0].confirmationSentAt).toEqual(new Date());
  });

  it("uses the language of the original registration", async () => {
    await registerDay1(registration("bia@example.com", "en"), {}, { repository, email: fake });
    await resend({ email: "bia@example.com", locale: "pt" });
    expect(state.send.mock.calls[0][0].subject).toContain("We received your Day 1 registration");
  });

  it("limits each email to three resends per hour and resets afterwards", async () => {
    for (let i = 0; i < 3; i++) {
      expect(await resend({ email: "ana@example.com" })).toEqual({
        status: 200,
        body: { ok: true, message: generic, requestId: expect.any(String) },
      });
    }
    expect(state.send).toHaveBeenCalledTimes(3);

    const blocked = await resend({ email: "ANA@example.com" });
    expect(blocked).toEqual({ status: 200, body: { ok: true, message: generic, requestId: expect.any(String) } });
    expect(state.send).toHaveBeenCalledTimes(3);

    vi.setSystemTime(new Date("2027-01-10T13:00:00-03:00"));
    await resend({ email: "ana@example.com" });
    expect(state.send).toHaveBeenCalledTimes(4);
  });

  it("limits requests per IP across different emails", async () => {
    const ip = "shared-test-ip";
    for (let i = 0; i < DAY1_RESEND_IP_LIMIT; i++) {
      await resend({ email: "ninguem" + i + "@example.com" }, ip);
    }
    const blocked = await resend({ email: "ana@example.com" }, ip);
    expect(blocked).toEqual({ status: 200, body: { ok: true, message: generic, requestId: expect.any(String) } });
    expect(state.send).not.toHaveBeenCalled();

    await resend({ email: "ana@example.com" }, "another-test-ip");
    expect(state.send).toHaveBeenCalledTimes(1);

    const limiter = createResendIpLimiter(1);
    expect(limiter.allow("a", 0)).toBe(true);
    expect(limiter.allow("a", 1000)).toBe(false);
    expect(limiter.allow("a", 60 * 60 * 1000)).toBe(true);
    expect(resendClientIp(new Headers({ "x-forwarded-for": "192.0.2.1, 192.0.2.2" }))).toBe("192.0.2.1");
  });

  it("ignores honeypot submissions with the same generic response", async () => {
    const result = await resend({ email: "ana@example.com", [HONEYPOT_FIELD]: "spam" });
    expect(result).toEqual({ status: 200, body: { ok: true, message: generic, requestId: expect.any(String) } });
    expect(state.send).not.toHaveBeenCalled();
  });

  it("rejects invalid emails", async () => {
    expect((await resend({ email: "nao-e-email" })).status).toBe(400);
    expect((await resend({})).status).toBe(400);
    expect(state.send).not.toHaveBeenCalled();
  });

  it("still resends after registration closes", async () => {
    vi.setSystemTime(new Date("2027-01-19T12:00:00-03:00"));
    await resend({ email: "ana@example.com" });
    expect(state.send).toHaveBeenCalledTimes(1);
  });

  it("keeps the generic response and logs no personal data when sending fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    state.send.mockRejectedValueOnce(new Error("failed for ana@example.com"));
    expect(await resend({ email: "ana@example.com" })).toEqual({
      status: 200,
      body: { ok: true, message: generic, requestId: expect.any(String) },
    });
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("ana@example.com");

    vi.spyOn(repository as Day1Repository, "claimResend").mockRejectedValueOnce(new Error("db ana@example.com"));
    expect(await resend({ email: "ana@example.com" })).toEqual({
      status: 200,
      body: { ok: true, message: generic, requestId: expect.any(String) },
    });
  });

  it("builds the support WhatsApp link with a prefilled message", () => {
    const text = "Oi! Fiz minha inscrição no Dia 1 do Hack The Path e não recebi o e-mail de confirmação.";
    const url = new URL(day1SupportWhatsAppUrl(text));
    expect(url.origin + url.pathname).toBe("https://wa.me/5581992537347");
    expect(url.searchParams.get("text")).toBe(text);
  });
});
