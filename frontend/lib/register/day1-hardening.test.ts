import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/register/day1/route";
import { GET as health } from "@/app/api/health/route";
import { generatedStudentFields } from "@/lib/register/day1-test-data";

import { day1ErrorMessage, day1ErrorStatus, isTransientDbError, Day1Error } from "./day1-errors";
import { buildFallbackEmail, parseFallbackRecords, type Day1FallbackRecord } from "./day1-fallback";
import { createMemoryDay1Repository } from "./day1-repository";
import { withDbRetry } from "./day1-retry";
import { day1Schema } from "./day1-schema";
import { registerDay1 } from "./day1-service";
import type { EmailProvider } from "./day1-email";

const base = {
  name: "Ana Lima",
  email: "ana@example.com",
  phone: "83999990000",
  city: "João Pessoa",
  ...generatedStudentFields,
  state: "PB",
  level: "undergrad",
  institution: "UFPB",
  course: "Computação",
  consent: true,
  locale: "pt",
};

const submissionId = "3f1c2b7e-6a4d-4c8e-9b1a-2d3e4f5a6b7c";

function fakeEmail(): EmailProvider & { sent: { to: string }[] } {
  const sent: { to: string }[] = [];
  return {
    name: "fake",
    sent,
    async send(message) {
      sent.push({ to: message.to });
    },
  };
}

function transient() {
  return Object.assign(new Error("fetch failed"), { code: "ECONNREFUSED" });
}

const noSleep = { sleep: async () => {}, random: () => 0.5, baseDelayMs: 150 };

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/register/day1", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Day 1 database retry", () => {
  it("retries transient errors and succeeds on a later attempt", async () => {
    let calls = 0;
    const result = await withDbRetry(async () => {
      calls += 1;
      if (calls < 3) throw transient();
      return "ok";
    }, noSleep);
    expect(result).toBe("ok");
    expect(calls).toBe(3);
  });

  it("stops after three attempts and reports the database as unavailable", async () => {
    let calls = 0;
    await expect(
      withDbRetry(async () => {
        calls += 1;
        throw transient();
      }, noSleep),
    ).rejects.toMatchObject({ code: "unavailable" });
    expect(calls).toBe(3);
  });

  it("does not retry a constraint error", async () => {
    let calls = 0;
    await expect(
      withDbRetry(async () => {
        calls += 1;
        throw Object.assign(new Error("check violation"), { code: "23514" });
      }, noSleep),
    ).rejects.toMatchObject({ code: "23514" });
    expect(calls).toBe(1);
  });

  it("times out a hung attempt", async () => {
    await expect(
      withDbRetry(() => new Promise(() => {}), { ...noSleep, attempts: 1, timeoutMs: 20 }),
    ).rejects.toMatchObject({ code: "unavailable" });
  });

  it("backs off exponentially with jitter", async () => {
    const delays: number[] = [];
    await withDbRetry(async () => {
      throw transient();
    }, { sleep: async (ms) => void delays.push(ms), baseDelayMs: 150, random: () => 0 }).catch(() => {});
    expect(delays).toEqual([75, 150]);
  });

  it("classifies connection failures as transient and data errors as permanent", () => {
    expect(isTransientDbError(transient())).toBe(true);
    expect(isTransientDbError(new Error("fetch failed"))).toBe(true);
    expect(isTransientDbError(Object.assign(new Error("timeout"), { name: "AbortError" }))).toBe(true);
    expect(isTransientDbError(Object.assign(new Error("duplicate"), { code: "23505" }))).toBe(false);
    expect(isTransientDbError(new Day1Error("unavailable", "down"))).toBe(true);
  });
});

describe("Day 1 idempotency and fallback", () => {
  beforeAll(() => {
    vi.stubEnv("DAY1_REGISTRATION_CLOSES_AT", "");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-10T12:00:00-03:00"));
  });
  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("treats a retry with the same submission id as the same registration", async () => {
    const repository = createMemoryDay1Repository();
    const email = fakeEmail();
    const data = day1Schema.parse({ ...base, submissionId });

    const first = await registerDay1(data, {}, { repository, email });
    const retry = await registerDay1(data, {}, { repository, email });

    expect(first).toEqual({ ok: true, duplicate: false });
    expect(retry).toEqual({ ok: true, duplicate: false, replayed: true });
    expect(await repository.list()).toHaveLength(1);
    expect(email.sent).toHaveLength(1);
  });

  it("still answers duplicate when the same email comes with another submission id", async () => {
    const repository = createMemoryDay1Repository();
    const email = fakeEmail();
    await registerDay1(day1Schema.parse({ ...base, submissionId }), {}, { repository, email });
    const other = await registerDay1(
      day1Schema.parse({ ...base, submissionId: "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d" }),
      {},
      { repository, email },
    );
    expect(other).toEqual({ ok: true, duplicate: true });
    expect(await repository.list()).toHaveLength(1);
  });

  it("retries the insert and stores the registration when the database recovers", async () => {
    const repository = createMemoryDay1Repository();
    const insert = repository.insert.bind(repository);
    let calls = 0;
    repository.insert = async (input, options) => {
      calls += 1;
      if (calls === 1) throw transient();
      return insert(input, options);
    };
    const result = await registerDay1(day1Schema.parse({ ...base, submissionId }), {}, {
      repository,
      email: fakeEmail(),
      retry: noSleep,
    });
    expect(result).toEqual({ ok: true, duplicate: false });
    expect(calls).toBe(2);
  });

  it("keeps the submission in the fallback when the database stays down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const repository = createMemoryDay1Repository();
    repository.insert = async () => {
      throw transient();
    };
    const saved: Day1FallbackRecord[] = [];
    const result = await registerDay1(day1Schema.parse({ ...base, submissionId }), {}, {
      repository,
      email: fakeEmail(),
      retry: noSleep,
      requestId: "req-fallback-1",
      saveFallback: async (record) => {
        saved.push(record);
        return { saved: true, via: "email" };
      },
    });
    expect(result).toEqual({ ok: true, duplicate: false, fallback: true });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ submissionId, requestId: "req-fallback-1" });
    expect(saved[0].data.email).toBe("ana@example.com");
  });

  it("fails when both the database and the fallback fail", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const repository = createMemoryDay1Repository();
    repository.insert = async () => {
      throw transient();
    };
    await expect(
      registerDay1(day1Schema.parse({ ...base, submissionId }), {}, {
        repository,
        email: fakeEmail(),
        retry: noSleep,
        saveFallback: async () => {
          throw new Error("resend down");
        },
      }),
    ).rejects.toMatchObject({ code: "unavailable" });
  });

  it("does not use the fallback for a permanent database error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const repository = createMemoryDay1Repository();
    repository.insert = async () => {
      throw Object.assign(new Error("check violation"), { code: "23514" });
    };
    const saveFallback = vi.fn();
    await expect(
      registerDay1(day1Schema.parse(base), {}, { repository, email: fakeEmail(), retry: noSleep, saveFallback }),
    ).rejects.toMatchObject({ code: "23514" });
    expect(saveFallback).not.toHaveBeenCalled();
  });

  it("round-trips a fallback record through the contingency email", () => {
    const record: Day1FallbackRecord = {
      version: 1,
      submissionId,
      requestId: "req-1",
      receivedAt: "2027-01-10T15:00:00.000Z",
      data: {
        email: "ana@example.com",
        name: "Ana Lima",
        phone: "83999990000",
        city: "João Pessoa",
        state: "PB",
        educationLevel: "undergrad",
        locale: "pt",
        consentPrivacyVersion: "v3",
        consentPrivacyAt: new Date("2027-01-10T15:00:00.000Z"),
        consentSponsors: false,
        consentSponsorsAt: null,
      },
    };
    const email = buildFallbackEmail(record);
    expect(email.subject).toContain(submissionId);
    const [parsed] = parseFallbackRecords(email.text);
    expect(parsed.submissionId).toBe(submissionId);
    expect(parsed.data.email).toBe("ana@example.com");
    expect(parseFallbackRecords(JSON.stringify([record]))[0].submissionId).toBe(submissionId);
  });
});

describe("Day 1 error mapping", () => {
  it("maps codes to HTTP status and friendly Portuguese messages", () => {
    expect(day1ErrorStatus("invalid_request")).toBe(400);
    expect(day1ErrorStatus("validation")).toBe(400);
    expect(day1ErrorStatus("closed")).toBe(410);
    expect(day1ErrorStatus("unavailable")).toBe(503);
    expect(day1ErrorStatus("server")).toBe(500);
    expect(day1ErrorMessage("invalid_request", "pt")).toContain("Recarregue");
    expect(day1ErrorMessage("server", "pt")).toContain("WhatsApp");
    expect(day1ErrorMessage("server", "en")).not.toBe(day1ErrorMessage("server", "pt"));
  });

  it("answers invalid JSON with 400 and the request id", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await POST(request("{not json", { "x-request-id": "client-req-0001" }));
    expect(response.status).toBe(400);
    expect(response.headers.get("x-request-id")).toBe("client-req-0001");
    expect(await response.json()).toMatchObject({ error: "invalid_request", requestId: "client-req-0001" });
  });

  it("answers validation errors with 400 and the request id", async () => {
    const response = await POST(request({ ...base, email: "nope" }));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("validation");
    expect(body.requestId).toBe(response.headers.get("x-request-id"));
  });

  it("ignores an unsafe incoming request id", async () => {
    const response = await POST(request({ ...base, email: "nope" }, { "x-request-id": "<script>" }));
    expect(response.headers.get("x-request-id")).not.toBe("<script>");
    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("Day 1 health check", () => {
  it("reports ok without details in mock mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_REGISTER_MOCK", "1");
    const response = await health(new Request("http://localhost/api/health"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    vi.unstubAllEnvs();
  });
});
