import { isDemoIdentity } from '../demoIdentity';
import { runWorkspace, workspace, workspaceAttribute } from './workspaceStore';
import { experienceState } from '../../application/services/experienceState';
import { addDays, businessDate } from '../../domain/services/businessDate';
import { ExperienceBooking, packages } from '../../domain/entities/experience';
import { Folio, Property, Reservation, StayRecord } from '../../domain/entities/hospitality';

const sampleNames = ['Vũ Mai Ánh', 'Lương Nhật Nam', 'Đỗ Hải Yến', 'Lý Minh Quân', 'Tạ Bảo Ngọc',
  'Trịnh Phương Vy', 'Hoàng Gia Hân', 'Ngô Trọng Phúc', 'Văn Bích Châu', 'Mai Thiên Kim',
  'Phan Tường Vi', 'Nguyễn Quốc Thành', 'Lê Minh Khang', 'Đặng An Nhiên', 'Hồ Gia Bảo'];
const spends = [0, 18000000, 65000000, 180000000, 3600000, 30000000, 89000000, 220000000,
  8000000, 45000000, 120000000, 260000000, 1000000, 5200000, 32000000];
const nights = [0, 0, 0, 17, 2, 4, 10, 0, 1, 7, 12, 20, 0, 0, 0];
const preferred = ['Phòng yên tĩnh', 'Tầng cao', 'Gần thang máy', 'Hướng biển'];
const experienceCustomers = sampleNames.map((name, index) => {
  const suffix = String(index + 1).padStart(2, '0');
  return { id: 'sample-experience-' + (index + 1), name, email: `demo-guest-${suffix}@example.com`,
    phone: `120255501${suffix}`, spent: spends[index], nights: nights[index] };
});
export const aureliaDemoCustomers = [...experienceCustomers, { id: 'KH-001', name: 'Nguyễn Hoàng Minh',
  email: 'minh.nguyen@example.com', phone: '', spent: 0, nights: 16 }];

export async function seedExperiences() {
  await runWorkspace(undefined, async () => seedExperienceFixtures());
}

export function seedExperienceFixtures(demoSite?: Property) {
    const data = workspace().dataset;
    const group = data.hotelGroups.find((row) => demoSite ? row.id === demoSite.hotelGroupId : isDemoIdentity(row));
    if (!group) return;
    const properties = data.properties.filter((row) => row.hotelGroupId === group.id);
    if (!properties.length) return;
    const state = experienceState();
    const preferences = workspaceAttribute('guestService/profiles', () => new Map<string, { preferences: { room: string; dietary: string; notes: string } }>());
    const customers = demoSite ? aureliaDemoCustomers : experienceCustomers;
    const propertyIds = new Set(properties.map(({ id }) => id));
    for (const [index, { id: guestId, name, email, phone, spent, nights: bookedNights }] of customers.entries()) {
      if (state.identities.some((row) => row.id === guestId)) continue;
      if (demoSite && (state.identities.some((row) => propertyIds.has(row.propertyId) && row.email?.toLowerCase() === email) ||
          data.reservations.some((row) => propertyIds.has(row.propertyId) && row.guestId !== guestId && row.guestEmail?.toLowerCase() === email))) continue;
      const property = guestId === 'KH-001' && demoSite ? demoSite : properties[index % properties.length];
      const day = addDays(businessDate(), -10 - index);
      const at = (time: string) => new Date(day + 'T' + time + ':00+07:00').toISOString();
      const identity = { id: guestId, propertyId: property.id, name, email, phone, sample: true };
      state.identities.push(identity);
      preferences.set(guestId, { preferences: { room: preferred[index % preferred.length],
        dietary: index % 3 === 0 ? 'Tránh hạt cây' : index % 3 === 1 ? 'Trà thảo mộc' : 'Ít đường', notes: 'Hồ sơ trải nghiệm mẫu' } });
      const anchor = data.reservations.find((row) => row.propertyId === property.id && row.rooms.length);
      const room = data.rooms.find((item) => item.propertyId === property.id);
      function settled(id: string, amount: number, description: string, category: Folio['items'][number]['category'], reservationId = id, stayId?: string) {
        data.folios.push({
          id, propertyId: property.id, reservationId, stayId, guestId, guestName: name, folioNumber: 'SAMPLE-' + id,
          status: 'SETTLED', totalCharges: amount, totalPayments: amount, totalRefunds: 0, balance: 0,
          currency: 'VND', createdAt: at('16:00'),
          items: [{ id: id + '-line', folioId: id, category, description, quantity: 1, unitPrice: amount, amount, postedAt: at('16:00') }],
          payments: amount ? [{ id: id + '-payment', propertyId: property.id, folioId: id, amount, method: 'CARD',
            referenceNo: id, receivedBy: 'Dữ liệu mẫu Aurelia', createdAt: at('16:05') }] : [], refunds: [],
        });
      }
      const stays = bookedNights && anchor && room;
      if (stays && anchor && room) {
        const reservationId = guestId + '-res';
        const reservation: Reservation = { ...anchor, id: reservationId, guestId, guestName: name, guestEmail: identity.email, guestPhone: identity.phone,
          confirmationCode: 'AUR-EXAMPLE-' + (index + 1), allotmentId: undefined, status: 'CHECKED_OUT',
          checkInDate: addDays(day, -bookedNights), checkOutDate: day, nights: bookedNights,
          rooms: [{ ...anchor.rooms[0], id: guestId + '-room', reservationId, roomId: room.id, roomNumber: room.roomNumber,
            roomTypeId: room.roomTypeId, status: 'CHECKED_OUT' }], vipLevel: 0 };
        data.reservations.push(reservation);
        const stay: StayRecord = {
          id: guestId + '-stay', propertyId: property.id, reservationId, reservationRoomId: reservation.rooms[0].id, roomId: room.id,
          roomNumber: room.roomNumber, guestId, guestName: name, vipLevel: 0, status: 'CHECKED_OUT', keyCardCode: 'SAMPLE',
          checkOutDate: day, checkedInAt: addDays(day, -bookedNights) + 'T14:00:00+07:00', checkedOutAt: at('11:00'),
          checkedInBy: 'Dữ liệu mẫu', checkedOutBy: 'Dữ liệu mẫu', folioId: guestId + '-room-folio',
        };
        data.stayRecords.push(stay);
        settled(stay.folioId, Math.max(0, spent - 770000), 'Lịch sử tiền phòng mẫu', 'ROOM_CHARGE', reservationId, stay.id);
      }
      const products = [packages[0], packages[3]];
      for (const [position, product] of products.entries()) {
        const id = guestId + '-exp-' + position;
        const amount = spent > 0 ? product.price : 0;
        const booking: ExperienceBooking = {
          id, propertyId: property.id, guestId, people: 1, product: product.id, day, service: product.type,
          start: at(position ? '15:00' : '14:00'), end: at(position ? '17:00' : '15:00'), amount, currency: 'VND',
          status: 'COMPLETED', settlement: amount ? 'DIRECT' : 'FREE', folioId: amount ? id + '-folio' : undefined, completedAt: at('17:00'),
          createdAt: at('10:00'), sample: true,
        };
        state.bookings.push(booking);
        if (booking.folioId) settled(booking.folioId, amount, product.name, 'FNB');
      }
      if (!stays && spent > 770000) settled(guestId + '-prior', spent - 770000, 'Lịch sử chi tiêu tiện ích mẫu', 'FNB');
      state.reviews.push({ id: guestId + '-feedback', propertyId: property.id, guestId, source: 'INTERNAL',
        rating: [5, 4.5, 4, 3.5][index % 4], complaint: false, context: 'EXPERIENCE', createdAt: at('17:20'),
        comment: ['Không gian thư giãn và phục vụ chu đáo.', 'Trà ngon và lựa chọn bánh đa dạng.', 'Dịch vụ ổn định, em muốn thêm món ít đường.', 'Thời gian chờ nhận bàn hơi lâu.'][index % 4],
        resolvedAt: at('17:30'), handledBy: 'Dữ liệu mẫu' });
    }
}

