import type { translate } from '../i18n/translations';

const names: Record<string, [string, string]> = {
  MEMBER: ['Thành viên', 'Member'], SILVER: ['Bạc', 'Silver'], GOLD: ['Vàng', 'Gold'], DIAMOND: ['Kim Cương', 'Diamond'],
};
export function loyaltyLabel(tier: string, t: ReturnType<typeof translate>) {
  return t(...(names[tier] ?? names.MEMBER));
}
