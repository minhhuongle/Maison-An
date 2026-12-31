import type { BillingBuyer } from './billing';
import type { TouchpointWorkspace } from './experienceOps';
import type { Booking as ExperienceBooking, ExperiencesWorkspace, PulseWorkspace, Review } from './experiences';
import { Folio, PaymentRecord } from './maisonan';

export type BusinessPage = 'guests' | 'services' | 'billing' | 'inventory' | 'channels' | 'experiences' | 'pulse' | 'touchpoints';
export interface PropertyOption { id: string; name: string; currency: string }
export interface Stay {
  id: string;
  propertyId: string;
  guestName: string;
  roomNumber: string;
  status: 'CHECKED_IN' | 'CHECKED_OUT';
  checkedInAt: string;
  checkedOutAt?: string;
}
export interface GuestsWorkspace {
  guests: Array<{ id: string; name: string; email?: string; phone?: string; tier: string; totalSpent: number; nights: number; billingBuyer?: BillingBuyer; experiences: ExperienceBooking[]; feedback: Review[]; preferences: { room: string; dietary: string; notes: string }; stays: Stay[] }>;
  stays: Stay[];
  tiers: string[];
  tickets: Array<{ id: string; propertyId: string; kind: string; guestName: string; subject: string; details: string; assignedTo: string; status: string; dueAt: string; resolvedAt?: string }>;
  surveys: Array<{ stayId: string; propertyId: string; guestName: string; nps: number; csat: number; feedback: string; submittedAt: string }>;
  nps: number | null;
  csat: number | null;
}
export interface Booking {
  id: string;
  propertyId: string;
  name: string;
  customer: string;
  startAt: string;
  quantity: number;
  unitPrice: number;
  status: string;
  folioItemId?: string;
  venue?: string;
  attendees?: number;
  endAt?: string;
}
export interface ServicesWorkspace {
  catalog: Array<{ id: string; name: string; unitPrice: number }>;
  venues: string[];
  services: Booking[];
  events: Booking[];
  folios: Array<{ id: string; folioNumber: string; guestName: string; propertyId: string }>;
}
export interface ReconciledPayment extends PaymentRecord {
  reconciliation?: { actualAmount: number; statementReference: string; checkedAt: string; checkedBy: string };
}
export interface BillingWorkspace {
  folios: Array<Omit<Folio, 'payments'> & { payments: ReconciledPayment[]; invoiceLocked: boolean }>;
  paymentMethods: PaymentRecord['method'][];
}
export interface InventoryWorkspace {
  items: Array<{ propertyId: string; sku: string; name: string; category: string; unit: string; quantity: number; minStockThreshold: number; lowStock: boolean }>;
  movements: Array<{ id: string; sku: string; propertyId?: string; destinationId?: string; externalSource: boolean; externalDestination: boolean; kind: string; quantity: number; note: string; actor: string; createdAt: string }>;
  categories: string[];
}
export interface ChannelsWorkspace {
  connections: Array<{ propertyId: string; code: string; name: string; kind: string; configured: boolean; enabled: boolean; status: string; lastSyncedAt?: string }>;
  logs: Array<{ id: string; propertyId: string; provider: string; operation: string; trigger: string; status: string; message: string; createdAt: string }>;
  snapshots: Array<{ propertyId: string; currency: string; days: Array<{ date: string; roomTypes: Array<{ roomType: string; available: number; ratePlan: string; rate: number }> }> }>;
}
export interface Workspaces {
  experiences: ExperiencesWorkspace;
  touchpoints: TouchpointWorkspace;
  pulse: PulseWorkspace;
  guests: GuestsWorkspace;
  services: ServicesWorkspace;
  billing: BillingWorkspace;
  inventory: InventoryWorkspace;
  channels: ChannelsWorkspace;
}

export function isBusinessPage(value: string): value is BusinessPage {
  return ['touchpoints', 'experiences', 'pulse', 'guests', 'services', 'billing', 'inventory', 'channels'].includes(value);
}

