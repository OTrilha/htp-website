export const privacyConfig = {
  controllerEmail: "hackthepath@otrilha.com",
  dataRetentionMonthsAfterEvent: 6,
  waitlistConsentVersion: "v1",
  /** Version of the privacy policy text accepted on the Day 1 form. v3: CPF, education fields and separate Estudar consent. */
  day1ConsentVersion: "v3",
  waitlistConsentLabel:
    "Aceito receber avisos sobre o Hack The Path e concordo com a",
} as const;
