import { afterEach, describe, expect, it, vi } from "vitest";

import { copy } from "@/content/copy";
import { buildDay1ConfirmationEmail } from "@/lib/register/day1-email";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Day 1 to hackathon", () => {
  it("explains that the hackathon has its own team registration", () => {
    expect(copy.pt.apply.day1.hackathonCta).toEqual({
      heading: "Quer participar do hackathon no Dia 2?",
      body: "O hackathon tem inscrição própria, feita em equipe.",
      button: "Inscrever-se no hackathon",
    });
    expect(copy.en.apply.day1.hackathonCta.button).toBe("Register for the hackathon");
  });

  it("adds the hackathon registration link to the confirmation email in both languages", () => {
    for (const locale of ["pt", "en"] as const) {
      const email = buildDay1ConfirmationEmail({ name: "Ana Lima", locale });
      const cta = copy[locale].apply.day1.hackathonCta;
      const url = "https://www.hackthepath.com.br/register/team";
      expect(email.text).toContain(cta.heading);
      expect(email.text).toContain(cta.body);
      expect(email.text).toContain(cta.button + ": " + url);
      expect(email.html).toContain(cta.heading);
      expect(email.html).toContain(cta.body);
      expect(email.html).toContain('href="' + url + '"');
      expect(email.html).toContain(">" + cta.button + "</a>");
    }
  });

  it("builds the email link from the configured site URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://evento.example.com/");
    vi.resetModules();
    const { buildDay1ConfirmationEmail: build } = await import("@/lib/register/day1-email");
    const email = build({ name: "Ana Lima" });
    expect(email.text).toContain("https://evento.example.com/register/team");
    expect(email.html).toContain('href="https://evento.example.com/register/team"');
  });
});
