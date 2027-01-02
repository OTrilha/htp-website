/** CPF helpers. CPF is stored as 11 digits and must never be logged. */
export function maskCpf(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 11);
  let out = d.slice(0, 3);
  if (d.length > 3) out += "." + d.slice(3, 6);
  if (d.length > 6) out += "." + d.slice(6, 9);
  if (d.length > 9) out += "-" + d.slice(9, 11);
  return out;
}

export function isValidCpf(value: string): boolean {
  if (!/^\d{11}$/.test(value) || /^(\d)\1{10}$/.test(value)) return false;
  const digits = [...value].map(Number);
  for (const length of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += digits[i] * (length + 1 - i);
    const rest = (sum * 10) % 11;
    if (digits[length] !== (rest === 10 ? 0 : rest)) return false;
  }
  return true;
}

export function maskMonthYear(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 6);
  return d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
}
