import { buildDay1Ics } from "./day1-ics";

/**
 * Confirmation email for a Day 1 registration.
 *
 * The repo has no email provider wired up: RESEND_API_KEY, RESEND_FROM_EMAIL and
 * RESEND_WEBHOOK_SECRET are listed in .env.example, but no code sends email yet.
 * So sending sits behind EmailProvider. The Resend implementation below calls
 * the Resend HTTP API directly (no new dependency) and is only used when both
 * RESEND_API_KEY and RESEND_FROM_EMAIL are set. Otherwise the email is skipped
 * and the registration still succeeds.
 *
 * TODO(email): confirm the sender domain in Resend and set RESEND_API_KEY and
 * RESEND_FROM_EMAIL in Vercel before 08/01. Until then, no confirmation is sent.
 */

export type EmailAttachment = {
  filename: string;
  content: string; // plain text; encoded as base64 before sending
  contentType: string;
};

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: EmailAttachment[];
};

export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<void>;
}

export const noopEmailProvider: EmailProvider = {
  name: "none",
  async send() {},
};

export function createResendProvider(apiKey: string, from: string): EmailProvider {
  return {
    name: "resend",
    async send(message) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
          attachments: message.attachments?.map((attachment) => ({
            filename: attachment.filename,
            content: Buffer.from(attachment.content, "utf8").toString("base64"),
            content_type: attachment.contentType,
          })),
        }),
      });
      if (!response.ok) {
        throw new Error(`Resend responded ${response.status}`);
      }
    },
  };
}

export function getEmailProvider(): EmailProvider {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (apiKey && from) return createResendProvider(apiKey, from);
  return noopEmailProvider;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildDay1ConfirmationEmail({
  name,
  locale = "pt",
  now = new Date(),
}: {
  name: string;
  locale?: "pt" | "en";
  now?: Date;
}): Omit<EmailMessage, "to"> {
  const firstName = name.trim().split(/\s+/)[0] ?? name;
  const copy =
    locale === "en"
      ? {
          subject: "We received your Day 1 registration — Hack The Path",
          greeting: `Hi, ${firstName}!`,
          received: "We received your registration for Day 1 of Hack The Path (February 20, 2027).",
          pending:
            "This does not guarantee your Day 1 spot yet. Day 1 has limited spots. People approved for the hackathon have a guaranteed spot. The remaining spots are confirmed in order of registration, after the hackathon result (around January 21). You will receive an email telling you whether your spot is confirmed or whether you are on the waitlist.",
          separate:
            "This registration is only for Day 1. It does not register you for the hackathon (Day 2), which has its own application.",
          calendar: "The attached calendar invite (.ics) only saves the date and is not a confirmation of your spot. The venue is Palazzo Cristal Recepções, Cabedelo/PB.",
          signoff: "Best,\nHack The Path team",
        }
      : {
          subject: "Recebemos sua inscrição no Dia 1 — Hack The Path",
          greeting: `Oi, ${firstName}!`,
          received: "Recebemos sua inscrição para o Dia 1 do Hack The Path (20 de fevereiro de 2027).",
          pending:
            "Isso ainda não garante sua vaga no Dia 1. O Dia 1 tem vagas limitadas. Quem for aprovado no hackathon tem vaga garantida. As demais vagas são confirmadas por ordem de inscrição, depois do resultado do hackathon (por volta de 21/01). Você vai receber um e-mail dizendo se sua vaga está confirmada ou se ficou na lista de espera.",
          separate:
            "Esta inscrição é só para o Dia 1. Ela não inscreve você no hackathon (Dia 2), que tem inscrição própria.",
          calendar: "O convite de calendário em anexo (.ics) só guarda a data e não confirma sua vaga. O local é o Palazzo Cristal Recepções, Cabedelo/PB.",
          signoff: "Abraços,\nEquipe Hack The Path",
        };

  const paragraphs = [copy.greeting, copy.received, copy.pending, copy.separate, copy.calendar];
  const text = [...paragraphs, copy.signoff].join("\n\n");
  const html =
    paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("") +
    `<p>${escapeHtml(copy.signoff).replace(/\n/g, "<br>")}</p>`;

  return {
    subject: copy.subject,
    text,
    html,
    attachments: [
      {
        filename: "hack-the-path-dia-1.ics",
        content: buildDay1Ics({ locale, now }),
        contentType: "text/calendar; charset=utf-8; method=PUBLISH",
      },
    ],
  };
}
