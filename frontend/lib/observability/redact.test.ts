import { describe, expect, it } from "vitest";

import { createLogger } from "./logger";
import { emailForLog, hashEmail, maskEmail, redact, redactText } from "./redact";
import { generatedTestCpf } from "@/lib/register/day1-test-data";

describe("log redaction", () => {
  const cpf = generatedTestCpf();

  it("masks an email, keeping only the first letter and the domain", () => {
    expect(maskEmail("Ana.Lima@Example.COM")).toBe("a***@example.com");
    expect(maskEmail("sem-arroba")).toBe("***");
  });

  it("hashes an email only when a salt is configured, and the hash is stable", () => {
    expect(hashEmail("ana@example.com", undefined)).toBeUndefined();
    const a = hashEmail("Ana@example.com", "salt");
    expect(a).toBe(hashEmail("ana@example.com ", "salt"));
    expect(a).toHaveLength(16);
    expect(a).not.toBe(hashEmail("ana@example.com", "other"));
    expect(a).not.toContain("ana");
  });

  it("returns only masked and hashed email fields", () => {
    const fields = emailForLog("ana@example.com");
    expect(fields.emailMasked).toBe("a***@example.com");
    expect(JSON.stringify(fields)).not.toContain("ana@example.com");
  });

  it("removes emails, CPFs and phones from free text", () => {
    const text = "failed for ana.lima@example.com cpf " + cpf + " phone +55 83 99999-0000";
    const safe = redactText(text);
    expect(safe).not.toContain("ana.lima@example.com");
    expect(safe).not.toContain(cpf);
    expect(safe).not.toContain("99999");
    expect(safe).toContain("a***@example.com");
  });

  it("drops sensitive keys and redacts nested strings", () => {
    const safe = redact({
      cpf,
      phone: "83999990000",
      email: "ana@example.com",
      name: "Ana Lima",
      nested: { detail: "row " + cpf },
      submissionId: "abc",
    }) as Record<string, unknown>;
    const json = JSON.stringify(safe);
    expect(json).not.toContain(cpf);
    expect(json).not.toContain("83999990000");
    expect(json).not.toContain("ana@example.com");
    expect(json).not.toContain("Ana Lima");
    expect(safe.submissionId).toBe("abc");
  });

  it("writes one JSON line with level and event, without personal data", () => {
    const lines: string[] = [];
    const original = console.error;
    console.error = (line: string) => lines.push(line);
    try {
      createLogger({ requestId: "req-12345678", route: "/api/register/day1" }).error("registration.db_error", {
        cpf,
        message: "duplicate key value " + cpf + " ana@example.com",
        errorCode: "23505",
      });
    } finally {
      console.error = original;
    }
    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0]);
    expect(parsed).toMatchObject({
      level: "error",
      event: "registration.db_error",
      requestId: "req-12345678",
      route: "/api/register/day1",
      errorCode: "23505",
    });
    expect(lines[0]).not.toContain(cpf);
    expect(lines[0]).not.toContain("ana@example.com");
  });

  it("keeps the request id intact even when it looks like a phone number", () => {
    const lines: string[] = [];
    const original = console.log;
    console.log = (line: string) => lines.push(line);
    try {
      createLogger({ requestId: "e104e158-911e-40b4-9f42-e1234567890d", route: "/api/register/day1" }).info(
        "registration.attempt",
      );
    } finally {
      console.log = original;
    }
    expect(JSON.parse(lines[0]).requestId).toBe("e104e158-911e-40b4-9f42-e1234567890d");
  });
});
