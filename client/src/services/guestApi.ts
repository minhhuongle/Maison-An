import { Availability, ExperienceProduct } from '../types/experiences';
import { Language } from '../i18n/locales';
import { apiUrl } from './apiOrigin';
import type { PublicTouchpoint, ServiceAction } from '../types/experienceOps';

export interface GuestProperty { id: string; name: string; city: string; today: string; title: string; description: string; content: string }
export interface GuestCatalog { properties: GuestProperty[]; packages: ExperienceProduct[]; verificationAvailable: boolean }
export interface GuestChat { answer: string; suggestions?: { kind: 'ANNIVERSARY' | 'EVENING'; message: string }[]; action?: 'TEA' | 'POOL' | 'SUPPORT'; rates?: { name: string; amount: number; currency: string }[] }
interface Survey { property: string; submitted: boolean; reviewUrl: string }

async function send<T>(path: string, input?: object, preview = false): Promise<T> {
  const res = await fetch(apiUrl('/api/guest' + path), { credentials: preview ? 'omit' : 'include', cache: 'no-store',
    ...(input && { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-maisonan-request': '1' }, body: JSON.stringify(input) }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Cổng khách hàng chưa thể xử lý yêu cầu.');
  return data as T;
}
export const guestApi = {
  touchpoint: (token: string) => send<PublicTouchpoint>('/touchpoint?' + new URLSearchParams({ token }), undefined, true),
  requestTouchpoint: (token: string, action: ServiceAction) => send<{ reference: string; dueAt: string }>('/touchpoint/request', { token, action }, true),
  catalog: () => send<GuestCatalog>('/catalog'),
  availability: (propertyId: string, day: string) => send<Availability>('/availability?' + new URLSearchParams({ propertyId, day })),
  session: (propertyId: string) => send<{ name?: string; offer?: string }>('/session?' + new URLSearchParams({ propertyId })),
  chat: (propertyId: string, language: Language, message = '', day = '', preview = false) => send<GuestChat>('/chat', { propertyId, language, message, day }, preview),
  challenge: (propertyId: string, lookup: string, name: string, language: Language) =>
    send<{ id: string; expiresIn: number }>('/challenge', { propertyId, lookup, name, language }),
  verify: (id: string, code: string) => send<{ verified: boolean; name?: string; offer?: string }>('/verify', { id, code }),
  signout: () => send('/signout', {}),
  reserve: (input: object) => send<{ reference: string; amount: number; currency: string; included: boolean }>('/booking', input),
  support: (propertyId: string, message: string) => send<{ reference: string }>('/support', { propertyId, message }),
  survey: (ticket: string) => send<Survey>('/feedback?ticket=' + encodeURIComponent(ticket)),
  submitSurvey: (ticket: string, rating: number, complaint: boolean, comment: string) => send<Survey>('/feedback', { ticket, rating, complaint, comment }),
};
