import { randomUUID } from 'node:crypto';
import { workspace } from '../../dataAccess/prisma/workspaceStore';
import type { Folio } from '../../domain/entities/hospitality';
import { experienceState } from './experienceState';

export const walkInMembers = () => experienceState().walkInMembers ??= new Map();
export const walkInOrders = () => experienceState().walkInOrders ??= new Map();

export const needsWalkInPayment = (guestId: string) => {
  const member = walkInMembers().get(guestId);
  return Boolean(member && !member.firstPaidFolioId);
};

export function holdWalkInOrder(folio: Folio, kind: 'ROOM' | 'TEA' | 'POOL', bookingId: string, description: string) {
  walkInOrders().set(folio.id, { folioId: folio.id, guestId: folio.guestId, propertyId: folio.propertyId,
    kind, bookingId, description, state: 'HELD', expiresAt: Date.now() + 15 * 60_000 });
}

export function extendWalkInHold(folioId: string, until: number) {
  const order = walkInOrders().get(folioId);
  if (order?.state === 'HELD') order.expiresAt = Math.max(order.expiresAt, until + 5 * 60_000);
}

export function finalizeWalkInPayment(folio: Folio) {
  const order = walkInOrders().get(folio.id);
  if (order?.state !== 'HELD' || folio.balance > 0 || folio.totalPayments <= folio.totalRefunds) return;
  order.state = 'PAID';
  const member = walkInMembers().get(folio.guestId);
  if (member) member.firstPaidFolioId ??= folio.id;
  workspace().dataset.alerts.unshift({
    id: randomUUID(), propertyId: folio.propertyId, status: 'OPEN', severity: 'WARNING', category: 'CHECKOUT',
    title: order.kind === 'ROOM' ? 'Walk-in đã thanh toán đặt phòng' :
      order.kind === 'TEA' ? 'Walk-in đã thanh toán đặt Trà chiều' : 'Walk-in đã thanh toán đặt Hồ bơi',
    description: order.description, createdAt: new Date().toISOString(),
  });
}

