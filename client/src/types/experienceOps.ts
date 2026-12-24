export type ServiceZone = 'ROOM' | 'TEA' | 'POOL';
export type ServiceAction = 'TOWELS' | 'DRINKS' | 'TEA_REFILL' | 'CLEAR_TABLE' | 'ASSIST' | 'PAYMENT';
export interface Touchpoint { id: string; propertyId: string; zone: ServiceZone; label: string; token: string }
export interface PublicTouchpoint { property: string; zone: ServiceZone; label: string; actions: ServiceAction[] }
export interface TouchpointWorkspace {
  origin?: string; properties: { id: string; name: string }[]; locations: Touchpoint[];
  requests: { id: string; propertyId: string; zone: ServiceZone; label: string; action: ServiceAction;
    status: 'OPEN' | 'ACK' | 'DONE'; dueAt: string; updatedAt?: string; handledBy?: string }[];
}
export interface DayPassPolicy { percent: number | null; blocked: boolean; basis: 'SNAPSHOT' | 'ROOM_RACK' | 'BOOKINGS' }
export interface DailyExperienceOps {
  canApprove: boolean; dayPassPolicy: DayPassPolicy;
  prep: { day: string; totals: { product: string; people: number }[]; bookings: number;
    notes: { id: string; guestName?: string; resourceId?: string; start: string; product: string; people: number; details: string[] }[] };
  weather: { status: 'READY' | 'UNAVAILABLE' | 'UNCONFIGURED'; updatedAt?: string;
    hours: { at: string; code: number; rain: number; temperature: number; adverse: boolean }[] };
  proposals: { id: string; cabanaId: string; start: string; end: string; time: string; tableId: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'BOOKED'; expiresAt?: string; reviewedBy?: string }[];
}
export interface TeaCoverage {
  manage: boolean; properties: { id: string; name: string; today: string }[];
  roster: { id: string; name: string; propertyId: string }[];
  shifts: { id: string; propertyId: string; propertyName?: string; staffName: string; start: string; end: string }[];
  proposals: { id: string; propertyId: string; propertyName?: string; start: string; end: string; occupancy: number; deskRooms: number;
    status: 'PENDING' | 'APPROVED' | 'REJECTED'; candidate?: { id: string; name: string }; staffName?: string; reviewedBy?: string }[];
}
export interface GuestCareSuggestion { guestId: string; guestName: string; propertyName: string; propertyId: string; kind: 'ANNIVERSARY' | 'EVENING' }

