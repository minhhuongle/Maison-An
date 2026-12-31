import { runWorkspace, workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import type { ExperienceBooking } from '../../domain/entities/experience';
import type { Property } from '../../domain/entities/hospitality';
import { languages, type Language } from '../../domain/entities/language';
import { addDays } from '../../domain/services/businessDate';
import type { ResolvedScope } from '../../domain/services/rbacPolicy';
import { experienceState } from './experienceState';
import { experienceOpsState, localTime, propertyDay } from './experienceOpsState';
import { guestContacts } from './experienceService';
import { bridgeConfig, notifyGuest } from './pulseService';

interface Preferences { room: string; dietary: string; notes: string }
const profiles = () => workspaceAttribute('guestService/profiles', () => new Map<string, { preferences: Preferences }>());
const occasion = /sinh nhật|kỷ niệm|kỉ niệm|trăng mật|birthday|anniversary|honeymoon|anniversaire|lune de miel|誕生日|記念日|新婚旅行|생일|기념일|신혼여행|生日|纪念日|紀念日|蜜月/iu;
const upcoming = (property: Property) => {
  const day = propertyDay(property);
  return repo.getReservations([property.id]).filter((row) =>
    (row.status === 'CONFIRMED' || row.status === 'CHECKED_IN') && row.checkInDate <= addDays(day, 1) && row.checkOutDate >= day);
};

const copy = {
  ANNIVERSARY: [
    'Chúc anh/chị có một dịp kỷ niệm thật đáng nhớ! Aurelia có thể chuẩn bị Combo Kỷ niệm Riêng tư gồm trang trí phòng, trà chiều Hoàng gia và Cabana bên hồ bơi. Anh/chị có muốn đội ngũ kiểm tra chỗ trống không ạ?',
    'Warm wishes for your special occasion! Our Private Celebration Package includes room decoration, Royal Afternoon Tea and a poolside cabana. Shall our team check availability for you?',
    'Tous nos vœux pour cette occasion spéciale ! Notre formule Célébration privée réunit une décoration de chambre, un thé royal de l’après-midi et une cabana au bord de la piscine. Souhaitez-vous que notre équipe vérifie les disponibilités ?',
    '特別な日を心よりお祝い申し上げます。お部屋の装飾、ロイヤルアフタヌーンティー、プールサイドのカバナを組み合わせたお祝いプランをご用意できます。空き状況を確認いたしましょうか。',
    '특별한 날을 진심으로 축하드립니다. 객실 장식, 로열 애프터눈 티, 풀사이드 카바나를 묶은 프라이빗 기념 패키지를 준비해 드릴 수 있습니다. 이용 가능 여부를 확인해 드릴까요?',
    '祝您度过难忘的特别时刻！我们的私享纪念套餐包含客房布置、皇家下午茶和泳池凉亭。需要我们为您查询空位吗？',
  ],
  EVENING: [
    'Dạ, anh/chị dùng trà chiều có vừa ý không ạ? Nếu muốn tiếp tục thư giãn tối nay, đội ngũ Aurelia có thể kiểm tra bàn ăn tối hoặc dịch vụ thư giãn tại cơ sở.',
    'How was your afternoon tea? If you’d like to unwind this evening, our team can check dinner tables or suggest a relaxing experience here at Aurelia.',
    'Votre thé de l’après-midi vous a-t-il plu ? Pour prolonger ce moment, notre équipe peut vérifier les tables disponibles pour le dîner ou vous proposer une activité détente ce soir.',
    'アフタヌーンティーはいかがでしたか。今夜のお食事のお席や、ゆったりお過ごしいただけるサービスをご案内いたします。',
    '애프터눈 티는 어떠셨나요? 저녁 식사 자리나 오늘 저녁 편히 즐기실 수 있는 서비스를 안내해 드릴 수 있습니다.',
    '下午茶体验还满意吗？如果您今晚想继续放松，我们可以为您查询晚餐座位或推荐酒店内的休闲服务。',
  ],
} satisfies Record<string, string[]>;
type Kind = keyof typeof copy;
const message = (kind: Kind, language: Language) => copy[kind][languages.indexOf(language)] ?? copy[kind][0];

function eveningBookings(property: Property, now = new Date().toISOString()) {
  const day = propertyDay(property);
  if (now < localTime(day, '16:30')) return [];
  return experienceState().bookings.filter((row) => row.propertyId === property.id && row.service === 'TEA' && row.status === 'COMPLETED' &&
    row.day === day && row.completedAt && row.completedAt <= now);
}

export function guestCare(property: Property, guestId: string, language: Language) {
  const suggestions: { kind: Kind; message: string }[] = [];
  if (eveningBookings(property).some((row) => row.guestId === guestId)) suggestions.push({ kind: 'EVENING', message: message('EVENING', language) });
  const stays = upcoming(property).filter((row) => row.guestId === guestId);
  const tea = experienceState().bookings.some((row) => row.propertyId === property.id && row.guestId === guestId &&
    (row.status === 'CONFIRMED' || row.status === 'ARRIVED') && row.day >= propertyDay(property) && row.day <= addDays(propertyDay(property), 1));
  if (stays.some((row) => occasion.test(row.specialRequests ?? '')) ||
    ((stays.length || tea) && occasion.test(profiles().get(guestId)?.preferences.notes ?? ''))) {
    suggestions.push({ kind: 'ANNIVERSARY', message: message('ANNIVERSARY', language) });
  }
  return suggestions;
}

export function frontDeskCare(scope: ResolvedScope) {
  return repo.getProperties().filter((row) => scope.allowedPropertyIds.includes(row.id) && row.status === 'OPERATIONAL').flatMap((property) => {
    const day = propertyDay(property);
    const arrivals = experienceState().bookings.filter((row) => row.propertyId === property.id && row.status === 'CONFIRMED' &&
      row.day >= day && row.day <= addDays(day, 1));
    const relevant = new Set([...upcoming(property), ...arrivals, ...eveningBookings(property)].map((row) => row.guestId));
    return guestContacts(property).filter((guest) => relevant.has(guest.id)).flatMap((guest) =>
      guestCare(property, guest.id, guest.language ?? 'vi').map(({ kind }) => ({ kind, guestName: guest.name, guestId: guest.id,
        propertyId: property.id, propertyName: property.name })));
  });
}

export function teaPrep(property: Property) {
  const day = addDays(propertyDay(property), 1);
  const bookings = experienceState().bookings.filter((row) => row.propertyId === property.id && row.day === day &&
    row.service === 'TEA' && (row.status === 'CONFIRMED' || row.status === 'ARRIVED'));
  const totals = (['CLASSIC', 'ROYAL', 'HERBAL'] as const).map((product) => ({ product,
    people: bookings.filter((row) => row.product === product).reduce((sum, row) => sum + row.people, 0) }));
  const guests = new Map(guestContacts(property).map((guest) => [guest.id, guest.name]));
  const notes = bookings.flatMap((row) => {
    const details = [...new Set([row.allergies?.trim(), profiles().get(row.guestId)?.preferences.dietary?.trim()].filter(Boolean))];
    return details.length ? [{ id: row.id, guestName: guests.get(row.guestId), resourceId: row.resourceId, start: row.start,
      people: row.people, product: row.product, details }] : [];
  }).sort((a, b) => a.start.localeCompare(b.start));
  return { day, totals, notes, bookings: bookings.length };
}

async function eveningJobs() {
  if (!bridgeConfig('MAISONAN_GUEST_BRIDGE')) return [];
  return runWorkspace(undefined, async () => repo.getProperties().filter((row) => row.status === 'OPERATIONAL').flatMap((property) => {
    const jobs = [] as { booking: ExperienceBooking; contact: string; language: Language; propertyName: string }[];
    const sent = experienceOpsState().sentEvening;
    const guests = new Map(guestContacts(property).map((guest) => [guest.id, guest]));
    const queued = new Set<string>();
    const pool = eveningBookings(property);
    for (const row of pool) {
      const guest = guests.get(row.guestId);
      const contact = guest?.email ?? guest?.phone;
      if (row.sample || !contact || /\.invalid$/i.test(contact) || queued.has(row.guestId) || pool.some((item) => item.guestId === row.guestId && sent.has(item.id))) continue;
      queued.add(row.guestId);
      jobs.push({ booking: row, contact, language: guest?.language ?? 'vi', propertyName: property.name });
    }
    return jobs;
  }));
}

let working = false;
export function startEveningCare() {
  const tick = async () => {
    if (working) return;
    working = true;
    try {
      const jobs = await eveningJobs();
      for (const job of jobs) {
        const id = job.booking.propertyId + '/' + job.booking.guestId + '/' + job.booking.day;
        const sent = await notifyGuest(job.contact, { template: 'TEA_EVENING_FOLLOWUP', language: job.language,
          propertyName: job.propertyName, message: message('EVENING', job.language) }, 'tea-evening/' + id);
        if (sent) await runWorkspace(undefined, async () => { experienceOpsState().sentEvening.set(job.booking.id, new Date().toISOString()); });
      }
    } catch { console.warn('Maison An tea follow-up unavailable'); }
    finally { working = false; }
  };
  void tick();
  setInterval(() => void tick(), 60_000).unref();
}

