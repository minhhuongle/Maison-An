export interface AutomationData {
  manage: boolean;
  reviewRefunds: boolean;
  properties: { id: string; name: string; rules: { rule: string; enabled: boolean }[] }[];
  logs: { id: string; propertyId: string; rule: string; at: string; status: 'DONE' | 'WAITING' | 'FAILED'; description: string }[];
  approvals: { id: string; propertyId: string; folioNumber: string; currency: string; status: 'PENDING' | 'APPROVED' | 'REJECTED';
    requestedBy: string; reviewer?: string; input: { amount: number; reason: string } }[];
  receivables: { propertyId: string; folioId: string; folioNumber: string; guestName: string; balance: number; currency: string }[];
}
export interface StaffMember { id: string; fullName: string; department: string; assignment: { propertyId: string } }
export const policyKeys = ['monthlyBase', 'standardMinutes', 'shiftMinutes', 'overtimePct', 'nightPct', 'roomBonus', 'upsellPct', 'insurance', 'tax'] as const;
export type PayrollPolicy = Record<typeof policyKeys[number], number>;
export interface PayrollRow {
  userId: string; name: string; workDays: number; regular: number; overtime: number; night: number; rooms: number; upsell: number;
  base: number; overtimePay: number; nightPay: number; productivity: number; serviceCharge: number; insurance: number; tax: number; gross: number; net: number;
}
export interface PayrollDraft {
  id: string; propertyId: string; period: string; currency: string; revenue: number; pool: number; rows: PayrollRow[];
  createdAt: string; manager?: string; accountant?: string;
  attendanceLockedAt?: string;
  attendanceReview?: { userId: string; name: string; status: string; blocksApproval: boolean }[];
}
export interface WorkforceData {
  manage: boolean; finance: boolean; period: string; propertyId?: string;
  properties: { id: string; name: string; currency: string }[];
  floors: { id: string; propertyId: string; name: string }[];
  roster: StaffMember[];
  policies: ({ key: string } & PayrollPolicy)[];
  shifts: { id: string; propertyId: string; start: string; end?: string; floorId?: string }[];
  upsellItems: { id: string; propertyId: string; label: string; amount: number }[];
  drafts: PayrollDraft[];
}
