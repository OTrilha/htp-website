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
    expect(email.text).toContain("depois do resultado do hackathon, por volta de 21/01");
    expect(email.attachments?.[0].filename).toBe("hack-the-path-dia-1.ics");
  });
});
