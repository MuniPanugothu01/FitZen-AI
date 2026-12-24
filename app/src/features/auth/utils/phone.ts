export function nationalDigits(value: string) {
  return value.replace(/\D/g, '');
}

export function toE164(dial: string, national: string) {
  return `${dial}${nationalDigits(national)}`;
}

export function isCompletePhone(dial: string, national: string) {
  const digits = nationalDigits(national);
  if (dial === '+91') return /^[6-9]\d{9}$/.test(digits);
  return digits.length >= 8 && digits.length <= 12;
}
