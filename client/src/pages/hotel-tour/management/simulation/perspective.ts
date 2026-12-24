// A label, a greeting or a repeated token cannot serve as a specialist's advice.
export function isAdvice(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 330 || value.trim().length < 25) return false;
  if (/[\d<>@\x00-\x1f]|https?:|\b(sql|select|insert|http)\b/i.test(value)) return false;
  const words = value.normalize('NFC').toLowerCase().match(/\p{L}+/gu) ?? [];
  return words.length >= 6 && new Set(words).size >= 5;
}
