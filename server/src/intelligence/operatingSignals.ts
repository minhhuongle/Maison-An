import { hospitalityRepository as repository } from '../dataAccess/repositories/hospitalityRepository';
import { DailyMetricSnapshot } from '../domain/entities/hospitality';
import { ResolvedScope } from '../domain/services/rbacPolicy';
import { operationsService } from '../application/services/operationsService';

import { addDays, businessDate } from '../domain/services/businessDate';
export { addDays, businessDate } from '../domain/services/businessDate';
const horizon = 14;
const money = (amount: number, currency: string) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency }).format(amount);

export const weekday = (date: string) => new Date(date + 'T00:00:00Z').getUTCDay();
const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((total, row) => total + value(row), 0);
const round = (value: number) => Math.round(value * 10) / 10;
const eligible = (metrics: DailyMetricSnapshot[]) => metrics.filter((row) => row.roomsAvailable > 0);
const occupancy = (metrics: DailyMetricSnapshot[]) => sum(metrics, (row) => row.roomsSold) / sum(metrics, (row) => row.roomsAvailable);
const newest = (metrics: DailyMetricSnapshot[]) => [...metrics].sort((a, b) => a.businessDate.localeCompare(b.businessDate));
const comparable = (metrics: DailyMetricSnapshot[], date: string) => {
  const recent = metrics.slice(-28);
  const sameDay = recent.filter((row) => weekday(row.businessDate) === weekday(date));
  return sameDay.length >= 2 ? sameDay : recent;
};

export function occupancyBacktest(chronologicalHistory: DailyMetricSnapshot[], leadDays: number) {
  const scores: number[][] = [];
  for (const [index, target] of chronologicalHistory.entries()) {
    const cutoff = addDays(target.businessDate, -leadDays);
    const training = chronologicalHistory.slice(0, index).filter((row) => row.businessDate < cutoff);
    if (training.length < 3) continue;
    const actual = target.roomsSold / target.roomsAvailable;
    scores.push([
      occupancy(comparable(training, target.businessDate)),
      occupancy(training.slice(-28)),
      occupancy(training.slice(-1)),
    ].map((guess) => (guess - actual) * 100));
  }
  const score = (index: number) => scores.length ? {
    mae: round(sum(scores, (entry) => Math.abs(entry[index])) / scores.length),
    rmse: round(Math.sqrt(sum(scores, (entry) => entry[index] ** 2) / scores.length)),
  } : null;
  return { leadDays, samples: scores.length, seasonal: score(0), movingAverage: score(1), lastObserved: score(2) };
}

export function forecasts(scope: ResolvedScope) {
  const generatedAt = new Date();
  const timezone = repository.getHotelGroups().find((group) => group.id === scope.user.hotelGroupId)?.timezone;
  const today = businessDate(timezone, generatedAt);
  const metrics = eligible(repository.getDailyMetrics(scope.allowedPropertyIds));
  const reservations = repository.getReservations(scope.allowedPropertyIds).filter((row) => row.status === 'CONFIRMED' || row.status === 'CHECKED_IN');
  return repository.getProperties().filter((property) => scope.allowedPropertyIds.includes(property.id)).map((property) => {
    const history = newest(metrics.filter((row) => row.propertyId === property.id && row.businessDate < today));
    const validation = [1, 7, 14].map((lead) => occupancyBacktest(history, lead));
    const mae = validation[0].seasonal?.mae ?? null;
    const latestActual = history.at(-1)?.businessDate ?? null;
    const days = Array.from({ length: horizon }, (_, index) => {
      const date = addDays(today, index + 1);
      const sample = comparable(history, date);
      const capacity = sample.at(-1)?.roomsAvailable ?? repository.getRooms([property.id]).length;
      const onBooks = sum(reservations.filter((row) => row.propertyId === property.id && row.checkInDate <= date && date < row.checkOutDate),
        (row) => row.rooms.filter((room) => room.status === 'RESERVED' || room.status === 'CHECKED_IN').length);
      const projected = sample.length ? Math.min(capacity, Math.max(onBooks, Math.round(occupancy(sample) * capacity))) : null;
      const sold = sum(sample, (row) => row.roomsSold);
      const revenuePerRoom = sold > 0
        ? sum(sample, (row) => row.roomRevenue + row.fnbRevenue + row.ancillaryRevenue) / sold
        : null;
      return {
        date, onBooks,
        occupancy: projected !== null && capacity > 0 ? round(projected / capacity * 100) : null,
        revenue: projected !== null && revenuePerRoom !== null ? Math.round(projected * revenuePerRoom) : null,
        staffing: projected === null ? null : Math.max(2, Math.ceil(projected / 14) + Math.ceil(projected / 60)),
      };
    });
    return {
      propertyId: property.id, name: property.name, currency: property.currency, latestActual,
      accuracy: mae === null ? null : round(Math.max(0, 100 - mae)),
      errorPoints: mae, samples: validation[0].samples, days, horizon, validation,
      generatedAt: generatedAt.toISOString(), algorithm: 'weekday-28d-with-on-books/v1',
    };
  });
}

export function monthlyRevpar(scope: ResolvedScope) {
  const today = businessDate();
  const month = today.slice(0, 7);
  const metrics = eligible(repository.getDailyMetrics(scope.allowedPropertyIds))
    .filter((row) => row.businessDate.startsWith(month) && row.businessDate <= today);
  return {
    month,
    comparisons: repository.getProperties().filter((row) => scope.allowedPropertyIds.includes(row.id)).map((property) => {
      const sample = metrics.filter((row) => row.propertyId === property.id);
      return {
        propertyId: property.id, name: property.name, currency: property.currency, sampleDays: sample.length,
        revpar: sample.length ? Math.round(sum(sample, (row) => row.roomRevenue) / sum(sample, (row) => row.roomsAvailable)) : null,
        adr: sum(sample, (row) => row.roomsSold) > 0 ? Math.round(sum(sample, (row) => row.roomRevenue) / sum(sample, (row) => row.roomsSold)) : null,
        revenue: sample.length ? sum(sample, (row) => row.roomRevenue + row.fnbRevenue + row.ancillaryRevenue) : null,
      };
    }).sort((first, second) => first.currency.localeCompare(second.currency) || (second.revpar ?? -1) - (first.revpar ?? -1)),
  };
}

export interface RiskSignal {
  id: string;
  propertyId: string;
  type: 'REFUND' | 'DISCOUNT' | 'OTA_CANCELLATION';
  title: string;
  detail: string;
  reference: string;
  detectedAt: string;
}

export function detectRisks(scope: ResolvedScope): RiskSignal[] {
  const properties = repository.getProperties().filter((row) => scope.allowedPropertyIds.includes(row.id));
  const reservations = repository.getReservations(scope.allowedPropertyIds);
  const plans = repository.getRatePlans(scope.allowedPropertyIds);
  const today = businessDate();
  const signals: RiskSignal[] = [];
  for (const property of properties) {
    for (const folio of repository.getFolios([property.id])) {
      for (const refund of folio.refunds) {
        const largeFixedRefund = folio.currency === 'VND' && refund.amount >= 10_000_000;
        if (!largeFixedRefund && (folio.totalPayments <= 0 || refund.amount / folio.totalPayments < 0.3)) continue;
        signals.push({
          id: `refund/${refund.id}`, propertyId: property.id, type: 'REFUND', title: 'Hoàn tiền giá trị lớn',
          detail: `${money(refund.amount, folio.currency)} trên Folio ${folio.folioNumber} · ${refund.method}`,
          reference: refund.id, detectedAt: refund.createdAt,
        });
      }
    }
    const propertyReservations = reservations.filter((row) => row.propertyId === property.id);
    for (const reservation of propertyReservations) {
      if (reservation.reservationType === 'GROUP' || reservation.allotmentId || reservation.status === 'CANCELLED') continue;
      for (const room of reservation.rooms.filter((row) => row.status !== 'CANCELLED')) {
        const plan = plans.find((row) => row.propertyId === property.id && row.roomTypeId === room.roomTypeId &&
          row.code === room.ratePlanCode && row.isActive && row.rateCategory !== 'GROUP' && row.rateCategory !== 'PACKAGE');
        if (!plan || room.nightlyRateSnapshot <= 0) continue;
        const date = reservation.checkInDate;
        const reference = operationsService.resolveRateSnapshot(property.id, room.roomTypeId, plan.id, date).nightlyRate;
        if (reference <= 0 || room.nightlyRateSnapshot >= reference * 0.8) continue;
        signals.push({
          id: `discount/${room.id}/${reference}`, propertyId: property.id, type: 'DISCOUNT', title: 'Giá chốt thấp hơn tham chiếu trên 20%',
          detail: `${reservation.confirmationCode} · ${money(room.nightlyRateSnapshot, property.currency)} so với giá kế hoạch hiện tại ${money(reference, property.currency)}. Kiểm tra lại chính sách tại thời điểm đặt.`,
          reference: reservation.confirmationCode, detectedAt: room.rateSnapshotAt,
        });
      }
    }
    for (const channel of ['BOOKING_COM', 'AGODA', 'EXPEDIA']) {
      const cohort = (start: string, end: string) => propertyReservations.filter((row) =>
        row.bookingChannel === channel && row.createdAt.slice(0, 10) >= start && row.createdAt.slice(0, 10) < end);
      const current = cohort(addDays(today, -7), today);
      const previous = cohort(addDays(today, -14), addDays(today, -7));
      if (current.length < 3 || previous.length < 3) continue;
      const currentRate = current.filter((row) => row.status === 'CANCELLED').length / current.length;
      const previousRate = previous.filter((row) => row.status === 'CANCELLED').length / previous.length;
      if (Math.round((currentRate - previousRate) * 10_000) < 2000 || currentRate < previousRate * 1.5) continue;
      signals.push({
        id: `ota/${property.id}/${channel}/${today}`, propertyId: property.id, type: 'OTA_CANCELLATION', title: 'Tỷ lệ hủy OTA tăng đột biến',
        detail: `${channel} · ${round(previousRate * 100)}% (${previous.length} đơn) → ${round(currentRate * 100)}% (${current.length} đơn), theo hai nhóm đặt phòng 7 ngày.`,
        reference: channel, detectedAt: today,
      });
    }
  }
  return signals.sort((first, second) => second.detectedAt.localeCompare(first.detectedAt));
}

