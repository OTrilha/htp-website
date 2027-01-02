import { describe, expect, it } from "vitest";

import { runDay1Approval } from "./day1-approval-run";
import { parseHackathonApproved } from "./day1-hackathon";
import { createMemoryDay1Repository, type Day1Row } from "./day1-repository";

function rows(n: number): Day1Row[] {
  return Array.from({ length: n }, (_, i) => ({
    id: "id-" + i,
    email: "p" + i + "@example.com",
    status: "pending" as const,
    createdAt: new Date(Date.UTC(2027, 0, 8, 12, i)),
    source: "register",
  }));
}

describe("parseHackathonApproved", () => {
  it("reads CSV with required and optional fields, quoted values and semicolons", () => {
    const csv =
      '\uFEFFemail,name,city,state,consent_privacy_version,consent_privacy_at\r\n' +
      ' ANA@Example.com ,"Lima, Ana",João Pessoa,pb,,\r\n' +
      'bia@example.com,"Bia ""B"" Souza",,,v1,2027-01-10T12:00:00-03:00\r\n';
    const people = parseHackathonApproved(csv, "aprovados.csv");
    expect(people).toHaveLength(2);
    expect(people[0]).toMatchObject({
      email: "ana@example.com",
      name: "Lima, Ana",
      city: "João Pessoa",
      state: "PB",
      consent_privacy_version: null,
      consent_privacy_at: null,
      consent_sponsors: false,
    });
    expect(people[1]).toMatchObject({
      name: 'Bia "B" Souza',
      consent_privacy_version: "v1",
      consent_privacy_at: "2027-01-10T15:00:00.000Z",
    });
    expect(parseHackathonApproved("email;nome\nana@example.com;Ana Lima\n", "a.csv")[0].name).toBe("Ana Lima");
  });

  it("reads JSON and removes duplicate emails", () => {
    const people = parseHackathonApproved(
      JSON.stringify([
        { email: "Ana@example.com", name: "Ana Lima", phone: "83999990000", cpf: "ignored" },
        { email: "ana@example.com", name: "Ana Lima" },
        { email: "bia@example.com", name: "Bia Souza", consent_sponsors: true },
      ]),
      "aprovados.json",
    );
    expect(people).toHaveLength(2);
    expect(people[0]).not.toHaveProperty("cpf");
    expect(people[1].consent_sponsors).toBe(true);
  });

  it("rejects missing names, invalid emails and incomplete consent", () => {
    expect(() => parseHackathonApproved('[{"email":"ana@example.com"}]', "a.json")).toThrow(/name/);
    expect(() => parseHackathonApproved("email,name\nnao-e-email,Ana\n", "a.csv")).toThrow(/email/);
    expect(() => parseHackathonApproved("ana@example.com\n", "a.csv")).toThrow(/cabeçalho/);
    expect(() =>
      parseHackathonApproved('[{"email":"ana@example.com","name":"Ana","consent_privacy_version":"v1"}]', "a.json"),
    ).toThrow(/consent/);
    expect(() => parseHackathonApproved("{}", "a.json")).toThrow(/lista/);
  });
});

describe("runDay1Approval", () => {
  const hackathon = parseHackathonApproved(
    JSON.stringify([
      { email: "P160@example.com", name: "Pessoa Existente" },
      { email: "novo@example.com", name: "Pessoa Nova" },
      { email: "p0@example.com", name: "Primeira Pessoa" },
    ]),
    "a.json",
  );

  it("only plans by default", async () => {
    const repository = createMemoryDay1Repository(rows(170));
    const before = await repository.list();
    const result = await runDay1Approval({ registrations: before, hackathon, repository });
    expect(result.applied).toBe(false);
    expect(result.newHackathon.map((p) => p.email)).toEqual(["novo@example.com"]);
    expect(await repository.list()).toEqual(before);
  });

  it("approves existing people and adds missing hackathon-approved people outside the 150 public seats", async () => {
    const repository = createMemoryDay1Repository(rows(170));
    const result = await runDay1Approval({
      registrations: await repository.list(),
      hackathon,
      repository,
      apply: true,
    });

    expect(result.plan.publicApproved).toHaveLength(150);
    const after = await repository.list();
    const byEmail = new Map(after.map((r) => [r.email, r]));
    expect(byEmail.get("p0@example.com")?.status).toBe("approved");
    expect(byEmail.get("p160@example.com")?.status).toBe("approved");
    expect(byEmail.get("novo@example.com")).toMatchObject({ status: "approved", source: "hackathon" });
    expect(repository.imported).toHaveLength(1);
    expect(repository.imported[0]).toMatchObject({
      name: "Pessoa Nova",
      consent_privacy_version: null,
      consent_privacy_at: null,
      consent_sponsors: false,
    });
    expect(byEmail.get("p150@example.com")?.status).toBe("approved");
    expect(byEmail.get("p151@example.com")?.status).toBe("waitlist");
    expect(after.filter((r) => r.status === "approved")).toHaveLength(153);

    // Running again does not duplicate anyone or change the public seats.
    const again = await runDay1Approval({ registrations: after, hackathon, repository, apply: true });
    expect(again.newHackathon).toHaveLength(0);
    expect(again.plan.publicApproved).toHaveLength(150);
    expect(await repository.list()).toHaveLength(171);
  });

  it("keeps previously imported hackathon rows out of the public seats on a rerun", async () => {
    const repository = createMemoryDay1Repository([
      { ...rows(1)[0], email: "imported@example.com", status: "approved", source: "hackathon" },
    ]);
    const result = await runDay1Approval({ registrations: await repository.list(), hackathon: [] });
    expect(result.plan.hackathonApproved).toHaveLength(1);
    expect(result.plan.publicApproved).toHaveLength(0);
  });
});
