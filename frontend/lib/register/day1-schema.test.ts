import { describe, expect, it } from "vitest";

import { generatedStudentFields } from "@/lib/register/day1-test-data";

import { day1IssuesOf, day1Schema } from "@/lib/register/day1-schema";

const valid = {
  name: "Ana Lima",
  email: "  Ana@Email.com ",
  phone: "(83) 99999-0000",
  city: "João Pessoa",
  ...generatedStudentFields,
  state: "PB",
  level: "undergrad",
  institution: "UFPB",
  course: "Ciência da Computação",
  linkedin: "",
  consent: true,
  locale: "pt",
};

describe("day1Schema", () => {
  it("accepts a complete registration and lowercases the email", () => {
    const parsed = day1Schema.parse(valid);
    expect(parsed.email).toBe("ana@email.com");
    expect(parsed.consentSponsors).toBe(false);
    expect(parsed.linkedin).toBeUndefined();
  });

  it("requires the privacy consent", () => {
    expect(day1IssuesOf({ ...valid, consent: undefined })).toEqual({ consent: "must_accept" });
  });

  it("keeps the sponsors consent optional and reads checkbox values", () => {
    expect(day1Schema.parse({ ...valid, consentSponsors: "on" }).consentSponsors).toBe(true);
    expect(day1Schema.parse({ ...valid, consentSponsors: undefined }).consentSponsors).toBe(false);
  });

  it("asks for first and last name", () => {
    expect(day1IssuesOf({ ...valid, name: "Ana" })).toEqual({ name: "full_name" });
  });

  it("requires a valid UF", () => {
    expect(day1IssuesOf({ ...valid, state: "" })).toEqual({ state: "required" });
    expect(day1IssuesOf({ ...valid, state: "XX" })).toEqual({ state: "required" });
  });

  it("requires institution and course from students, but not from graduates", () => {
    expect(day1IssuesOf({ ...valid, institution: "", course: "" })).toEqual({
      institution: "required",
      course: "required",
    });
    expect(day1IssuesOf({ ...valid, level: "graduated", institution: "", course: "" })).toBeNull();
  });

  it("accepts a LinkedIn link with or without https, and rejects other sites", () => {
    expect(day1Schema.parse({ ...valid, linkedin: "linkedin.com/in/ana" }).linkedin).toBe(
      "https://linkedin.com/in/ana",
    );
    expect(day1Schema.parse({ ...valid, linkedin: "https://br.linkedin.com/in/ana" }).linkedin).toBe(
      "https://br.linkedin.com/in/ana",
    );
    expect(day1IssuesOf({ ...valid, linkedin: "https://example.com/ana" })).toEqual({
      linkedin: "invalid_linkedin",
    });
  });

  it("rejects a bad phone or email", () => {
    expect(day1IssuesOf({ ...valid, phone: "123" })).toEqual({ phone: "invalid_phone" });
    expect(day1IssuesOf({ ...valid, email: "ana" })).toEqual({ email: "invalid_email" });
  });
});
