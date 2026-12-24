import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import type { Property, Room } from '../../domain/entities/hospitality';
import { addDays, businessDate } from '../../domain/services/businessDate';

export function propertyBusinessDate(property: Property) {
  const timeZone = repo.getHotelGroups().find((group) => group.id === property.hotelGroupId)?.timezone ?? 'Asia/Ho_Chi_Minh';
  return businessDate(timeZone);
}

export const sellableRoom = (room: Room) =>
  room.occupancyStatus !== 'OUT_OF_ORDER' && room.availabilityStatus !== 'BLOCKED';

export function roomAvailability(property: Property, roomTypeId: string, from: string, until: string,
    options: { excludeReservationId?: string; useAllotmentId?: string } = {}) {
  const rooms = repo.getRooms([property.id]).filter((room) => room.roomTypeId === roomTypeId && sellableRoom(room));
  const reservations = repo.getReservations([property.id]).filter((row) =>
    row.id !== options.excludeReservationId && (row.status === 'CONFIRMED' || row.status === 'CHECKED_IN') &&
    row.checkInDate < until && from < row.checkOutDate);
  const blocks = repo.getRoomBlocks([property.id]).filter((row) => row.status === 'ACTIVE' && row.startDate < until && from < row.endDate);
  const allotments = repo.getGroupAllotments([property.id]).filter((row) =>
    row.id !== options.useAllotmentId && row.status === 'ACTIVE' && row.roomTypeId === roomTypeId);
  const today = propertyBusinessDate(property);
  let result = rooms.length;
  const assignable = new Set(rooms.map((room) => room.id));
  const checkpoints = new Set([from, ...reservations.flatMap((row) => [row.checkInDate, row.checkOutDate]),
    ...[...blocks, ...allotments].flatMap((row) => [row.startDate, row.endDate]),
    ...rooms.flatMap((room) => room.checkOutDate ? [room.checkOutDate] : [])]);
  for (const day of checkpoints) {
    if (day < from || day >= until) continue;
    const daily = reservations.filter((row) => row.checkInDate <= day && day < row.checkOutDate);
    const reserved = daily.flatMap((row) => row.rooms.filter((item) =>
      item.roomTypeId === roomTypeId && (item.status === 'RESERVED' || item.status === 'CHECKED_IN')));
    const occupiedWithReservation = new Set(reserved.filter((item) => item.status === 'CHECKED_IN').map((item) => item.roomId));
    const assigned = new Set(reserved.map((item) => item.roomId));
    let eligible = 0;
    for (const room of rooms) {
      const unavailable = blocks.some((block) => block.roomId === room.id && block.startDate <= day && day < block.endDate) ||
        room.occupancyStatus === 'OCCUPIED' && day < (room.checkOutDate ?? '9999-12-31') && !occupiedWithReservation.has(room.id);
      if (!unavailable) eligible++;
      if (unavailable || assigned.has(room.id)) assignable.delete(room.id);
    }
    const groupHold = allotments.filter((row) => row.startDate <= day && day < row.endDate && today <= row.cutoffDate)
      .reduce((sum, row) => sum + Math.max(0, row.allocatedRooms - row.pickedUpRooms - row.releasedRooms), 0);
    result = Math.min(result, eligible - reserved.length - groupHold);
  }
  return { available: Math.max(0, result), assignable };
}

export function reconcileRoomInventory(property: Property, date: string) {
  const rooms = repo.getRooms([property.id]);
  const configuredRoomTypes = repo.getRoomTypes([property.id]);
  const configured = rooms.length;
  return {
    propertyId: property.id, businessDate: date, declared: property.totalRooms, configured,
    configuredSellable: rooms.filter(sellableRoom).length,
    availableForNight: configuredRoomTypes.reduce((count, room) =>
      count + roomAvailability(property, room.id, date, addDays(date, 1)).available, 0),
    outOfOrder: rooms.filter((room) => room.occupancyStatus === 'OUT_OF_ORDER').length,
    difference: property.totalRooms - configured,
    requiresReconciliation: property.totalRooms !== configured,
  };
}

