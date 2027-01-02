import { describe, expect, it } from "vitest";

import { copy } from "@/content/copy";

const pt = "Enviar a inscrição não confirma sua participação no Dia 1. Vamos mandar a confirmação para o seu e-mail perto do fim das inscrições.";
const en = "Submitting your registration does not confirm your participation in Day 1. We will send the confirmation to your email near the end of registration.";

describe("Day 1 copy", () => {
  it("says briefly in Portuguese that registering does not confirm participation", () => {
    const c = copy.pt.apply;
    expect(c.day1.intro).toBe(pt);
    expect(c.day1.success.title).toBe("Recebemos sua inscrição!");
    expect(c.day1.success.body).toBe(pt);
    expect(c.day1.duplicate.title).toBe("Já recebemos sua inscrição.");
    expect(c.day1.duplicate.body).toBe("Já recebemos uma inscrição com esse e-mail, não precisa enviar outra. " + pt);
    expect(c.tracks.open.body).toBe("Painéis, talks e stands de empresas.");
    expect(c.tracks.open.note).toBe("Enviar a inscrição não confirma sua participação no Dia 1.");
    expect(c.tracks.open.tag).toBe("Inscrever-se no Dia 1");
    expect(copy.pt.privacy.sections.purpose.body).toContain("entrar em contato por e-mail sobre sua participação");
  });

  it("gives the same message in English", () => {
    const c = copy.en.apply;
    expect(c.day1.intro).toBe(en);
    expect(c.day1.success.body).toBe(en);
    expect(c.day1.duplicate.body).toBe("We already received a registration with this email, so there is no need to send another. " + en);
    expect(c.tracks.open.note).toBe("Submitting your registration does not confirm your participation in Day 1.");
  });

  it("does not show the Day 1 selection rules to users", () => {
    for (const locale of ["pt", "en"] as const) {
      const all = JSON.stringify(copy[locale]);
      expect(all).not.toMatch(/vagas (são )?limitadas|limited spots|spots are limited|vaga garantida|guaranteed (Day 1 )?spot|ordem de inscrição|ordem das inscrições|order of registration|registration order|21\/01|January 21|resultado do hackathon|hackathon result/i);
      expect(JSON.stringify([copy[locale].apply, copy[locale].faq, copy[locale].privacy])).not.toMatch(/lista de espera|on the waitlist|waitlist notice/i);
    }
  });
});
