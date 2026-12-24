import type { Prisma } from '@prisma/client';
import { auditDemoMarker, isLocalAuditDemo, samplePasswordMarker } from '../../runtime';

export const sampleStaffIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 29].map((index) => 'demo-staff-' + String(index).padStart(3, '0'));
export const isSampleGuest = (id: string, email: string) => /^audit-guest-00[1-5]$/.test(id) && email === id + '@example.com';

export async function localDemoDatabase(db: Pick<Prisma.TransactionClient, 'workspaceState'>) {
  return isLocalAuditDemo() && await db.workspaceState.count({ where: { namespace: { in: [auditDemoMarker, samplePasswordMarker] } } }) === 2;
}
