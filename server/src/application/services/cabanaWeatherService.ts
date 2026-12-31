import { randomUUID } from 'node:crypto';
import { runWorkspace } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import type { ExperienceBooking } from '../../domain/entities/experience';
import type { Property } from '../../domain/entities/hospitality';
import type { ResolvedScope } from '../../domain/services/rbacPolicy';
import { addDays } from '../../domain/services/businessDate';
import { canManageAutomation, auditAutomation } from './automationState';
import { choice, field, type BusinessInput } from './businessValidation';
import { experienceState } from './experienceState';
import { experienceService, guestContacts, operationalProperty } from './experienceService';
import { activeLoungeHolds, experienceOpsState, localTime, overlaps, type WeatherForecast, type WeatherHour } from './experienceOpsState';
import { ForbiddenError } from './dashboardService';
import { assertPropertyInScope, NotFoundError, ValidationError } from './operationsService';

const coordinates: Record<string, [number, number]> = { LGS: [10.7769, 106.7009], LGH: [21.0285, 105.8542], LPQ: [10.225, 103.957] };
const key = () => process.env.MAISONAN_OPEN_METEO_API_KEY?.trim();
const enabled = () => Boolean(key() || (process.env.NODE_ENV !== 'production' && process.env.MAISONAN_WEATHER_DEMO === '1'));
const minute = 60_000;
const isAdverse = (hour: WeatherHour) => hour.code >= 51 || [45, 48].includes(hour.code) || hour.rain >= 60;

function location(property: Property): [number, number] | undefined {
  let value: unknown;
  try { value = JSON.parse(process.env.MAISONAN_WEATHER_COORDINATES || '{}')[property.code]; }
  catch { return coordinates[property.code]; }
  return Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) && Math.abs(value[0]) <= 90 && Math.abs(value[1]) <= 180
    ? [value[0], value[1]] : coordinates[property.code];
}

export async function fetchForecast(point: [number, number]): Promise<WeatherForecast> {
  const apiKey = key();
  const base = apiKey ? 'https://customer-api.open-meteo.com/v1/forecast' : 'https://api.open-meteo.com/v1/forecast';
  const query = new URLSearchParams({ latitude: String(point[0]), longitude: String(point[1]), timezone: 'Asia/Ho_Chi_Minh',
    hourly: 'temperature_2m,precipitation_probability,weather_code', forecast_days: '7' });
  if (apiKey) query.set('apikey', apiKey);
  const response = await fetch(base + '?' + query, { signal: AbortSignal.timeout(8_000), redirect: 'error' });
  if (!response.ok) throw new Error('Weather forecast unavailable');
  const data = await response.json() as { hourly?: { time: string[]; temperature_2m: number[]; precipitation_probability: number[]; weather_code: number[] } };
  if (!Array.isArray(data.hourly?.time)) throw new Error('Invalid weather data');
  const hourly = data.hourly;
  const hours = hourly.time.flatMap((time, index) => {
    const [day, clock] = time.split('T');
    const temperature = hourly.temperature_2m?.[index], rain = hourly.precipitation_probability?.[index], code = hourly.weather_code?.[index];
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time) || !Number.isFinite(Date.parse(time + ':00+07:00')) ||
      ![temperature, rain, code].every(Number.isFinite)) return [];
    return [{ at: localTime(day, clock), temperature, rain, code }];
  });
  if (!hours.length) throw new Error('Empty weather forecast');
  return { updatedAt: new Date().toISOString(), hours };
}

export function forecastFor(propertyId: string, day: string) {
  const forecast = experienceOpsState().weather.get(propertyId);
  const fresh = forecast && Date.now() - Date.parse(forecast.updatedAt) < 90 * minute;
  const start = localTime(day, '00:00'), end = localTime(addDays(day, 1), '00:00');
  const hours = fresh ? forecast.hours.filter((hour) => start <= hour.at && hour.at < end).map((hour) => ({ ...hour, adverse: isAdverse(hour) })) : [];
  return { status: hours.length ? 'READY' : enabled() ? 'UNAVAILABLE' : 'UNCONFIGURED', hours, updatedAt: forecast?.updatedAt };
}

function warning(row: ExperienceBooking) {
  return forecastFor(row.propertyId, row.day).hours.some((hour) => hour.adverse &&
    overlaps(hour.at, new Date(Date.parse(hour.at) + 60 * minute).toISOString(), row.start, row.end));
}

function alternative(property: Property, booking: ExperienceBooking) {
  const availability = experienceService.availability(property, booking.day);
  const now = new Date().toISOString();
  const ranked = availability.tea.map((slot) => ({ slot, start: localTime(booking.day, slot.time) }))
    .filter((item) => item.start > now)
    .sort((a, b) => Math.abs(Date.parse(a.start) - Date.parse(booking.start)) - Math.abs(Date.parse(b.start) - Date.parse(booking.start)));
  for (const { slot, start } of ranked) {
    const table = slot.tables.find((row) => row.area === 'LOUNGE' && row.available && row.capacity >= booking.people);
    if (table) {
      const end = new Date(Math.min(Date.parse(start) + 60 * minute, Date.parse(localTime(booking.day, '17:30')))).toISOString();
      return { start, end, tableId: table.id, time: slot.time };
    }
  }
}

export function refreshLoungeProposals(property: Property) {
  const proposals = experienceOpsState().lounge;
  const now = new Date().toISOString();
  const bookings = experienceState().bookings.filter((row) => row.propertyId === property.id && row.product === 'CABANA' && row.status === 'CONFIRMED' && row.start > now);
  const eligible = new Set(bookings.map((row) => row.id));
  for (const row of proposals.filter((row) => row.propertyId === property.id && (row.status === 'PENDING' || row.status === 'APPROVED'))) {
    if (!eligible.has(row.cabanaId) || row.start <= now || (row.status === 'APPROVED' && row.expiresAt! <= now)) row.status = 'EXPIRED';
  }
  for (const booking of bookings) {
    const previous = proposals.find((row) => row.cabanaId === booking.id);
    if (previous && previous.status !== 'PENDING' && !(previous.status === 'EXPIRED' && !previous.reviewedAt)) continue;
    if (forecastFor(property.id, booking.day).status !== 'READY') continue;
    const next = warning(booking) ? alternative(property, booking) : undefined;
    if (previous && next) Object.assign(previous, next, { status: 'PENDING' });
    if (!previous && next) proposals.unshift({ ...next, id: randomUUID(), propertyId: property.id, day: booking.day, cabanaId: booking.id, status: 'PENDING' });
    if (previous && !next) previous.status = 'EXPIRED';
  }
}

export function decideLounge(scope: ResolvedScope, input: BusinessInput) {
  if (!canManageAutomation(scope)) throw new ForbiddenError('Cần quyền quản lý cơ sở để duyệt giữ bàn.');
  const proposal = experienceOpsState().lounge.find((row) => row.id === field(input, 'id'));
  if (!proposal) throw new NotFoundError('Không tìm thấy đề xuất.');
  assertPropertyInScope(scope, proposal.propertyId);
  const decision = choice(input, 'decision', ['APPROVE', 'REJECT'] as const);
  if (proposal.status !== 'PENDING') throw new ValidationError('Đề xuất đã được xử lý.');
  if (decision === 'APPROVE') {
    const booking = experienceState().bookings.find((row) => row.id === proposal.cabanaId && row.status === 'CONFIRMED');
    const property = operationalProperty(proposal.propertyId);
    const next = booking && Date.parse(booking.start) > Date.now() && warning(booking) && alternative(property, booking);
    if (!next || next.tableId !== proposal.tableId || next.start !== proposal.start || input.tableId !== proposal.tableId || input.start !== proposal.start) {
      throw new ValidationError('Thời tiết hoặc bàn giữ đã thay đổi. Hãy tải lại đề xuất.');
    }
    proposal.expiresAt = new Date(Math.min(Date.now() + 45 * minute, Date.parse(proposal.start))).toISOString();
  }
  proposal.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  proposal.reviewedBy = scope.user.fullName;
  proposal.reviewedAt = new Date().toISOString();
  auditAutomation(scope, proposal.propertyId, 'CABANA_LOUNGE_' + decision, proposal.id);
  return proposal;
}

export function confirmLoungeHold(scope: ResolvedScope, input: BusinessInput) {
  const proposal = experienceOpsState().lounge.find((row) => row.id === field(input, 'id'));
  if (!proposal) throw new NotFoundError('Không tìm thấy bàn giữ.');
  assertPropertyInScope(scope, proposal.propertyId);
  if (input.guestAccepted !== true) throw new ValidationError('Ghi nhận khách đồng ý đặt và thanh toán trước khi xác nhận bàn.');
  if (!activeLoungeHolds(proposal.propertyId, proposal.day).some((row) => row.id === proposal.id)) throw new ValidationError('Bàn giữ đã hết hiệu lực.');
  const original = experienceState().bookings.find((row) => row.id === proposal.cabanaId)!;
  const property = operationalProperty(proposal.propertyId);
  const guest = guestContacts(property).find((item) => item.id === original.guestId);
  if (!guest) throw new ValidationError('Thiếu thông tin khách cho bàn giữ.');
  const booked = experienceService.bookHeld(scope, property, guest, {
    product: choice(input, 'product', ['CLASSIC', 'ROYAL', 'HERBAL'] as const), people: original.people, day: proposal.day,
    time: proposal.time, resourceId: proposal.tableId, area: 'LOUNGE', allergies: original.allergies,
  }, proposal.id);
  proposal.status = 'BOOKED';
  auditAutomation(scope, property.id, 'CABANA_LOUNGE_BOOKED', proposal.id);
  return booked;
}

let running = false;
async function poll() {
  if (running || !enabled()) return;
  running = true;
  try {
    const sites = await runWorkspace(undefined, async () => repo.getProperties().filter((site) => site.status === 'OPERATIONAL' && site.currency === 'VND')
      .flatMap((site) => { const point = location(site); return point ? [{ id: site.id, point }] : []; }));
    const responses = await Promise.allSettled(sites.map(async (site) => ({ id: site.id, forecast: await fetchForecast(site.point) })));
    await runWorkspace(undefined, async () => {
      for (const result of responses) if (result.status === 'fulfilled') experienceOpsState().weather.set(result.value.id, result.value.forecast);
      for (const site of repo.getProperties().filter((item) => sites.some(({ id }) => id === item.id))) refreshLoungeProposals(site);
    });
  } finally { running = false; }
}

export function startCabanaWeather() {
  const refresh = () => void poll().catch(() => console.warn('Maison An weather refresh unavailable'));
  refresh();
  setInterval(refresh, 15 * minute).unref();
}

