import { getHackathonRepository } from "./hackathon-repository";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { POST as registerPost } from "@/app/api/register/hackathon/route";
import { GET as teamLookupGet } from "@/app/api/register/hackathon/team/route";
import { POST as resendPost } from "@/app/api/register/hackathon/resend/route";
import { generatedStudentFields, generatedTestCpf } from "@/lib/register/day1-test-data";

import type { EmailProvider } from "./day1-email";
import { generateTeamCode, isValidTeamCode, normalizeTeamCode, TEAM_CODE_REGEX } from "./hackathon-code";
import { buildHackathonConfirmationEmail } from "./hackathon-email";
import { buildHackathonCsvs } from "./hackathon-export";
import { buildHackathonFallbackEmail, parseHackathonFallbackRecords, type HackathonFallbackRecord } from "./hackathon-fallback";
import { createMemoryHackathonRepository } from "./hackathon-repository";
import { clearHackathonResendIpBuckets } from "./hackathon-resend";
import { hackathonIssuesOf, hackathonSchema, isAllowedVideoUrl } from "./hackathon-schema";
import { registerHackathon } from "./hackathon-service";

function validPerson(overrides: Record<string, unknown> = {}) {
  return {
    role: "solo",
    name: "Ana Lima",
    birthDate: "2003-05-14",
    email: "ana@example.com",
    phone: "83999990000",
    city: "João Pessoa",
    state: "PB",
    ...generatedStudentFields,
    level: "undergrad",
    institution: "UFPB",
    course: "Ciência da Computação",
    shirt: "m",
    github: "analima",
    linkedin: "linkedin.com/in/analima",
    website: "analima.dev",
    achievement1: "Medalha na OBI. ".repeat(25),
    achievement2: "Liderei um projeto de extensão com 200 estudantes. ".repeat(8),
    topProject: "Plataforma de monitoria aberta para calouros de computação. ".repeat(8),
    topProjectLink: "https://github.com/analima/monitoria",
    consent: true,
    consentSponsors: false,
    consentEstudar: false,
    locale: "pt",
    ...overrides,
  };
}

function postJson(url: string, body: unknown) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Hackathon team code generation", () => {
  it("generates HTP-XXXX codes without confusable characters 0/O/1/I", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const code = generateTeamCode();
      expect(code).toMatch(TEAM_CODE_REGEX);
      expect(code).not.toMatch(/[0O1I]/);
      seen.add(code);
    }
    expect(seen.size).toBeGreaterThan(190);
  });

  it("normalizes user input into HTP-XXXX", () => {
    expect(normalizeTeamCode("htp-ab23")).toBe("HTP-AB23");
    expect(normalizeTeamCode("ab23")).toBe("HTP-AB23");
    expect(normalizeTeamCode("HTP AB23")).toBe("HTP-AB23");
    expect(isValidTeamCode("ab23")).toBe(true);
    expect(isValidTeamCode("HTP-0O1I")).toBe(false);
  });
});

describe("Hackathon schema validation", () => {
  it("accepts registrations without a personal pitch and discards a legacy pitch", () => {
    for (const mode of ["leader", "member", "solo"]) {
      const data = validPerson({ role: mode, videoUrl: "https://youtu.be/dQw4w9WgXcQ", teamCode: "HTP-ABCD" });
      expect(hackathonIssuesOf(data)).toBeNull();
      expect(hackathonSchema.parse({ ...data, pitch: "Texto antigo" })).not.toHaveProperty("pitch");
    }
  });

  it("accepts only supported YouTube video URLs and stores the canonical URL", () => {
    const valid = [
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtube.com/shorts/dQw4w9WgXcQ?feature=share",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10",
      "youtu.be/dQw4w9WgXcQ",
      "  http://youtube.com/watch?list=PL123&v=dQw4w9WgXcQ#t=5  ",
      "https://youtu.be/dQw4w9WgXcQ?si=tracking"
    ];
    const invalid = [
      "https://drive.google.com/file/d/123abc/view",
      "https://www.loom.com/share/abcdef123456",
      "https://vimeo.com/123456",
      "https://youtube.com/",
      "https://youtube.com/watch",
      "https://youtube.com/watch?v=short",
      "https://youtube.com/watch?v=dQw4w9WgXcQ&v=abcdefghijk",
      "https://youtube.com/embed/dQw4w9WgXcQ",
      "https://youtube.com/playlist?list=dQw4w9WgXcQ",
      "https://youtube.com/@canal",
      "https://notyoutube.com/watch?v=dQw4w9WgXcQ",
      "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ",
      "https://evil.com/youtu.be/dQw4w9WgXcQ",
      "https://user@youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtube.com:8443/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ/extra",
      "javascript:alert(1)"
    ];
    for (const videoUrl of valid) {
      expect(isAllowedVideoUrl(videoUrl), videoUrl).toBe(true);
      expect(hackathonSchema.parse(validPerson({ role: "leader", videoUrl })).videoUrl).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    }
    for (const videoUrl of invalid) {
      expect(isAllowedVideoUrl(videoUrl), videoUrl).toBe(false);
      expect(hackathonIssuesOf(validPerson({ role: "leader", videoUrl }))?.videoUrl, videoUrl).toBe("invalid_video_url");
    }
  });

  it("requires two separate achievements in every registration mode", () => {
    for (const mode of ["leader", "member", "solo"]) {
      const base = { role: mode, videoUrl: "https://youtu.be/dQw4w9WgXcQ", teamCode: "HTP-ABCD" };
      expect(hackathonIssuesOf(validPerson({ ...base, achievement1: "" }))).toEqual({ achievement1: "required" });
      expect(hackathonIssuesOf(validPerson({ ...base, achievement2: "   " }))).toEqual({ achievement2: "required" });
      expect(hackathonIssuesOf(validPerson({ ...base, achievement1: "curto" }))).toEqual({ achievement1: "too_short" });
      expect(hackathonIssuesOf(validPerson({ ...base, topProject: "x".repeat(399) }))).toEqual({ topProject: "too_short" });
    }
  });

  it("cuts answers past the maximum instead of rejecting them", () => {
    const parsed = hackathonSchema.parse(
      validPerson({ role: "solo", achievement1: "a".repeat(1200), topProject: "p".repeat(1700) }),
    );
    expect(parsed.achievement1).toHaveLength(1000);
    expect(parsed.topProject).toHaveLength(1500);
  });

  it("requires videoUrl for leader, teamCode for member, and neither for solo", () => {
    const leaderErr = hackathonIssuesOf(validPerson({ role: "leader" }));
    expect(leaderErr).toEqual({ videoUrl: "required" });
    const legacy = hackathonSchema.parse(validPerson({ role: "leader", teamName: "Nome antigo", videoUrl: "https://youtu.be/dQw4w9WgXcQ" }));
    expect(legacy).not.toHaveProperty("teamName");

    const memberErr = hackathonIssuesOf(validPerson({ role: "member" }));
    expect(memberErr?.teamCode).toBe("required");

    expect(hackathonIssuesOf(validPerson({ role: "solo" }))).toBeNull();
  });

  it("adapts education fields for high school in every registration mode", () => {
    for (const mode of ["leader", "member", "solo"]) {
      const parsed = hackathonSchema.parse(validPerson({
        role: mode,
        videoUrl: "https://youtu.be/demo1234567",
        teamCode: "HTP-ABCD",
        level: "high_school",
        institution: "Escola Exemplo",
        course: undefined,
        currentPeriod: "2º ano",
        expectedGraduation: "12/2027",
      }));
      expect(parsed).toMatchObject({ institution: "Escola Exemplo", currentPeriod: "2º ano", expectedGraduation: "2027-12" });
      expect(parsed.course).toBeUndefined();
    }
    expect(hackathonSchema.parse(validPerson({ level: "high_school", course: "Antigo", currentPeriod: "1º ano" })).course).toBeUndefined();
    expect(hackathonIssuesOf(validPerson({ level: "high_school", currentPeriod: "" }))).toEqual({ currentPeriod: "required" });
    expect(hackathonIssuesOf(validPerson({ level: "high_school", currentPeriod: "5" }))).toEqual({ currentPeriod: "invalid" });
    expect(hackathonIssuesOf(validPerson({ level: "high_school", currentPeriod: "3º ano", expectedGraduation: "2027" }))).toEqual({
      expectedGraduation: "invalid_month",
    });
    for (const level of ["technical", "undergrad", "graduate"]) {
      expect(hackathonIssuesOf(validPerson({ level, course: "" }))).toEqual({ course: "required" });
      expect(hackathonSchema.parse(validPerson({ level, currentPeriod: "5" }))).toMatchObject({
        course: "Ciência da Computação", currentPeriod: "5",
      });
    }
  });

  it("rejects invalid CPF and birthDate", () => {
    expect(hackathonIssuesOf(validPerson({ cpf: "111.111.111-11" }))?.cpf).toBe("invalid_cpf");
    expect(hackathonIssuesOf(validPerson({ birthDate: "2025-01-01" }))?.birthDate).toBe("invalid_date");
  });
});

describe("Hackathon end-to-end mock flow", () => {
  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_REGISTER_MOCK", "1");
    vi.stubEnv("DAY1_REGISTRATION_CLOSES_AT", "");
    vi.stubEnv("HACKATHON_REGISTRATION_CLOSES_AT", "");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-10T12:00:00-03:00"));
    delete (globalThis as Record<string, unknown>).__htpHackathonMemory;
    clearHackathonResendIpBuckets();
  });

  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    delete (globalThis as Record<string, unknown>).__htpHackathonMemory;
  });

  it("simulates a full team (leader + 3 members), rejects 5th person, handles duplicate and solo", async () => {
    const subLeader = "11111111-1111-4111-8111-111111111111";
    // 1. Leader creates team
    const leaderRes = await registerPost(
      postJson(
        "http://localhost/api/register/hackathon",
        validPerson({
          role: "leader",
          name: "Ana Lider",
          email: "ana.lider@example.com",
          videoUrl: "https://youtu.be/demo1234567",
          submissionId: subLeader,
        }),
      ),
    );
    expect(leaderRes.status).toBe(201);
    const leaderBody = (await leaderRes.json()) as { ok: boolean; teamCode: string; leaderFirstName: string; requestId: string };
    expect(leaderBody.ok).toBe(true);
    expect(leaderBody.teamCode).toMatch(TEAM_CODE_REGEX);
    expect(leaderBody.leaderFirstName).toBe("Ana");
    expect(leaderBody).not.toHaveProperty("teamName");
    const teamCode = leaderBody.teamCode;

    // 1b. Idempotent replay with same submissionId returns same teamCode
    const replayRes = await registerPost(
      postJson(
        "http://localhost/api/register/hackathon",
        validPerson({
          role: "leader",
          name: "Ana Lider",
          email: "ana.lider@example.com",
          videoUrl: "https://youtu.be/demo1234567",
          submissionId: subLeader,
        }),
      ),
    );
    expect(replayRes.status).toBe(201);
    expect((await replayRes.json()).teamCode).toBe(teamCode);

    // 2. Team lookup shows leader and member first names
    const lookupRes = await teamLookupGet(
      new Request("http://localhost/api/register/hackathon/team?code=" + teamCode),
    );
    expect(lookupRes.status).toBe(200);
    const lookupBody = (await lookupRes.json()) as { team: { leaderFirstName: string; memberFirstNames: string[]; memberCount: number } };
    expect(lookupBody.team.leaderFirstName).toBe("Ana");
    expect(lookupBody.team).not.toHaveProperty("name");
    expect(lookupBody.team.memberFirstNames).toEqual(["Ana"]);
    expect(lookupBody.team.memberCount).toBe(1);

    // 3. Three members join (total 4)
    const members = [
      { name: "Bruno Silva", email: "bruno@example.com", cpf: generatedTestCpf("234567891") },
      { name: "Carla Souza", email: "carla@example.com", cpf: generatedTestCpf("345678912") },
      { name: "Diego Alves", email: "diego@example.com", cpf: generatedTestCpf("456789123") },
    ];
    for (const m of members) {
      const res = await registerPost(
        postJson(
          "http://localhost/api/register/hackathon",
          validPerson({ role: "member", teamCode, ...m }),
        ),
      );
      expect(res.status).toBe(201);
    }

    // 4. Lookup now rejects as team_full (409)
    const fullLookup = await teamLookupGet(
      new Request("http://localhost/api/register/hackathon/team?code=" + teamCode),
    );
    expect(fullLookup.status).toBe(409);
    expect((await fullLookup.json()).error).toBe("team_full");

    // 5. 5th person submit is rejected with 409 team_full
    const fifthRes = await registerPost(
      postJson(
        "http://localhost/api/register/hackathon",
        validPerson({
          role: "member",
          teamCode,
          name: "Eva Costa",
          email: "eva@example.com",
          cpf: generatedTestCpf("567891234"),
        }),
      ),
    );
    expect(fifthRes.status).toBe(409);
    expect((await fifthRes.json()).error).toBe("team_full");

    // 6. Duplicate email across hackathon registrations returns 200 duplicate: true
    const dupRes = await registerPost(
      postJson(
        "http://localhost/api/register/hackathon",
        validPerson({ role: "solo", name: "Bruno Silva", email: "BRUNO@example.com" }),
      ),
    );
    expect(dupRes.status).toBe(200);
    expect((await dupRes.json()).duplicate).toBe(true);

    // 7. Solo registration succeeds without video
    const soloRes = await registerPost(
      postJson(
        "http://localhost/api/register/hackathon",
        validPerson({
          role: "solo",
          name: "Fernanda Solo",
          email: "fernanda@example.com",
          cpf: generatedTestCpf("678912345"),
        }),
      ),
    );
    expect(soloRes.status).toBe(201);
    expect((await soloRes.json()).role).toBe("solo");

    // 8. Resend returns generic message
    const resendRes = await resendPost(
      postJson("http://localhost/api/register/hackathon/resend", { email: "ana.lider@example.com", locale: "pt" }),
    );
    expect(resendRes.status).toBe(200);
    expect((await resendRes.json()).ok).toBe(true);

    // 9. Rejects when closed
    vi.setSystemTime(new Date("2027-01-19T00:00:00-03:00"));
    const closedRes = await registerPost(
      postJson("http://localhost/api/register/hackathon", validPerson({ email: "late@example.com" })),
    );
    expect(closedRes.status).toBe(410);
    expect((await closedRes.json()).error).toBe("closed");
    vi.setSystemTime(new Date("2027-01-10T12:00:00-03:00"));
  });

  it("uses fallback when DB is down and preserves role & teamCode, and email failure never breaks registration", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const brokenEmail: EmailProvider = {
      name: "broken",
      async send() {
        throw new Error("smtp down");
      },
    };
    const repo = createMemoryHackathonRepository();
    const okRes = await registerHackathon(
      hackathonSchema.parse(validPerson({ email: "emailfail@example.com" })),
      {},
      { repository: repo, email: brokenEmail },
    );
    expect(okRes).toMatchObject({ ok: true, duplicate: false });
    expect(repo.registrations).toHaveLength(1);

    const downRepo = createMemoryHackathonRepository();
    downRepo.insertMember = async () => {
      throw Object.assign(new Error("fetch failed"), { code: "ECONNREFUSED" });
    };
    const saved: HackathonFallbackRecord[] = [];
    const fbRes = await registerHackathon(
      hackathonSchema.parse(validPerson({ role: "member", teamCode: "HTP-ABCD", email: "fb@example.com" })),
      {},
      {
        repository: downRepo,
        retry: { sleep: async () => {}, baseDelayMs: 1, attempts: 2 },
        saveFallback: async (record) => {
          saved.push(record);
          return { saved: true, via: "email" };
        },
      },
    );
    expect(fbRes).toMatchObject({ ok: true, fallback: true });
    expect(saved[0].data.role).toBe("member");
    expect(saved[0].data.teamCode).toBe("HTP-ABCD");

    const fbEmail = buildHackathonFallbackEmail(saved[0]);
    expect(fbEmail.text).toContain("HTP-ABCD");
    const [parsed] = parseHackathonFallbackRecords(fbEmail.text);
    expect(parsed.data.teamCode).toBe("HTP-ABCD");
  });
});

describe("Hackathon CSV export", () => {
  it("flags teams below 3 members and omits CPF unless --with-cpf is set", async () => {
    const repo = createMemoryHackathonRepository();
    await registerHackathon(
      hackathonSchema.parse(
        validPerson({
          role: "leader",
          name: "Ana Lider",
          email: "a@example.com",
          videoUrl: "https://youtu.be/abc12345678",
        }),
      ),
      {},
      { repository: repo, codeGenerator: () => "HTP-ABCD" },
    );
    await registerHackathon(
      hackathonSchema.parse(
        validPerson({
          role: "member",
          name: "Bruno Membro",
          email: "b@example.com",
          teamCode: "HTP-ABCD",
        }),
      ),
      {},
      { repository: repo },
    );
    await registerHackathon(
      hackathonSchema.parse(validPerson({ role: "solo", name: "Carla Solo", email: "c@example.com" })),
      {},
      { repository: repo },
    );

    const { teams, registrations } = await repo.exportAll();
    const withoutCpf = buildHackathonCsvs(teams, registrations, { withCpf: false });
    expect(withoutCpf.summary).toEqual({
      totalTeams: 1,
      completeTeams: 0,
      incompleteTeams: 1,
      totalSolos: 1,
      totalRegistrations: 3,
    });
    expect(teams[0]).not.toHaveProperty("name");
    expect(withoutCpf.teamsCsv).toContain("HTP-ABCD,https://www.youtube.com/watch?v=abc12345678,");
    expect(withoutCpf.teamsCsv.split("\r\n")[0]).not.toMatch(/(^|,)name(,|$)/);
    expect(withoutCpf.registrationsCsv).not.toContain("team_name");
    for (const content of [withoutCpf.registrationsCsv, withoutCpf.solosCsv]) {
      expect(content).toContain(",achievement_1,achievement_2,top_project,");
      expect(content.split("\r\n")[0].split(",")).not.toContain("pitch");
      expect(content).toContain(",Medalha na OBI. Medalha na OBI.");
      expect(content).toContain("estudantes.,Plataforma de monitoria");
    }
    expect(withoutCpf.teamsCsv).toContain("2 de 4");
    expect(withoutCpf.teamsCsv).toContain("incompleta (< 3),sim");
    expect(withoutCpf.registrationsCsv).not.toContain(",cpf,");
    expect(withoutCpf.registrationsCsv).not.toContain(generatedStudentFields.cpf);
    expect(withoutCpf.solosCsv).toContain("Carla Solo");
    expect(withoutCpf.solosCsv).not.toContain("Ana Lider");

    const withCpf = buildHackathonCsvs(teams, registrations, { withCpf: true });
    expect(withCpf.registrationsCsv).toContain(",cpf,");
    expect(withCpf.registrationsCsv).toContain(generatedStudentFields.cpf);
  });
});

describe("Hackathon high school persistence and export", () => {
  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_REGISTER_MOCK", "1");
    vi.stubEnv("HACKATHON_REGISTRATION_CLOSES_AT", "2030-01-01");
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it("saves a null course and exports the school year", async () => {
    const repository = getHackathonRepository();
    const valid = validPerson({
      email: "ensino.medio@example.com",
      level: "high_school",
      institution: "Escola Exemplo",
      course: "Curso antigo",
      currentPeriod: "3º ano",
      expectedGraduation: "12/2027",
      consentEstudar: true,
    });
    const response = await registerPost(postJson("http://localhost/api/register/hackathon", valid));
    expect(response.status).toBe(201);

    const invalid = await registerPost(postJson("http://localhost/api/register/hackathon", {
      ...valid, email: "ensino.medio.invalido@example.com", currentPeriod: "5º período",
    }));
    expect(invalid.status).toBe(400);

    const { teams, registrations } = await repository.exportAll();
    const row = registrations.find((r) => r.email === "ensino.medio@example.com")!;
    expect(row).toMatchObject({ course: null, currentPeriod: "3º ano", expectedGraduation: "2027-12" });
    const csv = buildHackathonCsvs(teams, [{ ...row, course: "Valor antigo" }]);
    for (const content of [csv.solosCsv, csv.registrationsCsv]) {
      expect(content).toContain("high_school,Escola Exemplo,,3º ano,2027-12,");
      expect(content).not.toContain("Valor antigo");
    }
  });
});

describe("Hackathon confirmation emails", () => {
  it("identifies teams by code for leaders and by the leader's first name for members", () => {
    const leader = buildHackathonConfirmationEmail({ name: "Ana Lider", role: "leader", teamCode: "HTP-ABCD", leaderFirstName: "Ana", locale: "pt" });
    expect(leader.text).toContain("HTP-ABCD");
    expect(leader.text).not.toContain('equipe "');
    const member = buildHackathonConfirmationEmail({ name: "Bruno Membro", role: "member", teamCode: "HTP-ABCD", leaderFirstName: "Ana", locale: "pt" });
    expect(member.text).toContain("Você entrou na equipe de Ana");
    const memberEn = buildHackathonConfirmationEmail({ name: "Bruno Membro", role: "member", teamCode: "HTP-ABCD", leaderFirstName: "Ana", locale: "en" });
    expect(memberEn.text).toContain("You joined Ana’s team");
  });
});
