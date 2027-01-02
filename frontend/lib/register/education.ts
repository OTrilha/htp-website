/** Stored as readable values in the existing current_period column. */
export const HIGH_SCHOOL_YEARS = ["1º ano", "2º ano", "3º ano"] as const;

export function isHighSchoolYear(value: string | undefined): boolean {
  return (HIGH_SCHOOL_YEARS as readonly string[]).includes(value ?? "");
}

