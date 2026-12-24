import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { databaseUrl } from './paths.mjs';

const input = process.argv[2];
if (!input || !existsSync(resolve(input))) throw new Error('Usage: node inventory-report.mjs EXISTING_SNAPSHOT.db');
const db = new PrismaClient({ datasourceUrl: databaseUrl(resolve(input)) });
try {
  const report = await db.$transaction(async (tx) => {
    const [properties, rooms, tables, bookings, finance, workforce] = await Promise.all([
      tx.property.findMany({ select: { id: true, code: true, totalRooms: true } }),
      tx.room.groupBy({ by: ['propertyId', 'occupancyStatus', 'availabilityStatus'], _count: true }),
      Promise.all([tx.customerProfile.count(), tx.user.count(), tx.auditLog.count(), tx.room.count()]),
      tx.businessRecord.groupBy({ by: ['collection'], _count: true }),
      tx.businessRecord.findMany({ where: { collection: { in: ['folios', 'dailyMetrics'] } },
        select: { collection: true, propertyId: true, payload: true } }),
      tx.workspaceState.findUnique({ where: { namespace: 'workforce' }, select: { payload: true } }),
    ]);
    const ledger = new Map();
    for (const row of finance) {
      const id = row.propertyId ?? 'UNKNOWN';
      const aggregate = ledger.get(id) ?? { roomRevenue: 0n, fnbRevenue: 0n, ancillaryRevenue: 0n, collections: 0n, refunds: 0n,
        payments: 0, refundCount: 0 };
      if (row.collection === 'dailyMetrics') {
        aggregate.roomRevenue += BigInt(row.payload.roomRevenue);
        aggregate.fnbRevenue += BigInt(row.payload.fnbRevenue);
        aggregate.ancillaryRevenue += BigInt(row.payload.ancillaryRevenue);
      } else {
        const payments = row.payload.payments ?? [], refunds = row.payload.refunds ?? [];
        aggregate.collections += payments.reduce((sum, payment) => sum + BigInt(payment.amount), 0n);
        aggregate.refunds += refunds.reduce((sum, refund) => sum + BigInt(refund.amount), 0n);
        aggregate.payments += payments.length;
        aggregate.refundCount += refunds.length;
      }
      ledger.set(id, aggregate);
    }
    return {
      customers: tables[0], personnel: tables[1], auditRecords: tables[2], rooms: tables[3],
      collections: Object.fromEntries(bookings.map(({ collection, _count }) => [collection, _count])),
      workforce: { shifts: workforce?.payload.shifts?.length ?? 0, payroll: workforce?.payload.drafts?.length ?? 0 },
      finance: properties.map(({ id, code }) => ({
        property: code, ...Object.fromEntries(Object.entries(ledger.get(id) ?? {}).map(([key, value]) =>
          [key, typeof value === 'bigint' ? value.toString() : value])),
      })),
      inventory: properties.map((property) => {
        const rows = rooms.filter((room) => room.propertyId === property.id);
        const count = (list) => list.reduce((sum, row) => sum + row._count, 0);
        const configured = count(rows);
        return { property: property.code, declared: property.totalRooms, configured,
          availableStatus: count(rows.filter((row) => row.occupancyStatus === 'VACANT' && row.availabilityStatus !== 'BLOCKED')),
          outOfOrder: count(rows.filter((row) => row.occupancyStatus === 'OUT_OF_ORDER')), gap: property.totalRooms - configured };
      }),
    };
  });
  console.log(JSON.stringify(report, null, 2));
} finally { await db.$disconnect(); }

