import type { Language } from './language';

export interface GuestIdentity {
  // Opening loyalty balances from an isolated demo workbook, never a sale or a booking.
  demoOpening?: { spent: number; stays: number; priorStays: number };
  id: string; propertyId: string; name: string; email?: string; phone?: string; language?: Language; sample?: boolean; portalVerified?: boolean;
}
export const packages = [
  { id: 'CLASSIC', type: 'TEA', name: 'Trà Chiều Cổ Điển', price: 420000 },
  { id: 'ROYAL', type: 'TEA', name: 'Trà Chiều Hoàng Gia kèm Champagne', price: 790000 },
  { id: 'HERBAL', type: 'TEA', name: 'Trà Thảo Mộc & Bánh Ngọt Địa Phương', price: 490000 },
  { id: 'DAY_PASS', type: 'POOL', name: 'Vé hồ bơi trong ngày', price: 350000 },
  { id: 'CABANA', type: 'POOL', name: 'Chòi VIP · Đồ uống & khăn tắm', price: 1250000 },
] as const;
export type ExperiencePackage = typeof packages[number]['id'];
export const teaAreas = ['LOUNGE', 'GARDEN', 'ROOFTOP'] as const;
export const teaTables = teaAreas.flatMap((area) => [2, 4, 4, 8].map((capacity, index) => ({
  id: area + '-' + (index + 1), area, capacity,
})));
export const cabanas = Array.from({ length: 5 }, (_, index) => ({ id: 'C-' + (index + 1), capacity: 4 }));
export const teaTimes = ['14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'] as const;
export const poolTimes = Array.from({ length: 12 }, (_, index) => String(index + 8).padStart(2, '0') + ':00');

export interface ExperienceBooking {
  id: string; propertyId: string; guestId: string; product: ExperiencePackage; people: number;
  day: string; start: string; end: string; resourceId?: string; allergies?: string; amount: number;
  currency: string; status: 'CONFIRMED' | 'ARRIVED' | 'COMPLETED' | 'CANCELLED';
  service: 'TEA' | 'POOL'; settlement: 'ROOM' | 'DIRECT' | 'FREE'; folioId?: string;
  offerCode?: string;
  included?: 'STAY' | 'ROYAL'; entitlementId?: string; completedAt?: string; sample?: boolean; createdAt: string;
}
export const reviewSources = ['INTERNAL', 'GOOGLE', 'BOOKING', 'AGODA'] as const;
export type ReviewSource = typeof reviewSources[number];
export interface PulseReview {
  id: string; propertyId: string; guestId?: string; source: ReviewSource; reference?: string;
  rating: number; comment: string; complaint: boolean; createdAt: string; context: 'IN_STAY' | 'POST_STAY' | 'EXPERIENCE';
  dueAt?: string; acknowledgedAt?: string; resolvedAt?: string; handledBy?: string;
}
export interface SurveyInvite {
  id: string; propertyId: string; guestId: string; reference: string; context: PulseReview['context'];
  token: string; status: 'QUEUED' | 'SENT' | 'SUBMITTED'; createdAt: string; sentAt?: string; attemptedAt?: string;
}
export interface SeoSettings {
  propertyId: string; reviewUrl: string; title: string; description: string; content: string;
  rank: { keyword: string; position: number; location: string; source: string; at: string }[];
  google?: { average: number; count: number; at: string };
}
export interface GuestRequest {
  id: string; propertyId: string; guestId: string; message: string; createdAt: string; resolvedAt?: string;
  feedback?: { category: FeedbackCategory; priority: 'NORMAL' | 'HIGH'; department: string; rating?: number;
    related?: { id: string; label: string }; receivedAt?: string; receivedBy?: string; reviewRequired: boolean;
    reviewedAt?: string; reviewedBy?: string; result?: string; reviewId?: string; requestKey?: string };
  task?: { id: string; employeeId: string; employeeName: string; status: 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CONFIRMED';
    assignedAt: string; startedAt?: string; completedAt?: string };
}
export const feedbackDepartments = {
  ROOM_QUALITY: 'Front Office', STAFF: 'Front Office', HOUSEKEEPING: 'Housekeeping', TEA: 'F&B', POOL: 'F&B', SKY_BAR: 'F&B',
  BILLING: 'Kế toán', AMENITIES: 'Housekeeping', SUPPORT: 'Front Office', COMPLAINT: 'Front Office',
} as const;
export type FeedbackCategory = keyof typeof feedbackDepartments;
export function guestRequestStatus(row: GuestRequest) {
  if (row.resolvedAt) return 'CONFIRMED';
  if (row.task?.status === 'COMPLETED' && row.feedback?.reviewRequired && !row.feedback.reviewedAt) return 'MANAGER_REVIEW';
  return row.task?.status ?? (row.feedback?.receivedAt ? 'RECEIVED' : 'SUBMITTED');
}

export interface WalkInOrder {
  folioId: string; guestId: string; propertyId: string; bookingId: string; description: string;
  kind: 'ROOM' | 'TEA' | 'POOL'; state: 'HELD' | 'PAID' | 'EXPIRED'; expiresAt: number;
}

export const experienceNamespace = 'maisonanExperience';
export function emptyExperience() {
  return {
    identities: [] as GuestIdentity[], bookings: [] as ExperienceBooking[], reviews: [] as PulseReview[],
    invites: [] as SurveyInvite[], requests: [] as GuestRequest[], seo: new Map<string, SeoSettings>(),
    poolCapacity: new Map<string, number>(),
    walkInMembers: new Map<string, { firstPaidFolioId?: string }>(),
    walkInOrders: new Map<string, WalkInOrder>(),
    offers: [] as { code: string; guestId: string; groupId: string; expires: number; used?: boolean }[],
  };
}
export type ExperienceState = ReturnType<typeof emptyExperience>;
export const loyaltyTiers = ['MEMBER', 'SILVER', 'GOLD', 'DIAMOND'] as const;
export type LoyaltyTier = typeof loyaltyTiers[number];
export const loyaltyThresholds = [
  { tier: 'SILVER', spend: 15000000, nights: 3 },
  { tier: 'GOLD', spend: 50000000, nights: 8 },
  { tier: 'DIAMOND', spend: 150000000, nights: 16 },
] as const;
export function autoTier(spend: number, nights: number): LoyaltyTier {
  return [...loyaltyThresholds].reverse().find((level) => spend >= level.spend || nights >= level.nights)?.tier ?? 'MEMBER';
}
