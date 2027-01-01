import { describe, expect, it } from "vitest";

import { copy } from "@/content/copy";

describe("Day 1 copy", () => {
  it("makes clear in Portuguese that registering does not confirm a seat", () => {
    const c = copy.pt.apply;
    for (const text of [c.day1.intro, c.day1.success.body, c.day1.duplicate.body]) {
      expect(text).toContain("O Dia 1 tem vagas limitadas. Quem for aprovado no hackathon tem vaga garantida. As demais vagas são confirmadas por ordem de inscrição, depois do resultado do hackathon (por volta de 21/01). Você vai receber um e-mail dizendo se sua vaga está confirmada ou se ficou na lista de espera.");
      expect(text).not.toMatch(/\b(100|150)\b/);
      expect(text.toLowerCase()).not.toContain("já está inscrito");
    }
    expect(c.day1.intro).toContain("ainda não garante sua vaga");
    expect(c.day1.success.title).toBe("Recebemos sua inscrição!");
    expect(c.day1.success.body).toContain("Isso ainda não garante sua vaga no Dia 1.");
    expect(c.day1.duplicate.title).toBe("Já recebemos sua inscrição.");
    expect(c.day1.duplicate.body).toContain("Sua vaga ainda não está confirmada.");
    expect(c.tracks.open.body).toContain("Vagas limitadas");
    expect(copy.pt.privacy.sections.purpose.body).toContain("se a vaga foi confirmada ou se a pessoa ficou na lista de espera");
  });

  it("gives the same explanation in English", () => {
    const c = copy.en.apply;
    for (const text of [c.day1.intro, c.day1.success.body, c.day1.duplicate.body]) {
      expect(text).toContain("Day 1 has limited spots. People approved for the hackathon have a guaranteed spot. The remaining spots are confirmed in order of registration, after the hackathon result (around January 21). You will receive an email telling you whether your spot is confirmed or whether you are on the waitlist.");
      expect(text).not.toMatch(/\b(100|150)\b/);
    }
    expect(c.tracks.open.body).toContain("Limited spots");
  });
});
