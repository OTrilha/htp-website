import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/register/day1/route";
import { copy } from "@/content/copy";
import { day1DataRecipients } from "@/content/day1";
import { maskCpf } from "@/lib/register/day1-cpf";
import { getDay1Repository } from "@/lib/register/day1-repository";
import { day1IssuesOf, day1Schema } from "@/lib/register/day1-schema";
import { generatedStudentFields, generatedTestCpf } from "@/lib/register/day1-test-data";

const mocks = vi.hoisted(() => ({ queries: [] as { sql: string; values: unknown[] }[] }));

vi.mock("@neondatabase/serverless", () => ({
  neon: () => async (strings: TemplateStringsArray, ...values: unknown[]) => {
    mocks.queries.push({ sql: strings.join("?"), values });
    return [{ id: "test-id" }];
  },
}));

const body = {
  ...generatedStudentFields,
  name: "Ana Exemplo",
  email: "fields@example.com",
  phone: "83999990000",
  city: "João Pessoa",
  state: "PB",
  level: "undergrad",
  institution: "UFPB",
  course: "Computação",
  consent: true,
};

beforeEach(() => {
  mocks.queries.length = 0;
  vi.stubEnv("DAY1_REGISTRATION_CLOSES_AT", "2030-01-01");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NEXT_PUBLIC_REGISTER_MOCK", "1");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("RESEND_FROM_EMAIL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const request = (data: unknown) =>
  new Request("http://localhost/api/register/day1", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

describe("Day 1 education fields and links", () => {
  it("masks CPF and stores digits only", () => {
    const cpf = generatedTestCpf();
    const masked = maskCpf(cpf);
    expect(masked).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    expect(day1Schema.parse({ ...body, cpf: masked }).cpf).toBe(cpf);
    expect(day1Schema.parse({ ...body, cpf }).cpf).toBe(cpf);
    expect(maskCpf("1234")).toBe("123.4");
  });

  it("rejects missing CPFs, repeated digits, letters and wrong check digits", () => {
    expect(day1IssuesOf({ ...body, cpf: "" })).toEqual({ cpf: "required" });
    expect(day1IssuesOf({ ...body, cpf: undefined })).toEqual({ cpf: "required" });
    const cpf = generatedTestCpf();
    const wrongFirst = cpf.slice(0, 9) + ((Number(cpf[9]) + 1) % 10) + cpf[10];
    const wrongSecond = cpf.slice(0, 10) + ((Number(cpf[10]) + 1) % 10);
    for (const invalid of ["0".repeat(11), "1".repeat(11), "123", "a" + cpf.slice(1), wrongFirst, wrongSecond]) {
      expect(day1IssuesOf({ ...body, cpf: invalid })).toEqual({ cpf: "invalid_cpf" });
    }
  });

  it("requires a valid state of birth", () => {
    expect(day1IssuesOf({ ...body, birthState: undefined })).toEqual({ birthState: "required" });
    expect(day1IssuesOf({ ...body, birthState: "XX" })).toEqual({ birthState: "required" });
  });

  it("requires current term and expected graduation from every student level", () => {
    for (const level of ["high_school", "technical", "undergrad", "graduate"]) {
      expect(day1IssuesOf({ ...body, level, currentPeriod: "", expectedGraduation: "" })).toEqual({
        currentPeriod: "required",
        expectedGraduation: "required",
      });
    }
    expect(day1Schema.parse(body).expectedGraduation).toBe("2028-12");
    expect(day1Schema.parse({ ...body, expectedGraduation: "2028-12" }).expectedGraduation).toBe("2028-12");
    for (const expectedGraduation of ["13/2028", "00/2028", "2028", "12/28", "abc"]) {
      expect(day1IssuesOf({ ...body, expectedGraduation })).toEqual({ expectedGraduation: "invalid_month" });
    }
  });

  it("accepts high school students without a course and requires a school year", () => {
    for (const currentPeriod of ["1º ano", "2º ano", "3º ano"]) {
      const parsed = day1Schema.parse({
        ...body, level: "high_school", institution: "Escola Exemplo", course: undefined, currentPeriod, expectedGraduation: "12/2027",
      });
      expect(parsed).toMatchObject({ institution: "Escola Exemplo", currentPeriod, expectedGraduation: "2027-12" });
      expect(parsed.course).toBeUndefined();
    }
    expect(day1Schema.parse({ ...body, level: "high_school", course: "Curso antigo", currentPeriod: "2º ano" }).course).toBeUndefined();
    expect(day1IssuesOf({ ...body, level: "high_school", course: "", currentPeriod: "5" })).toEqual({ currentPeriod: "invalid" });
    expect(day1IssuesOf({ ...body, level: "high_school", currentPeriod: "1º ano", expectedGraduation: "2027" })).toEqual({
      expectedGraduation: "invalid_month",
    });
    for (const level of ["technical", "undergrad", "graduate"]) {
      expect(day1IssuesOf({ ...body, level, course: "", currentPeriod: "5º período" })).toEqual({ course: "required" });
      expect(day1Schema.parse({ ...body, level, currentPeriod: "5º período" })).toMatchObject({
        course: "Computação", currentPeriod: "5º período",
      });
    }
  });

  it("does not require or keep student fields for graduates", () => {
    const parsed = day1Schema.parse({ ...body, level: "graduated", currentPeriod: "", expectedGraduation: "" });
    expect(parsed.currentPeriod).toBeUndefined();
    expect(parsed.expectedGraduation).toBeUndefined();
  });

  it("accepts GitHub usernames and profile URLs", () => {
    for (const github of ["ana-exemplo", "@ana-exemplo"]) {
      expect(day1Schema.parse({ ...body, github }).github).toBe("https://github.com/ana-exemplo");
    }
    expect(day1Schema.parse({ ...body, github: "github.com/ana-exemplo" }).github).toBe("https://github.com/ana-exemplo");
    expect(day1Schema.parse({ ...body, github: "https://github.com/ana-exemplo" }).github).toBe("https://github.com/ana-exemplo");
    for (const github of ["https://example.com/ana", "javascript:alert(1)", "-ana", "ana exemplo", "https://github.com/"]) {
      expect(day1IssuesOf({ ...body, github })).toEqual({ github: "invalid_github" });
    }
  });

  it("accepts optional website URLs and rejects unsafe or invalid ones", () => {
    expect(day1Schema.parse({ ...body, website: "ana.example.com/portfolio" }).website).toBe("https://ana.example.com/portfolio");
    expect(day1Schema.parse({ ...body, website: "http://ana.example.com" }).website).toBe("http://ana.example.com");
    expect(day1Schema.parse({ ...body, website: "" }).website).toBeUndefined();
    for (const website of ["javascript:alert(1)", "ftp://ana.example.com", "not a url", "localhost", "https://user:pass@ana.example.com"]) {
      expect(day1IssuesOf({ ...body, website })).toEqual({ website: "invalid_url" });
    }
  });

  it("keeps the Estudar consent separate and off by default", () => {
    const parsed = day1Schema.parse({ ...body, consentSponsors: true });
    expect(parsed.consentSponsors).toBe(true);
    expect(parsed.consentEstudar).toBe(false);
    expect(day1Schema.parse({ ...body, consentEstudar: true }).consentSponsors).toBe(false);
    expect(day1DataRecipients).not.toContain("Fundação Estudar");
    expect(copy.pt.apply.day1.estudarConsent).toBe("Se eu for selecionado, aceito compartilhar meu nome, e-mail, CPF, estado de nascimento, curso, faculdade, período e previsão de conclusão com a Fundação Estudar, para o processo seletivo do Líderes Estudar. Os dados ficam com a Estudar por até 24 meses. Opcional.");
    expect(copy.en.apply.day1.estudarConsent).toBe("If I am selected, I agree to share my name, email, CPF, state of birth, major, university, current term and expected graduation date with Fundação Estudar, for the Líderes Estudar selection process. Estudar will keep the data for up to 24 months. Optional.");
    expect(copy.pt.privacy.sections.purpose.body).toContain("Somente se você for selecionado e tiver marcado a opção separada e opcional da Fundação Estudar");
    expect(copy.en.privacy.sections.purpose.body).toContain("Only if you are selected and have selected the separate, optional Fundação Estudar checkbox");
    expect(copy.pt.privacy.sections.retention.body).toContain("apenas os dados dos participantes selecionados que deram consentimento");

    for (const term of ["nome", "e-mail", "CPF", "estado de nascimento", "curso", "faculdade", "período", "previsão de conclusão", "Líderes Estudar", "24 meses"]) {
      expect(copy.pt.apply.day1.estudarConsent).toContain(term);
      expect(copy.pt.privacy.sections.purpose.body + copy.pt.privacy.sections.retention.body).toContain(term);
    }
  });
});

describe("Day 1 new fields persistence", () => {
  it("stores normalized fields and consent timestamps in mock mode", async () => {
    const cpf = generatedTestCpf();
    const response = await POST(request({
      ...body,
      email: "mock-fields@example.com",
      cpf: maskCpf(cpf),
      github: "ana-exemplo",
      website: "ana.example.com",
      consentEstudar: true,
    }));
    expect(response.status).toBe(201);
    expect(await response.text()).not.toContain(cpf);

    const second = await POST(request({ ...body, email: "mock-no-consent@example.com", consentSponsors: true }));
    expect(second.status).toBe(201);

    const store = globalThis as typeof globalThis & {
      __htpDay1Memory?: { records: Record<string, unknown>[] };
    };
    expect(getDay1Repository()).toBe(store.__htpDay1Memory);
    const records = store.__htpDay1Memory!.records;
    expect(records.find((r) => r.email === "mock-fields@example.com")).toMatchObject({
      cpf,
      birthState: "PB",
      currentPeriod: "5",
      expectedGraduation: "2028-12",
      github: "https://github.com/ana-exemplo",
      website: "https://ana.example.com",
      consentSponsors: false,
      consentEstudar: true,
      consentEstudarAt: expect.any(Date),
    });
    expect(records.find((r) => r.email === "mock-no-consent@example.com")).toMatchObject({
      consentSponsors: true,
      consentEstudar: false,
      consentEstudarAt: null,
    });
  });

  it("writes the new columns to the database", async () => {
    vi.stubEnv("NEXT_PUBLIC_REGISTER_MOCK", "0");
    vi.stubEnv("DATABASE_URL", "postgres://test");
    const response = await POST(request({ ...body, consentEstudar: true, github: "ana-exemplo", website: "https://ana.example.com" }));
    expect(response.status).toBe(201);
    const query = mocks.queries[0];
    const columns = /insert into day1_registrations \(([\s\S]*?)\)/.exec(query.sql)![1].split(",").map((c) => c.trim());
    expect(columns).toHaveLength(query.values.length);
    const saved = Object.fromEntries(columns.map((c, i) => [c, query.values[i]]));
    expect(saved).toMatchObject({
      cpf: generatedTestCpf(),
      birth_state: "PB",
      current_period: "5",
      expected_graduation: "2028-12",
      github: "https://github.com/ana-exemplo",
      website: "https://ana.example.com",
      consent_sponsors: false,
      consent_estudar: true,
      consent_estudar_at: expect.any(String),
    });
  });

  it("stores a high school student with a null course and the school year", async () => {
    vi.stubEnv("NEXT_PUBLIC_REGISTER_MOCK", "0");
    vi.stubEnv("DATABASE_URL", "postgres://test");
    const response = await POST(request({
      ...body, level: "high_school", institution: "Escola Exemplo", course: "Rascunho antigo",
      currentPeriod: "3º ano", expectedGraduation: "12/2027",
    }));
    expect(response.status).toBe(201);
    const query = mocks.queries[0];
    const columns = /insert into day1_registrations \(([\s\S]*?)\)/.exec(query.sql)![1].split(",").map((c) => c.trim());
    const saved = Object.fromEntries(columns.map((c, i) => [c, query.values[i]]));
    expect(saved).toMatchObject({
      education_level: "high_school", institution: "Escola Exemplo", course: null,
      current_period: "3º ano", expected_graduation: "2027-12",
    });

    mocks.queries.length = 0;
    const invalid = await POST(request({ ...body, level: "high_school", currentPeriod: "5º período" }));
    expect(invalid.status).toBe(400);
    expect(mocks.queries).toHaveLength(0);
  });

  it("rejects invalid CPF without saving it", async () => {
    const response = await POST(request({ ...body, cpf: "1".repeat(11) }));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ issues: { cpf: "invalid_cpf" } });
    expect(mocks.queries).toHaveLength(0);
  });

  it("does not log personal data when the database fails", async () => {
    const cpf = generatedTestCpf();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const repository = getDay1Repository();
    vi.spyOn(repository, "insert").mockRejectedValueOnce(
      Object.assign(new Error("failed row " + cpf), { code: "23514", detail: cpf }),
    );
    const response = await POST(request(body));
    expect(response.status).toBe(500);
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain(cpf);
    expect(await response.text()).not.toContain(cpf);
  });
});
