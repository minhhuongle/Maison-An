import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { prisma } from '../../src/dataAccess/prisma/client';
import { runWorkspace, workspace } from '../../src/dataAccess/prisma/workspaceStore';
import { emptyExperience, experienceNamespace } from '../../src/domain/entities/experience';

function duplicateCount(values: unknown[]) {
  return values.length - new Set(values).size;
}

function findings(data: ReturnType<typeof workspace>['dataset'], experience: ReturnType<typeof emptyExperience>) {
  const rooms = new Map(data.rooms.map((room) => [room.id, room]));
  const reservations = new Map(data.reservations.map((row) => [row.id, row]));
  const folios = new Map(data.folios.map((row) => [row.id, row]));
  const stays = new Map(data.stayRecords.map((row) => [row.id, row]));
  const services = new Map(experience.bookings.filter((row) => row.settlement === 'DIRECT').map((row) => [row.folioId, row]));
  const occupiedBy = new Map(data.stayRecords.filter((row) => row.status === 'CHECKED_IN').map((row) => [row.roomId, row]));
  const slots = new Map<string, { start: string; end: string }[]>();
  for (const row of data.reservations.filter((item) => !['CANCELLED', 'NO_SHOW'].includes(item.status))) {
    for (const item of row.rooms) {
      if (!item.roomId) continue;
      const previous = slots.get(item.roomId) ?? [];
      previous.push({ start: row.checkInDate, end: row.checkOutDate });
      slots.set(item.roomId, previous);
    }
  }
  let overlaps = 0;
  for (const rows of slots.values()) {
    rows.sort((a, b) => a.start.localeCompare(b.start));
    for (const [i, slot] of rows.entries()) {
      if (rows.slice(0, i).some((previous) => previous.end > slot.start)) overlaps++;
    }
  }
  return {
    bookingCodeDuplicates: duplicateCount(data.reservations.map((row) => row.confirmationCode)),
    unknownReservationRoom: data.reservations.flatMap((row) => row.rooms).filter((row) => row.roomId && !rooms.has(row.roomId)).length,
    badStayLinks: data.stayRecords.filter((row) => !rooms.has(row.roomId) || reservations.get(row.reservationId)?.guestId !== row.guestId ||
      folios.get(row.folioId)?.stayId !== row.id).length,
    occupiedWithoutActiveStay: data.rooms.filter((row) => row.occupancyStatus === 'OCCUPIED' && !occupiedBy.has(row.id)).length,
    activeStayWithoutOccupiedRoom: [...occupiedBy].filter(([id]) => rooms.get(id)?.occupancyStatus !== 'OCCUPIED').length,
    housekeepingWithoutRoom: data.housekeepingTasks.filter((row) => rooms.get(row.roomId)?.propertyId !== row.propertyId).length,
    doubleBookedAssignedRooms: overlaps,
    chargesOrPaymentsOutOfBalance: data.folios.filter((row) => {
      const amount = (entries: { amount: number }[]) => entries.reduce((total, item) => total + item.amount, 0);
      return row.totalCharges !== amount(row.items) || row.totalPayments !== amount(row.payments)
        || row.totalRefunds !== amount(row.refunds) || row.balance !== row.totalCharges - row.totalPayments + row.totalRefunds;
    }).length,
    overpaidOrOverRefundedFolios: data.folios.filter((row) => row.balance < 0 || row.totalRefunds > row.totalPayments).length,
    folioReservationMismatch: data.folios.filter((row) => reservations.get(row.reservationId)?.guestId !== row.guestId &&
      (row.reservationId !== row.id || services.get(row.id)?.guestId !== row.guestId)).length,
    folioStayMismatch: data.folios.filter((row) => row.stayId && stays.get(row.stayId)?.reservationId !== row.reservationId).length,
    reportedRoomCountMismatch: data.properties.filter((p) => p.totalRooms !== data.rooms.filter((room) => room.propertyId === p.id).length).length,
    duplicatePaymentReferences: duplicateCount(data.folios.flatMap((row) => row.payments.map((payment) => payment.referenceNo))),
    overCapacityDailySnapshots: data.dailyMetrics.filter((row) => row.roomsSold > row.roomsAvailable).length,
  };
}

async function tables(db: Pick<PrismaClient, 'hotelGroup' | 'brand' | 'property' | 'building' | 'floor' | 'roomType' | 'room' | 'role' | 'user' |
  'userAssignment' | 'authSession' | 'authKey' | 'auditLog' | 'businessRecord' | 'customerProfile' | 'workspaceState'>) {
  const entries = {
    hotelGroup: db.hotelGroup.count(), brand: db.brand.count(), property: db.property.count(), building: db.building.count(),
    floor: db.floor.count(), roomType: db.roomType.count(), room: db.room.count(), role: db.role.count(), user: db.user.count(),
    userAssignment: db.userAssignment.count(), authSession: db.authSession.count(), authKey: db.authKey.count(),
    auditLog: db.auditLog.count(), businessRecord: db.businessRecord.count(), customerProfile: db.customerProfile.count(), workspaceState: db.workspaceState.count(),
  };
  return Object.fromEntries(await Promise.all(Object.entries(entries).map(async ([key, value]) => [key, await value])));
}

async function verify() {
  const { database, databaseUrl, ensureSandbox } = await import('./paths.mjs');
  ensureSandbox();
  if (process.env.MAISONAN_SQLITE_URL !== databaseUrl(database)) throw new Error('Kiểm tra chỉ đọc SQLite demo.');
  const result = await runWorkspace(undefined, async () => {
    const { tx, dataset, attributes } = workspace();
    const count = await tables(tx);
    const records = await tx.businessRecord.groupBy({ by: ['collection'], _count: { _all: true }, orderBy: { collection: 'asc' } });
    const aggregates = await tx.customerProfile.groupBy({ by: ['loyaltyTier'], _count: { _all: true }, orderBy: { loyaltyTier: 'asc' } });
    const experience = attributes.get(experienceNamespace) as ReturnType<typeof emptyExperience>;
    const workforce = attributes.get('workforce') as {
      shifts: { userId: string; propertyId: string; start: string; end: string }[];
      policies: Map<string, unknown>;
      drafts: { manager?: string; accountant?: string; pool: number; rows: { gross: number; net: number; insurance: number; tax: number; serviceCharge: number }[] }[];
    };
    const access = attributes.get('aurelia/access') as { accounts: Map<string, unknown> };
    const accounts = await tx.user.findMany({ select: { id: true, email: true, department: true, assignment: true } });
    const profiles = await tx.customerProfile.findMany({ select: { guestId: true, email: true, phone: true } });
    const ids = new Set(profiles.map((row) => row.guestId));
    const staff = new Map(accounts.map((row) => [row.id, row]));
    const shiftsByStaff = new Map<string, string>();
    let shiftOverlap = 0;
    for (const shift of [...workforce.shifts].sort((a, b) => a.start.localeCompare(b.start))) {
      if ((shiftsByStaff.get(shift.userId) ?? '') > shift.start) shiftOverlap++;
      shiftsByStaff.set(shift.userId, shift.end);
    }
    const issues = {
      ...findings(dataset, experience), profilesDuplicateEmail: duplicateCount(profiles.map((row) => row.email).filter(Boolean)),
      profilesDuplicatePhone: duplicateCount(profiles.map((row) => row.phone).filter(Boolean)),
      duplicateStaffEmails: duplicateCount(accounts.map((row) => row.email.toLowerCase())),
      staffWithoutDepartmentOrRole: accounts.filter((row) => !row.department || !row.assignment?.roleCode).length,
      noCustomerForBooking: dataset.reservations.filter((row) => !ids.has(row.guestId)).length,
      invalidStaffShift: workforce.shifts.filter((row) => staff.get(row.userId)?.assignment?.propertyId !== row.propertyId || row.start >= row.end).length,
      shiftOverlap,
      payrollReconciliation: workforce.drafts.filter((row) => row.rows.reduce((sum, line) => sum + line.serviceCharge, 0) !== row.pool ||
        row.rows.some((line) => line.net !== line.gross - line.insurance - line.tax)).length,
      missingExperienceIdentity: experience.bookings.filter((row) => !ids.has(row.guestId)).length,
      experienceFolioMismatch: experience.bookings.filter((row) => row.folioId && !dataset.folios.some((folio) =>
        folio.id === row.folioId && folio.propertyId === row.propertyId && folio.guestId === row.guestId)).length,
      invalidServiceInterval: experience.bookings.filter((row) => !Number.isFinite(Date.parse(row.start)) ||
        !Number.isFinite(Date.parse(row.end)) || row.start >= row.end).length,
    };
    return { count, records: Object.fromEntries(records.map((row) => [row.collection, row._count._all])),
      loyalty: Object.fromEntries(aggregates.map((row) => [row.loyaltyTier, row._count._all])),
      reservationStatuses: tally(dataset.reservations.map((row) => row.status)),
      folioStatuses: tally(dataset.folios.map((row) => row.status)),
      serviceTypes: tally(experience.bookings.map((row) => row.product)),
      guestAccounts: access.accounts.size, attendance: workforce.shifts.length, payroll: {
        policies: workforce.policies.size, drafts: workforce.drafts.length,
        oneApproval: workforce.drafts.filter((row) => row.manager && !row.accountant).length,
        twoApprovals: workforce.drafts.filter((row) => row.manager && row.accountant).length,
      }, issues };
  }, () => false);
  assert.equal(result.count.customerProfile, 200);
  assert.equal(result.records.reservations, 420);
  assert.equal(result.guestAccounts, 5);
  assert.deepEqual(Object.entries(result.issues).filter(([, value]) => value !== 0), []);
  console.log(JSON.stringify(result, null, 2));
  console.log('AGGREGATE_SHA256', createHash('sha256').update(JSON.stringify(result)).digest('hex'));
}

function tally(values: string[]) {
  return Object.fromEntries([...new Set(values)].sort().map((key) => [key, values.filter((value) => value === key).length]));
}

verify().catch((error: unknown) => {
  console.error(error instanceof assert.AssertionError ? error.message : 'Không thể kiểm tra dữ liệu demo.');
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
