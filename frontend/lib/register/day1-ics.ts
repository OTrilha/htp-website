/**
 * Calendar invite (.ics) for Day 1, attached to the confirmation email.
 * Times come from the Luma event "Hack The Path - Dia 1": 08:00 to 19:00
 * (America/Fortaleza, UTC-3) on 20/02/2027.
 */

export const DAY1_EVENT = {
  uid: "htp-2027-day1@hackthepath.com.br",
  startUtc: "20270220T110000Z",
  endUtc: "20270220T220000Z",
  location: "Palazzo Cristal Recepções, Cabedelo/PB",
  summary: { pt: "Hack The Path 2027 — Dia 1 (a confirmar)", en: "Hack The Path 2027 — Day 1 (to be confirmed)" },
} as const;

/** Escapes a text value as RFC 5545 requires. */
export function escapeIcsText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Folds lines longer than 75 octets, as RFC 5545 requires. */
export function foldIcsLine(line: string) {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

function stamp(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function buildDay1Ics({ locale = "pt", now = new Date() }: { locale?: "pt" | "en"; now?: Date } = {}) {
  const description =
    locale === "en"
      ? "Open day of Hack The Path: talks, panels and company booths. Submitting your registration does not confirm your participation in Day 1. We will send the confirmation to your email near the end of registration."
      : "Dia aberto do Hack The Path: palestras, painéis e stands de empresas. Enviar a inscrição não confirma sua participação no Dia 1. Vamos mandar a confirmação para o seu e-mail perto do fim das inscrições.";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Hack The Path//Day 1//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${DAY1_EVENT.uid}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${DAY1_EVENT.startUtc}`,
    `DTEND:${DAY1_EVENT.endUtc}`,
    `SUMMARY:${escapeIcsText(DAY1_EVENT.summary[locale])}`,
    `LOCATION:${escapeIcsText(DAY1_EVENT.location)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    "STATUS:TENTATIVE",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}
