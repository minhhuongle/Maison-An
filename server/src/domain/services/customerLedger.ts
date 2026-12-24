import { autoTier, ExperienceState, type LoyaltyTier } from '../entities/experience';
import type { Folio, Property, Reservation, StayRecord } from '../entities/hospitality';

export interface CustomerDataset { properties: Property[]; reservations: Reservation[]; stayRecords: StayRecord[]; folios: Folio[] }
export const membershipHistoryNamespace = 'customer/membership-history';
export type MembershipHistory = Map<string, { tier: LoyaltyTier; previousTier?: string; at: string }[]>;

export function customerLedger(dataset: CustomerDataset, state: ExperienceState, propertyIds: string[]) {
  const ids = new Set(propertyIds);
  const profiles = new Map<string, { guestId: string; name: string; email?: string; phone?: string; totalSpent: number; nights: number; stays: number }>();
  for (const row of dataset.reservations.filter((row) => ids.has(row.propertyId)).reverse()) {
    profiles.set(row.guestId, { guestId: row.guestId, name: row.guestName, email: row.guestEmail, phone: row.guestPhone, totalSpent: 0, nights: 0, stays: 0 });
  }
  for (const row of state.identities) {
    if (!ids.has(row.propertyId) && !state.bookings.some((booking) => booking.guestId === row.id && ids.has(booking.propertyId))) continue;
    const current = profiles.get(row.id);
    if (!current || row.portalVerified) profiles.set(row.id, { guestId: row.id, name: row.name, email: row.email, phone: row.phone, totalSpent: 0, nights: 0, stays: 0 });
  }
  const paidVisits = new Map<string, number>();
  for (const folio of dataset.folios) {
    const profile = ids.has(folio.propertyId) && folio.status !== 'VOID' && folio.currency === 'VND' ? profiles.get(folio.guestId) : undefined;
    if (!profile) continue;
    const charged = folio.items.reduce((total, item) => total + item.amount, 0);
    const received = folio.payments.reduce((total, payment) => total + payment.amount, 0);
    const refunded = folio.refunds.reduce((total, refund) => total + refund.amount, 0);
    const paid = Math.max(0, Math.min(charged, received - refunded));
    profile.totalSpent += paid;
    if (paid > 0) paidVisits.set(folio.guestId, (paidVisits.get(folio.guestId) ?? 0) + 1);
  }
  const visited = new Set<string>();
  const reservations = new Map(dataset.reservations.map((row) => [row.id, row]));
  for (const stay of dataset.stayRecords) {
    const profile = ids.has(stay.propertyId) && stay.status === 'CHECKED_OUT' ? profiles.get(stay.guestId) : undefined;
    const key = stay.guestId + '/' + stay.reservationId;
    if (profile && !visited.has(key)) {
      const dateAt = (value?: string) => value ? new Date(Date.parse(value) + 7 * 3600000).toISOString().slice(0, 10) : undefined;
      const reservation = reservations.get(stay.reservationId);
      const start = dateAt(stay.checkedInAt) ?? reservation?.checkInDate;
      const end = dateAt(stay.checkedOutAt) ?? reservation?.checkOutDate;
      if (start && end) profile.nights += Math.max(0, (Date.parse(end) - Date.parse(start)) / 86400000);
      profile.stays++;
      visited.add(key);
    }
  }
  for (const person of state.identities) {
    if (!person.sample || !person.demoOpening || !ids.has(person.propertyId)) continue;
    const profile = profiles.get(person.id);
    if (profile) {
      profile.totalSpent += person.demoOpening.spent;
      profile.stays = person.demoOpening.stays + Math.max(0, profile.stays - person.demoOpening.priorStays);
    }
  }
  return [...profiles.values()].flatMap((row) => {
    const enrollment = state.walkInMembers?.get(row.guestId);
    if (enrollment && !enrollment.firstPaidFolioId) return [];
    const firstVisit = enrollment && (paidVisits.get(row.guestId) ?? 0) <= 1 && row.nights === 0;
    return [{ ...row, loyaltyTier: firstVisit ? 'MEMBER' as const : autoTier(row.totalSpent, row.nights) }];
  });
}
