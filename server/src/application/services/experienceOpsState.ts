import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import type { Property } from '../../domain/entities/hospitality';
import { businessDate } from '../../domain/services/businessDate';
import { experienceState } from './experienceState';

export interface WeatherHour { at: string; code: number; rain: number; temperature: number }
export interface WeatherForecast { updatedAt: string; hours: WeatherHour[] }
export interface LoungeProposal {
  id: string; propertyId: string; cabanaId: string; day: string; start: string; end: string;
  time: string; tableId: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'BOOKED';
  expiresAt?: string; reviewedBy?: string; reviewedAt?: string;
}
export const experienceOpsState = () => workspaceAttribute('experienceOperations', () => ({
  weather: new Map<string, WeatherForecast>(), lounge: [] as LoungeProposal[],
  sentEvening: new Map<string, string>(),
}));
export const propertyDay = (property: Property) => businessDate(repo.getHotelGroups().find((group) => group.id === property.hotelGroupId)?.timezone);
export const localTime = (day: string, time: string) => new Date(day + 'T' + time + ':00+07:00').toISOString();
export const overlaps = (a: string, b: string, start: string, end: string) => a < end && start < b;

export function dayPassPolicy(property: Property, day: string) {
  const ids = [property.id];
  const metric = repo.getDailyMetrics(ids).find((row) => row.businessDate === day && row.roomsAvailable > 0);
  const live = day === propertyDay(property);
  const rooms = live ? repo.getRooms(ids).filter((room) => room.occupancyStatus !== 'OUT_OF_ORDER' && (room.availabilityStatus !== 'BLOCKED' || room.occupancyStatus === 'OCCUPIED')) : [];
  const actual = rooms.filter((room) => room.occupancyStatus === 'OCCUPIED').length;
  const reserved = repo.getReservations(ids).filter((row) => (row.status === 'CONFIRMED' || row.status === 'CHECKED_IN') &&
    row.checkInDate <= day && day < row.checkOutDate).reduce((count, row) => count + row.rooms.filter((room) =>
      room.status === 'RESERVED' || room.status === 'CHECKED_IN').length, 0);
  const available = live && rooms.length ? rooms.length : property.totalRooms;
  const fraction = metric ? metric.roomsSold / metric.roomsAvailable : available > 0 ? (live && rooms.length ? actual : reserved) / available : null;
  return { percent: fraction === null ? null : Math.min(100, Math.round(fraction * 1000) / 10), blocked: fraction !== null && fraction > 0.8,
    basis: metric ? 'SNAPSHOT' : live && rooms.length ? 'ROOM_RACK' : 'BOOKINGS' };
}

export function activeLoungeHolds(propertyId: string, day: string) {
  const now = new Date().toISOString();
  const confirmed = new Set(experienceState().bookings.filter((row) => row.propertyId === propertyId && row.status === 'CONFIRMED').map((row) => row.id));
  return experienceOpsState().lounge.filter((row) => row.propertyId === propertyId && row.day === day &&
    row.status === 'APPROVED' && row.expiresAt && row.expiresAt > now && confirmed.has(row.cabanaId));
}

