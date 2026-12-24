import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { ROLE_DEFINITIONS } from '../../domain/services/rbacPolicy';

export const departments = ['Executive Office', 'Front Office', 'Housekeeping', 'Engineering', 'Food & Beverage', 'Finance', 'Sales & Events', 'Inventory'] as const;
export const requestableRoles = [
  { id: 'BRAND_MANAGER', name: 'Quản lý thương hiệu', department: 'Executive Office' },
  { id: 'PROPERTY_GM', name: 'General Manager (GM)', department: 'Executive Office' },
  { id: 'DEPARTMENT_MANAGER', name: 'Quản lý bộ phận', department: 'Housekeeping' },
  { id: 'STAFF', name: 'Nhân viên (Lễ tân, Buồng phòng, Dịch vụ)', department: 'Front Office' },
  { id: 'FINANCE_AUDITOR', name: 'Kế toán / Kiểm toán', department: 'Finance' },
] as const;

export class AccountError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

export const registrableProperty = {
  status: 'OPERATIONAL',
  hotelGroup: {
    status: 'ACTIVE',
    assignments: { some: { roleCode: 'GROUP_OWNER', scopeLevel: 'GROUP', user: { status: 'ACTIVE', isActive: true } } },
  },
} satisfies Prisma.PropertyWhereInput;

export function normalizeEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 150 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}
export function textField(value: unknown, max = 120) {
  return typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= max ? value.trim() : '';
}

interface Setup {
  groupName: string;
  brandName: string;
  propertyName: string;
  city: string;
  propertyType: 'CITY_HOTEL' | 'RESORT' | 'BOUTIQUE';
  roomCount: number;
}
export function setupDetails(value: unknown): Setup {
  if (!value || typeof value !== 'object') throw new AccountError(400, 'Nhập thông tin tập đoàn và cơ sở đầu tiên.');
  const fields = value as Record<string, unknown>;
  const groupName = textField(fields.groupName);
  const brandName = textField(fields.brandName);
  const propertyName = textField(fields.propertyName);
  const city = textField(fields.city);
  const propertyType = fields.propertyType ?? 'CITY_HOTEL';
  const roomCount = fields.roomCount;
  if (!groupName || !brandName || !propertyName || !city ||
    (propertyType !== 'CITY_HOTEL' && propertyType !== 'RESORT' && propertyType !== 'BOUTIQUE') ||
    typeof roomCount !== 'number' || !Number.isInteger(roomCount) || roomCount < 1 || roomCount > 1000) {
    throw new AccountError(400, 'Nhập đủ thông tin tập đoàn, thương hiệu, cơ sở, địa điểm và số phòng từ 1 đến 1.000.');
  }
  return { groupName, brandName, propertyName, city, propertyType, roomCount };
}

export async function createFirstOrganization(tx: Prisma.TransactionClient, data: Setup) {
  const groupId = randomUUID();
  const codes = groupId.slice(0, 8).toUpperCase();
  await tx.hotelGroup.create({ data: {
    id: groupId, code: `LUX-${codes}`, name: data.groupName, legalName: data.groupName, headquarters: data.city,
    baseCurrency: 'VND', timezone: 'Asia/Ho_Chi_Minh', status: 'ACTIVE',
  } });
  const brand = await tx.brand.create({ data: {
    hotelGroupId: groupId, code: 'BRAND-01', name: data.brandName, positioning: '', accentColor: '#B8860B', description: '', status: 'ACTIVE',
  } });
  const property = await tx.property.create({ data: {
    hotelGroupId: groupId, brandId: brand.id, code: 'PROP-01', name: data.propertyName, propertyType: data.propertyType,
    starRating: 0, city: data.city, country: 'Việt Nam', address: data.city, currency: 'VND', totalRooms: data.roomCount,
    checkInTime: '14:00', checkOutTime: '12:00', status: 'OPERATIONAL',
  } });
  const floorCount = Math.ceil(data.roomCount / 20);
  const building = await tx.building.create({ data: { propertyId: property.id, code: 'A', name: 'Tòa A', totalFloors: floorCount } });
  const type = await tx.roomType.create({ data: {
    propertyId: property.id, code: 'STD', name: 'Phòng tiêu chuẩn', category: 'DELUXE', areaSqm: 0, bedConfig: '', baseRate: 0,
  } });
  const floors = Array.from({ length: floorCount }, (_, index) => ({
    id: randomUUID(), propertyId: property.id, buildingId: building.id, floorNumber: index + 1, name: `Tầng ${index + 1}`,
  }));
  await tx.floor.createMany({ data: floors });
  await tx.room.createMany({ data: Array.from({ length: data.roomCount }, (_, index) => {
    const floor = floors[Math.floor(index / 20)];
    return {
      propertyId: property.id, buildingId: building.id, floorId: floor.id, roomTypeId: type.id,
      roomNumber: `${floor.floorNumber}${String(index % 20 + 1).padStart(2, '0')}`,
      occupancyStatus: 'VACANT', housekeepingStatus: 'CLEAN', availabilityStatus: 'OPEN',
      viewType: '', currentRate: 0, lastInspectedAt: new Date().toISOString(),
    };
  }) });
  for (const role of Object.values(ROLE_DEFINITIONS)) {
    await tx.role.upsert({ where: { code: role.code }, create: role, update: {} });
  }
  return groupId;
}

