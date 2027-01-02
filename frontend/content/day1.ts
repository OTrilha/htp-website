/**
 * Companies and organisations named in the single, optional Day 1 consent
 * checkbox for sharing participant data.
 * Edit this list when the recipients change, and bump day1ConsentVersion in
 * content/privacy.ts so new registrations record the new text.
 */
/** Temporary support WhatsApp ("por enquanto"), international format, digits only. */
export const day1SupportWhatsApp = "5581992537347";

export function day1SupportWhatsAppUrl(text: string): string {
  return "https://wa.me/" + day1SupportWhatsApp + "?text=" + encodeURIComponent(text);
}

export const day1DataRecipients: readonly string[] = [
  "CloudWalk",
  "Tako",
  "Valor Capital",
];

export function formatDay1Recipients(locale: "pt" | "en", names: readonly string[] = day1DataRecipients): string {
  if (names.length <= 1) return names[0] ?? "";
  return names.slice(0, -1).join(", ") + (locale === "en" ? " and " : " e ") + names[names.length - 1];
}
