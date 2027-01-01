import { describe, expect, it } from "vitest";

import { buildDay1ConfirmationEmail } from "@/lib/register/day1-email";
import { buildDay1Ics, escapeIcsText } from "@/lib/register/day1-ics";

describe("day 1 calendar invite", () => {
  it("describes 20/02/2027 at Palazzo Cristal Recepções, Cabedelo/PB", () => {
    const ics = buildDay1Ics({ now: new Date("2027-01-08T12:00:00Z") });
    expect(ics).toContain("DTSTART:20270220T110000Z");
    expect(ics).toContain("DTEND:20270220T220000Z");
    expect(ics).toContain("LOCATION:Palazzo Cristal Recepções\\, Cabedelo/PB");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });

  it("escapes commas and semicolons", () => {
    expect(escapeIcsText("a, b; c")).toBe("a\\, b\\; c");
  });

  it("says the registration was received and the seat is confirmed after the selection", () => {
    const email = buildDay1ConfirmationEmail({ name: "Ana Lima" });
    expect(email.text).toContain("Oi, Ana!");
    expect(email.text).toContain("Recebemos sua inscrição");
    expect(email.text).toContain("Isso ainda não garante sua vaga no Dia 1.");
    expect(email.text).toContain("O Dia 1 tem vagas limitadas. Quem for aprovado no hackathon tem vaga garantida. As demais vagas são confirmadas por ordem de inscrição, depois do resultado do hackathon (por volta de 21/01). Você vai receber um e-mail dizendo se sua vaga está confirmada ou se ficou na lista de espera.");
    expect(email.html).toContain("Isso ainda não garante sua vaga no Dia 1.");
    expect(email.text).not.toMatch(/\b(100|150)\b/);
    expect(email.attachments?.[0].content.replace(/\r\n /g, "")).toContain("não confirma sua vaga");

    const english = buildDay1ConfirmationEmail({ name: "Ana Lima", locale: "en" });
    expect(english.text).toContain("This does not guarantee your Day 1 spot yet.");
    expect(english.text).toContain("Day 1 has limited spots. People approved for the hackathon have a guaranteed spot. The remaining spots are confirmed in order of registration, after the hackathon result (around January 21). You will receive an email telling you whether your spot is confirmed or whether you are on the waitlist.");
    expect(email.attachments?.[0].filename).toBe("hack-the-path-dia-1.ics");
  });
});
