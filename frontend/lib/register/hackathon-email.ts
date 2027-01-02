import { siteConfig } from "@/content/site";

import type { HackathonRole } from "./hackathon-schema";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Confirmation email for Day 2 hackathon registrations.
 * Sent through the existing Resend provider when configured; never required for
 * the flow to succeed.
 */
export function buildHackathonConfirmationEmail({
  name,
  role,
  teamName,
  teamCode,
  locale,
}: {
  name: string;
  role: HackathonRole;
  teamName?: string;
  teamCode?: string;
  locale: "pt" | "en";
}) {
  const firstName = name.trim().split(/\s+/)[0] || name.trim();
  const teamUrl = new URL("/register/team", siteConfig.url + "/").toString();
  const day1Url = new URL("/register/day1", siteConfig.url + "/").toString();

  if (locale === "en") {
    const roleParagraph =
      role === "leader" && teamCode
        ? `Your team "${teamName ?? ""}" was created. Share the code ${teamCode} with up to 3 teammates so they can join at ${teamUrl} (choose "Join a team"). Teams have 3 to 4 people.`
        : role === "member"
          ? `You joined team "${teamName ?? ""}"${teamCode ? " (" + teamCode + ")" : ""}.`
          : "You registered solo. Our team will group solo applicants into teams before selection.";

    const paragraphs = [
      `Hi ${firstName},`,
      "We received your registration for the Hack The Path 2027 hackathon (Day 2, February 21, 2027).",
      roleParagraph,
      "Submitting your registration does not confirm selection. We will send the result to your email near the end of registrations.",
      `Want to join Day 1 (open day) too? Day 1 has its own form: ${day1Url}`,
    ];
    return {
      subject:
        role === "leader" && teamCode
          ? `Hack The Path 2027 — Team code ${teamCode}`
          : "Hack The Path 2027 — We received your hackathon registration",
      text: [...paragraphs, "Best,\nHack The Path Team"].join("\n\n"),
      html:
        paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("") +
        "<p>Best,<br>Hack The Path Team</p>",
    };
  }

  const roleParagraph =
    role === "leader" && teamCode
      ? `Sua equipe "${teamName ?? ""}" foi criada. Compartilhe o código ${teamCode} com até 3 colegas para entrarem em ${teamUrl} (opção "Entrar numa equipe"). As equipes têm de 3 a 4 pessoas.`
      : role === "member"
        ? `Você entrou na equipe "${teamName ?? ""}"${teamCode ? " (" + teamCode + ")" : ""}.`
        : "Você se inscreveu sem equipe. A organização vai montar os times com quem se inscreveu sozinho.";

  const paragraphs = [
    `Oi, ${firstName},`,
    "Recebemos sua inscrição para o hackathon do Hack The Path 2027 (Dia 2, 21 de fevereiro de 2027).",
    roleParagraph,
    "Enviar a inscrição não confirma sua seleção para o hackathon. Vamos mandar o resultado para o seu e-mail perto do fim das inscrições.",
    `Ainda não se inscreveu no Dia 1 (dia aberto)? O Dia 1 tem inscrição própria: ${day1Url}`,
  ];

  return {
    subject:
      role === "leader" && teamCode
        ? `Hack The Path 2027 — Código da equipe ${teamCode}`
        : "Hack The Path 2027 — Recebemos sua inscrição no hackathon",
    text: [...paragraphs, "Abraços,\nEquipe Hack The Path"].join("\n\n"),
    html:
      paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("") +
      "<p>Abraços,<br>Equipe Hack The Path</p>",
  };
}
