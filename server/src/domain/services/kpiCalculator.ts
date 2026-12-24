import {
  BookingChannel,
  Brand,
  ChannelRevenueBreakdown,
  DailyMetricSnapshot,
  Property,
} from '../entities/hospitality';

export interface ExecutiveKpis {
  occupancyRate: number;
  occupancyDelta: number;
  totalRevenue: number;
  revenueDeltaPct: number;
  adr: number;
  adrDeltaPct: number;
  revpar: number;
  revparDeltaPct: number;
  roomsAvailable: number;
  roomsSold: number;
  directSharePct: number;
}

export interface PropertyRevenuePoint {
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  brandName: string;
  roomRevenue: number;
  fnbRevenue: number;
  ancillaryRevenue: number;
  totalRevenue: number;
  occupancyRate: number;
  adr: number;
  revpar: number;
}

export interface ChannelRevenuePoint {
  channel: BookingChannel;
  channelLabel: string;
  revenue: number;
  bookings: number;
  roomNights: number;
  sharePct: number;
  avgCommissionPct: number;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  occupancyRate: number;
  totalRevenue: number;
  adr: number;
  revpar: number;
}

function roundTo(val: number, decimals = 1): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function computeExecutiveKpis(
  snapshots: DailyMetricSnapshot[],
  latestDate: string,
  previousDate: string
): ExecutiveKpis {
  const current = snapshots.filter((s) => s.businessDate === latestDate);
  const previous = snapshots.filter((s) => s.businessDate === previousDate);

  const sumMetrics = (rows: DailyMetricSnapshot[]) => {
    const roomsAvailable = rows.reduce((acc, r) => acc + r.roomsAvailable, 0);
    const roomsSold = rows.reduce((acc, r) => acc + r.roomsSold, 0);
    const roomRevenue = rows.reduce((acc, r) => acc + r.roomRevenue, 0);
    const fnbRevenue = rows.reduce((acc, r) => acc + r.fnbRevenue, 0);
    const ancillaryRevenue = rows.reduce((acc, r) => acc + r.ancillaryRevenue, 0);
    const totalRevenue = roomRevenue + fnbRevenue + ancillaryRevenue;
    const occupancyRate = roomsAvailable > 0 ? (roomsSold / roomsAvailable) * 100 : 0;
    const adr = roomsSold > 0 ? roomRevenue / roomsSold : 0;
    const revpar = roomsAvailable > 0 ? roomRevenue / roomsAvailable : 0;
    const weightedDirect =
      rows.length > 0
        ? rows.reduce((acc, r) => acc + r.directSharePct * r.roomsSold, 0) /
          Math.max(1, roomsSold)
        : 0;

    return {
      roomsAvailable,
      roomsSold,
      totalRevenue,
      occupancyRate,
      adr,
      revpar,
      directSharePct: weightedDirect,
    };
  };

  const curr = sumMetrics(current);
  const prev = sumMetrics(previous);

  const pctChange = (c: number, p: number) =>
    p > 0 ? roundTo(((c - p) / p) * 100, 1) : 0;

  return {
    occupancyRate: roundTo(curr.occupancyRate, 1),
    occupancyDelta: roundTo(curr.occupancyRate - prev.occupancyRate, 1),
    totalRevenue: Math.round(curr.totalRevenue),
    revenueDeltaPct: pctChange(curr.totalRevenue, prev.totalRevenue),
    adr: Math.round(curr.adr),
    adrDeltaPct: pctChange(curr.adr, prev.adr),
    revpar: Math.round(curr.revpar),
    revparDeltaPct: pctChange(curr.revpar, prev.revpar),
    roomsAvailable: curr.roomsAvailable,
    roomsSold: curr.roomsSold,
    directSharePct: roundTo(curr.directSharePct, 1),
  };
}

export function aggregatePropertyRevenue(
  snapshots: DailyMetricSnapshot[],
  properties: Property[],
  brands: Brand[],
  latestDate: string
): PropertyRevenuePoint[] {
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  return properties.map((prop) => {
    const row = snapshots.find(
      (s) => s.propertyId === prop.id && s.businessDate === latestDate
    );
    const roomRevenue = row?.roomRevenue ?? 0;
    const fnbRevenue = row?.fnbRevenue ?? 0;
    const ancillaryRevenue = row?.ancillaryRevenue ?? 0;
    const totalRevenue = roomRevenue + fnbRevenue + ancillaryRevenue;
    const roomsAvailable = row?.roomsAvailable || prop.totalRooms;
    const roomsSold = row?.roomsSold ?? 0;

    return {
      propertyId: prop.id,
      propertyCode: prop.code,
      propertyName: prop.name,
      brandName: brandMap.get(prop.brandId)?.name ?? 'Aurelia',
      roomRevenue,
      fnbRevenue,
      ancillaryRevenue,
      totalRevenue,
      occupancyRate: roomsAvailable > 0 ? roundTo((roomsSold / roomsAvailable) * 100, 1) : 0,
      adr: roomsSold > 0 ? Math.round(roomRevenue / roomsSold) : 0,
      revpar: roomsAvailable > 0 ? Math.round(roomRevenue / roomsAvailable) : 0,
    };
  });
}

export function aggregateChannelRevenue(
  rows: ChannelRevenueBreakdown[]
): ChannelRevenuePoint[] {
  const grouped = new Map<BookingChannel, ChannelRevenueBreakdown[]>();
  for (const row of rows) {
    const existing = grouped.get(row.channel) ?? [];
    existing.push(row);
    grouped.set(row.channel, existing);
  }

  const totalRevenue = rows.reduce((sum, r) => sum + r.revenue, 0);

  return Array.from(grouped.entries())
    .map(([channel, items]) => {
      const revenue = items.reduce((s, i) => s + i.revenue, 0);
      const bookings = items.reduce((s, i) => s + i.bookings, 0);
      const roomNights = items.reduce((s, i) => s + i.roomNights, 0);
      const avgCommissionPct =
        items.reduce((s, i) => s + i.commissionPct * i.revenue, 0) /
        Math.max(1, revenue);

      return {
        channel,
        channelLabel: items[0].channelLabel,
        revenue,
        bookings,
        roomNights,
        sharePct: totalRevenue > 0 ? roundTo((revenue / totalRevenue) * 100, 1) : 0,
        avgCommissionPct: roundTo(avgCommissionPct, 1),
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

export function aggregateDailyTrend(
  snapshots: DailyMetricSnapshot[]
): DailyTrendPoint[] {
  const byDate = new Map<string, DailyMetricSnapshot[]>();
  for (const s of snapshots) {
    const arr = byDate.get(s.businessDate) ?? [];
    arr.push(s);
    byDate.set(s.businessDate, arr);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, rows]) => {
      const avail = rows.reduce((s, r) => s + r.roomsAvailable, 0);
      const sold = rows.reduce((s, r) => s + r.roomsSold, 0);
      const roomRev = rows.reduce((s, r) => s + r.roomRevenue, 0);
      const totalRev = rows.reduce(
        (s, r) => s + r.roomRevenue + r.fnbRevenue + r.ancillaryRevenue,
        0
      );
      const [, month, day] = date.split('-');
      return {
        date,
        label: `${day}/${month}`,
        occupancyRate: avail > 0 ? roundTo((sold / avail) * 100, 1) : 0,
        totalRevenue: Math.round(totalRev),
        adr: sold > 0 ? Math.round(roomRev / sold) : 0,
        revpar: avail > 0 ? Math.round(roomRev / avail) : 0,
      };
    });
}
