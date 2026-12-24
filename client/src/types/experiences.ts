import type { DayPassPolicy } from './experienceOps';

export type Booking = {
  id: string; propertyId: string; guestId: string; guestName?: string; product: string; people: number;
  day: string; start: string; end: string; resourceId?: string; allergies?: string; amount: number; currency: string;
  status: 'CONFIRMED' | 'ARRIVED' | 'COMPLETED' | 'CANCELLED'; service: 'TEA' | 'POOL';
  settlement: 'ROOM' | 'DIRECT' | 'FREE'; included?: 'STAY' | 'ROYAL'; sample?: boolean; paid?: boolean;
};
export interface ExperienceProduct { id: string; type: 'TEA' | 'POOL'; name: string; price: number }
export interface ExperiencesWorkspace {
  properties: { id: string; name: string; today: string; capacity: number }[];
  packages: ExperienceProduct[]; bookings: Booking[]; canManageCapacity: boolean;
  folios: { id: string; propertyId: string; name: string; room: string }[];
}
export interface Availability {
  propertyId: string; day: string; capacity: number; present: number; loungeHours: string; dayPassPolicy?: DayPassPolicy;
  tea: { time: string; past: boolean; tables: { id: string; area: string; capacity: number; available: boolean }[] }[];
  pool: { time: string; past: boolean; remaining: number; cabanaRemaining: number; cabanas: { id: string; capacity: number }[] }[];
}
export interface Review {
  id: string; propertyId: string; guestId?: string; guestName?: string; source: 'INTERNAL' | 'GOOGLE' | 'BOOKING' | 'AGODA';
  rating: number; comment: string; complaint: boolean; createdAt: string; context: 'IN_STAY' | 'POST_STAY' | 'EXPERIENCE';
  sentiment?: 'NEGATIVE' | 'NEUTRAL' | 'POSITIVE'; dueAt?: string; acknowledgedAt?: string; resolvedAt?: string; handledBy?: string;
  workflowId?: string;
}
export interface PulseWorkspace {
  reviews: Review[];
  invites: { id: string; propertyId: string; guestName?: string; context: Review['context']; link?: string; status: string; createdAt: string }[];
  requests: { id: string; propertyId: string; guestName?: string; message: string; createdAt: string; resolvedAt?: string; status: string;
    feedback?: { category: string; priority: 'NORMAL' | 'HIGH'; department: string; rating?: number; related?: { id: string; label: string };
      result?: string; receivedAt?: string; receivedBy?: string; reviewedAt?: string; reviewedBy?: string };
    task?: { employeeId: string; employeeName: string; status: 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CONFIRMED' } }[];
  requestAssignees: { id: string; fullName: string; department: string; assignment?: { propertyId?: string } }[];
  viewerId: string;
  viewerDepartment: string;
  canReceiveFeedback: boolean;
  managesProperty: boolean;
  feedbackReport: { propertyId: string; total: number; open: number; completed: number; averageRating: number | null;
    averageMinutes: number | null; departments: { department: string; count: number }[] }[];
  guests: { id: string; name: string }[];
  bridgeConfigured: boolean; reviewFeedConfigured: boolean; canManageSeo: boolean;
  seo: { propertyId: string; propertyName: string; title: string; description: string; content: string; reviewUrl: string;
    google?: { average: number; count: number; at: string };
    rank: { keyword: string; position: number; location: string; source: string; at: string }[] }[];
}
