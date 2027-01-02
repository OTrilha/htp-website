export const privacyConfig = {
  controllerEmail: "hackthepath@otrilha.com",
  dataRetentionMonthsAfterEvent: 6,
  waitlistConsentVersion: "v1",
  /** Version of the privacy policy text accepted on the Day 1 form. v4: shorter Estudar consent, shared only if selected. */
  day1ConsentVersion: "v4",
  waitlistConsentLabel:
    "Aceito receber avisos sobre o Hack The Path e concordo com a",
} as const;
