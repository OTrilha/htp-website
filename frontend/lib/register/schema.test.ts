import { describe, expect, it } from "vitest";

import { ageOn, applicationSchema, issuesOf, submitTeamSchema, teamSchema } from "@/lib/register/schema";

const team = {
  leaderName: "Ana Lima",
  leaderEmail: "Ana@Email.com",
  consent: true,
  locale: "pt",
};

const application = {
  teamCode: "abc123",
  name: "Ana Lima",
  birthDate: "2000-05-10",
  email: " Ana@Email.com ",
  phone: "(83) 99999-0000",
  institution: "UFPB",
  course: "Ciência da Computação",
  level: "undergrad",
  shirt: "m",
  github: "",
  about: "Sou dev.",
  fiveYears: "Fundadora.",
  proudest: "Um app.",
  whyHtp: "Quero construir.",
  area: "engineering",
  building: "no",
  consent: true,
  locale: "pt",
};

describe("ageOn", () => {
  it("counts a birthday only once it has passed", () => {
    expect(ageOn("2009-02-20")).toBe(18);
    expect(ageOn("2009-02-21")).toBe(17);
    expect(ageOn("2008-12-31")).toBe(18);
  });
});

describe("teamSchema", () => {
  it("needs only the leader, and normalises the email", () => {
    expect(teamSchema.parse(team).leaderEmail).toBe("ana@email.com");
    expect(issuesOf(teamSchema, { ...team, leaderName: " " })).toEqual({ leaderName: "required" });
  });
});

describe("submitTeamSchema", () => {
  it("requires a YouTube video link", () => {
    expect(issuesOf(submitTeamSchema, { video: "" })).toEqual({ video: "required" });
    expect(issuesOf(submitTeamSchema, { video: "https://youtu.be/x" })).toBeNull();
    expect(issuesOf(submitTeamSchema, { video: "https://www.youtube.com/watch?v=x" })).toBeNull();
    expect(issuesOf(submitTeamSchema, { video: "https://m.youtube.com/shorts/x" })).toBeNull();
    expect(issuesOf(submitTeamSchema, { video: "https://drive.google.com/file/x" })).toEqual({ video: "invalid_youtube" });
    expect(issuesOf(submitTeamSchema, { video: "https://notyoutube.com/x" })).toEqual({ video: "invalid_youtube" });
  });
});

describe("applicationSchema", () => {
  it("accepts a complete application and treats empty links as none", () => {
    const parsed = applicationSchema.parse(application);
    expect(parsed.email).toBe("ana@email.com");
    expect(parsed.github).toBeUndefined();
  });

  it("rejects anyone under 18 on the first day", () => {
    expect(issuesOf(applicationSchema, { ...application, birthDate: "2009-03-01" })).toEqual({ birthDate: "under_age" });
  });

  it("rejects a phone without enough digits", () => {
    expect(issuesOf(applicationSchema, { ...application, phone: "1234" })).toEqual({ phone: "invalid_phone" });
  });

  it("asks about the product and funding only for those building something", () => {
    expect(issuesOf(applicationSchema, { ...application, building: "yes" })).toEqual({
      product: "required",
      funding: "required",
    });
    expect(issuesOf(applicationSchema, { ...application, building: "yes", product: "x", funding: "y" })).toBeNull();
  });

  it("still asks the follow-ups while a later step is unfilled", () => {
    expect(issuesOf(applicationSchema, { ...application, building: "yes", consent: undefined })).toEqual({
      product: "required",
      funding: "required",
      consent: "must_accept",
    });
  });

  it("asks which area when the answer is other", () => {
    expect(issuesOf(applicationSchema, { ...application, area: "other" })).toEqual({ areaOther: "required" });
  });

  it("reports unanswered choices and a missing consent as codes", () => {
    expect(issuesOf(applicationSchema, { ...application, level: undefined, shirt: "", consent: undefined })).toEqual({
      level: "required",
      shirt: "required",
      consent: "must_accept",
    });
  });
});
