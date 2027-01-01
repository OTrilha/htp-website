import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { generatedStudentFields } from "@/lib/register/day1-test-data";

import { POST } from "@/app/api/register/day1/route";

import { getDay1Closing, isDay1Closed } from "./day1-closing";
import { createMemoryDay1Repository } from "./day1-repository";
import { day1Schema } from "./day1-schema";
import { registerDay1 } from "./day1-service";

const body = {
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

const request = (data: unknown = body) =>
  new Request("http://localhost/api/register/day1", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

beforeEach(() => {
  vi.stubEnv("DAY1_REGISTRATION_CLOSES_AT", "");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NEXT_PUBLIC_REGISTER_MOCK", "1");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("RESEND_FROM_EMAIL", "");
  vi.useFakeTimers({ toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("Day 1 closing date", () => {
  it("stays open through the end of 18/01/2027 in America/Fortaleza", () => {
    expect(getDay1Closing().toISOString()).toBe("2027-01-19T03:00:00.000Z");
    expect(isDay1Closed(new Date("2027-01-18T23:59:59.999-03:00"))).toBe(false);
    expect(isDay1Closed(new Date("2027-01-19T00:00:00-03:00"))).toBe(true);
  });

  it("accepts a configured date or an exact date-time", () => {
    expect(getDay1Closing("2027-01-20").toISOString()).toBe("2027-01-21T03:00:00.000Z");
    expect(getDay1Closing("2027-01-17T18:30:00-03:00").toISOString()).toBe("2027-01-17T21:30:00.000Z");
  });

  it("rejects an invalid configuration", () => {
    expect(() => getDay1Closing("2027-02-30")).toThrow(/DAY1_REGISTRATION_CLOSES_AT/);
    expect(() => getDay1Closing("amanhã")).toThrow(/DAY1_REGISTRATION_CLOSES_AT/);
    expect(() => getDay1Closing("2027-01-18T10:00:00")).toThrow(/DAY1_REGISTRATION_CLOSES_AT/);
  });

  it("does not store or email a registration after closing", async () => {
    const repository = createMemoryDay1Repository();
    const send = vi.fn();
    const result = await registerDay1(day1Schema.parse(body), {}, {
      repository,
      email: { name: "fake", send },
      now: new Date("2027-01-19T03:00:00Z"),
    });
    expect(result).toEqual({ ok: false, closed: true });
    expect(await repository.list()).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
  });

  it("accepts a registration on the last moment and rejects it afterwards with a friendly message", async () => {
    vi.setSystemTime(new Date("2027-01-18T23:59:59-03:00"));
    const open = await POST(request({ ...body, email: "closing-open@example.com" }));
    expect(open.status).toBe(201);

    vi.setSystemTime(new Date("2027-01-19T00:00:00-03:00"));
    const closed = await POST(request({ ...body, email: "closing-closed@example.com" }));
    expect(closed.status).toBe(410);
    expect(await closed.json()).toEqual({
      error: "closed",
      message: "As inscrições para o Dia 1 estão encerradas. Quem enviou uma inscrição vai receber um e-mail depois do resultado do hackathon (por volta de 21/01), dizendo se a vaga está confirmada ou se ficou na lista de espera.",
    });

    const english = await POST(request({ ...body, locale: "en" }));
    expect((await english.json()).message).toContain("Registration for Day 1 is closed");
  });

  it("uses the configured closing date in the API", async () => {
    vi.stubEnv("DAY1_REGISTRATION_CLOSES_AT", "2027-01-10");
    vi.setSystemTime(new Date("2027-01-11T10:00:00-03:00"));
    expect((await POST(request())).status).toBe(410);
  });
});
