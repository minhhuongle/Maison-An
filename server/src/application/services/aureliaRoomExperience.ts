import { randomUUID } from 'node:crypto';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import type { Property } from '../../domain/entities/hospitality';
import { aureliaAccess } from './aureliaAccess';
import { notifyAurelia } from './aureliaBooking';
import { choice, field, type BusinessInput } from './businessValidation';
import { experienceState } from './experienceState';
import { NotFoundError, ValidationError } from './operationsService';

const actions = ['HOUSEKEEPING', 'PILLOW_MENU', 'BREAKFAST'] as const;
const labels: Record<typeof actions[number], string> = {
  HOUSEKEEPING: 'Yêu cầu dọn phòng', PILLOW_MENU: 'Yêu cầu menu gối ngủ', BREAKFAST: 'Yêu cầu bữa sáng tại giường',
};
const checkedIn = (site: Property, guestId: string) => repo.getStayRecords([site.id])
  .filter((stay) => stay.guestId === guestId && stay.status === 'CHECKED_IN');

export function aureliaRoomExperience(site: Property, token: string | undefined) {
  const guest = aureliaAccess.me(site, token);
  return { signedIn: Boolean(guest), stays: guest ? checkedIn(site, guest.id).map((stay) => ({
    id: stay.id, roomNumber: stay.roomNumber, housekeepingStatus: repo.findRoomById(stay.roomId)?.housekeepingStatus ?? 'UNKNOWN',
  })) : [] };
}

export function requestAureliaRoomService(site: Property, token: string | undefined, input: BusinessInput) {
  const guest = aureliaAccess.guest(site, token);
  const action = choice(input, 'action', actions), stayId = field(input, 'stayId', 100);
  const stay = checkedIn(site, guest.id).find((item) => item.id === stayId);
  if (!stay) throw new NotFoundError('Không tìm thấy phòng đang lưu trú của tài khoản này.');
  const message = labels[action] + ' · Phòng ' + stay.roomNumber;
  const requests = experienceState().requests;
  const pending = requests.filter((row) => row.guestId === guest.id && row.propertyId === site.id && !row.resolvedAt);
  const prior = pending.find((row) => row.message === message);
  if (prior) return { reference: prior.id.slice(0, 8).toUpperCase(), existing: true };
  if (pending.length >= 5) throw new ValidationError('Vui lòng kiểm tra các yêu cầu đang được xử lý.');
  const request = { id: randomUUID(), propertyId: site.id, guestId: guest.id, message, createdAt: new Date().toISOString() };
  requests.unshift(request);
  notifyAurelia(site, 'CHECKOUT', message, 'Khách đang lưu trú gửi yêu cầu. Mở mục Phản hồi khách hàng để tiếp nhận.');
  return { reference: request.id.slice(0, 8).toUpperCase(), existing: false };
}

