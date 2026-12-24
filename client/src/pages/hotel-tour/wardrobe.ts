export type Clothes = { label: string; coat: string; trousers: string; accent: string; long?: boolean; shortSleeves?: boolean };
export const wardrobe = {
  casual: { label: 'Thường ngày', coat: '#a36c91', trousers: '#283745', accent: '#fff0da' },
  formal: { label: 'Trang trọng', coat: '#283047', trousers: '#202839', accent: '#fcf0dc' },
  resort: { label: 'Nghỉ dưỡng', coat: '#46847a', trousers: '#d5b088', accent: '#fff0da', shortSleeves: true },
  afternoon: { label: 'Trà chiều', coat: '#8e5363', trousers: '#534a60', accent: '#e8bb87' },
  bathrobe: { label: 'Áo choàng tắm', coat: '#efe3cc', trousers: '#c8b7a0', accent: '#ac916a', long: true },
  sleepwear: { label: 'Đồ ngủ', coat: '#7486a1', trousers: '#8e9bb2', accent: '#e1d3bc' },
  swimwear: { label: 'Đồ bơi', coat: '#377885', trousers: '#245164', accent: '#89bbb9', shortSleeves: true },
  receptionist: { label: 'Lễ tân', coat: '#427b73', trousers: '#283745', accent: '#eee0c7' },
  bellboy: { label: 'Bellboy', coat: '#873d51', trousers: '#2b3345', accent: '#d9b072' },
  housekeeper: { label: 'Buồng phòng', coat: '#678e8c', trousers: '#3e5d60', accent: '#e7dfc9' },
  manager: { label: 'Giám đốc cơ sở', coat: '#22324a', trousers: '#18273b', accent: '#e5bf7b' },
  bartender: { label: 'Bartender', coat: '#53413b', trousers: '#33323c', accent: '#f2ddc0' },
  lifeguard: { label: 'Cứu hộ hồ bơi', coat: '#a63f34', trousers: '#623c40', accent: '#f4dfc7', shortSleeves: true },
  attendant: { label: 'Phục vụ hồ bơi', coat: '#65869a', trousers: '#385265', accent: '#e9e3cb', shortSleeves: true },
  security: { label: 'An ninh', coat: '#243342', trousers: '#202c38', accent: '#d9bc85' },
  technician: { label: 'Kỹ thuật', coat: '#626742', trousers: '#48513d', accent: '#dbc789' },
} satisfies Record<string, Clothes>;
export type Outfit = keyof typeof wardrobe;
export const guestOutfits: Outfit[] = ['casual','formal','resort','afternoon','bathrobe','sleepwear','swimwear'];
export const staffOutfits: Outfit[] = ['receptionist','bellboy','housekeeper','manager','bartender','lifeguard','attendant','security','technician'];
