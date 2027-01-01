/** Generated CPF for tests only. */
export function generatedTestCpf(base = "123456789"): string {
  const digits = [...base].map(Number);
  for (const length of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += digits[i] * (length + 1 - i);
    const rest = (sum * 10) % 11;
    digits.push(rest === 10 ? 0 : rest);
  }
  return digits.join("");
}

export const generatedStudentFields = {
  cpf: generatedTestCpf(),
  birthState: "PB",
  currentPeriod: "5",
  expectedGraduation: "12/2028",
};
