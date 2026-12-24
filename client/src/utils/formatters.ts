export function formatVndCompact(value: number, locale = 'vi-VN'): string {
  if (locale !== 'vi-VN') return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 2 }).format(value);
  if (Math.abs(value) >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)} tỷ`;
  }
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)} tr`;
  }
  return new Intl.NumberFormat('vi-VN').format(value);
}

export function formatVndFull(value: number, locale = 'vi-VN'): string {
  if (locale !== 'vi-VN') return new Intl.NumberFormat(locale, { style: 'currency', currency: 'VND', currencyDisplay: 'code' }).format(value);
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(value))} ₫`;
}

export function formatShortTime(iso: string, locale = 'vi-VN'): string {
  const date = new Date(iso);
  return date.toLocaleTimeString(locale, {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
  });
}
