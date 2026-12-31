import { demoIdentity, isDemoIdentity } from '../../dataAccess/demoIdentity';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { workspace, workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { GuestIdentity, packages } from '../../domain/entities/experience';
import { addDays } from '../../domain/services/businessDate';
import { Language, languages } from '../../domain/entities/language';
import { BusinessInput, field, optionalField } from './businessValidation';
import { contactValue, experienceService, guestContacts, operationalProperty, todayAt } from './experienceService';
import { guestCare } from './guestCareService';
import { experienceState } from './experienceState';
import { NotFoundError, operationsService, ValidationError } from './operationsService';
import { bridgeConfig, notifyGuest, pulseService } from './pulseService';

type Challenge = { id: string; propertyId: string; guest: GuestIdentity; code: string; expiry: number; attempts: number };
type Session = { groupId: string; guest: GuestIdentity; expires: number };
const access = () => workspaceAttribute('maisonanConciergeAccess', () => ({ challenges: [] as Challenge[], sessions: new Map<string, Session>() }));
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const messages = {
  public: ['Dạ em chào anh/chị! Em có thể hỗ trợ đặt trà chiều, giữ chỗ hồ bơi hoặc tra giá phòng tại Aurelia.', 'Welcome to Aurelia! I can help with afternoon tea, pool bookings and room rates.', 'Bienvenue chez Aurelia ! Je peux vous aider à réserver un thé de l’après-midi, un accès à la piscine ou à consulter les tarifs des chambres.', 'Aureliaへようこそ。アフタヌーンティーやプールのご予約、客室料金の確認をお手伝いいたします。', 'Aurelia에 오신 것을 환영합니다. 애프터눈 티, 수영장 예약 및 객실 요금을 안내해 드립니다.', '欢迎光临 Aurelia！我可以为您预订下午茶、泳池席位或查询房价。'],
  loyal: ['Dạ em chào anh/chị {name}! Cảm ơn anh/chị đã thường xuyên ghé Aurelia. Em có thể xem chỗ tại {area} để sắp xếp một khoảng thư giãn cho anh/chị hôm nay ạ.', 'Welcome back, {name}. Thank you for making Aurelia a part of your visits. I’d be happy to look for a spot at {area} so you can unwind today.', 'Quel plaisir de vous retrouver, {name} ! Merci de votre fidélité à Aurelia. Je peux vous proposer une place {area} pour un moment de détente aujourd’hui.', '{name}様、おかえりなさいませ。いつもAureliaをご利用いただきありがとうございます。本日は{area}でゆったり過ごせるお席をお探しいたします。', '{name}님, 다시 찾아주셔서 감사합니다. 오늘은 {area}에서 편안하게 쉬실 수 있도록 자리를 알아봐 드리겠습니다.', '{name}，欢迎您再次光临！感谢您一直信任 Aurelia。今天我可以帮您看看{area}的空位，安排一段放松时光。'],
  returning: ['Dạ em chào anh/chị {name}, thật vui được đón anh/chị trở lại Aurelia. Em có thể chuẩn bị gì cho chuyến ghé lần này ạ?', 'It’s lovely to welcome you back to Aurelia, {name}. How can I help make this visit special?', 'Nous sommes ravis de vous retrouver chez Aurelia, {name}. Que puis-je préparer pour cette visite ?', '{name}様、いつもAureliaをご利用いただきありがとうございます。今回のご滞在について、どのようなご希望がございますか。', '{name}님, Aurelia에 다시 오신 것을 환영합니다. 이번 방문을 위해 무엇을 준비해 드릴까요?', '{name}，很高兴再次在 Aurelia 迎接您。这次有什么可以为您准备的吗？'],
  first: ['Dạ em chào anh/chị {name}, cảm ơn anh/chị đã chọn Aurelia. Em luôn sẵn sàng hỗ trợ đặt phòng, trà chiều và chỗ nghỉ bên hồ bơi ạ.', 'Welcome to Aurelia, {name}. I’m here to help with room, afternoon tea and poolside reservations.', 'Bienvenue chez Aurelia, {name}. Je suis à votre disposition pour réserver votre chambre, votre thé ou votre place près de la piscine.', '{name}様、Aureliaへようこそ。客室、アフタヌーンティー、プールサイドのご予約を承ります。', '{name}님, Aurelia에 오신 것을 환영합니다. 객실, 애프터눈 티, 수영장 예약을 도와드리겠습니다.', '{name}，欢迎来到 Aurelia。我随时可以协助您预订客房、下午茶或泳池休闲席位。'],
  lounge: ['sảnh Lounge', 'the lounge', 'au salon', 'ラウンジ', '라운지', '茶廊'],
  poolside: ['khu vực hồ bơi', 'the poolside', 'au bord de la piscine', 'プールサイド', '수영장 옆', '泳池畔'],
  tea: ['Dạ, anh/chị chọn gói trà, ngày giờ và số khách để em kiểm tra bàn nhé.', 'Please choose a tea package, date, time and party size so I can check a table.', 'Choisissez une formule de thé, une date, une heure et le nombre de personnes ; je vérifierai les tables.', 'プラン、日時、人数をお選びください。空席を確認いたします。', '티 세트, 날짜, 시간, 인원을 선택해 주세요. 빈 테이블을 확인하겠습니다.', '请选择套餐、日期、时间和人数，我会为您查看空桌。'],
  pool: ['Dạ, anh/chị chọn vé hồ bơi hoặc chòi riêng, ngày và số khách để em kiểm tra chỗ ạ.', 'Choose a pool pass or private cabana, date and party size, and I’ll check availability.', 'Choisissez un accès piscine ou une cabane privée, une date et le nombre de personnes pour vérifier les disponibilités.', 'プール利用券またはカバナ、日付と人数をお選びください。空きを確認いたします。', '수영장 이용권 또는 카바나, 날짜 및 인원을 선택해 주세요. 이용 가능 여부를 확인하겠습니다.', '请选择泳池日票或私人休闲亭、日期和人数，我会查询可用席位。'],
  rates: ['Dạ, đây là giá tham khảo theo hạng phòng cho ngày đã chọn. Giá có thể thay đổi khi đặt.', 'Here are indicative room rates for the selected date. Rates may change at booking.', 'Voici les tarifs indicatifs des chambres pour la date choisie. Ils peuvent évoluer à la réservation.', 'ご指定日の客室タイプ別参考料金です。ご予約時に変更となる場合がございます。', '선택한 날짜의 객실 유형별 참고 요금입니다. 예약 시 변경될 수 있습니다.', '以下是所选日期各房型的参考价格，预订时价格可能调整。'],
  support: ['Dạ, anh/chị để lại nội dung cần hỗ trợ. Em sẽ chuyển ngay cho đội ngũ của cơ sở.', 'Please share what you need and I’ll pass it to the property team.', 'Indiquez-moi ce dont vous avez besoin ; je transmettrai votre demande à l’équipe de l’établissement.', 'ご用件をお聞かせください。施設の担当チームへお伝えいたします。', '필요한 도움을 알려주시면 시설 담당팀에 전달하겠습니다.', '请告诉我您需要的帮助，我会转交给门店团队。'],
} satisfies Record<string, readonly [string, string, string, string, string, string]>;
const words = (locale: Language) => (key: keyof typeof messages, parts: Record<string, string> = {}) =>
  messages[key][languages.indexOf(locale)].replace(/\{(\w+)\}/g, (_match, name: string) => parts[name] ?? '');

function publicProperties() {
  const code = process.env.MAISONAN_CONCIERGE_GROUP;
  const group = repo.getHotelGroups().find((row) => !code || demoIdentity.legacyCodes.some(value => value === code) || code === demoIdentity.code
    ? isDemoIdentity(row) : row.code === code);
  return repo.getProperties().filter((row) => row.hotelGroupId === group?.id && row.status === 'OPERATIONAL' && row.currency === 'VND');
}
function permittedProperty(id: string) {
  if (!publicProperties().some((row) => row.id === id)) throw new NotFoundError('Cơ sở không nhận đặt trải nghiệm trực tuyến.');
  return operationalProperty(id);
}
const authRequired = () => new ValidationError('Vui lòng xác minh thông tin liên hệ.');
class ConciergeService {
  public catalog() {
    return { properties: publicProperties().map((property) => ({ id: property.id, name: property.name, city: property.city,
      today: todayAt(property), ...pulseService.publicMeta(property.id) })), packages, verificationAvailable: Boolean(bridgeConfig('MAISONAN_GUEST_BRIDGE')) };
  }

  public async begin(input: BusinessInput, language: Language) {
    const property = permittedProperty(field(input, 'propertyId', 100));
    if (!bridgeConfig('MAISONAN_GUEST_BRIDGE')) throw new ValidationError('Xác minh liên hệ chưa khả dụng tại thời điểm này.');
    const lookup = field(input, 'lookup', 150);
    const fallbackName = optionalField(input, 'name', 120);
    const contact = contactValue(lookup);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    const isPhone = /^\d{8,15}$/.test(contact) && /^[\d+(). -]+$/.test(lookup);
    const profiles = guestContacts(property);
    const reservation = !isEmail && !isPhone ? repo.getReservations([property.id]).find((row) =>
      row.confirmationCode.toUpperCase() === lookup.toUpperCase()) : undefined;
    const matches = reservation ? profiles.filter((row) => row.id === reservation.guestId) : profiles.filter((row) =>
      isEmail ? row.email && contactValue(row.email) === contact : isPhone && row.phone && contactValue(row.phone) === contact);
    const uniqueGuest = matches.length === 1 ? matches[0] : undefined;
    const destination = isEmail || isPhone ? contact : reservation ? uniqueGuest?.email ?? uniqueGuest?.phone : undefined;
    const id = randomUUID();
    if (!destination || matches.length > 1 || (!uniqueGuest && !fallbackName)) return { id, expiresIn: 600 };
    const current = access();
    current.challenges = current.challenges.filter((row) => row.expiry > Date.now());
    const email = isEmail ? contact : uniqueGuest?.email;
    const phone = isPhone ? contact : uniqueGuest?.phone;
    const target = uniqueGuest ?? { id: randomUUID(), name: fallbackName, email, phone, propertyId: property.id };
    if (current.challenges.some((row) => row.propertyId === property.id &&
      (email && row.guest.email === email || phone && row.guest.phone === phone) && row.expiry - Date.now() > 540000)) {
      return { id, expiresIn: 600 };
    }
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const sent = await notifyGuest(destination, { template: 'CONCIERGE_VERIFY', language, code, propertyName: property.name }, 'verify-' + id);
    if (sent) current.challenges.push({ id, propertyId: property.id, guest: { ...target, propertyId: property.id, language },
      code: digest(id + ':' + code), expiry: Date.now() + 600000, attempts: 0 });
    return { id, expiresIn: 600 };
  }

  public verify(input: BusinessInput) {
    const id = field(input, 'id', 100), code = field(input, 'code', 6);
    const state = access();
    const challenge = state.challenges.find((row) => row.id === id && row.expiry > Date.now() && row.attempts < 6);
    if (!challenge) return null;
    challenge.attempts++;
    if (!timingSafeEqual(Buffer.from(challenge.code, 'hex'), Buffer.from(digest(id + ':' + code), 'hex'))) return null;
    state.challenges = state.challenges.filter((row) => row !== challenge);
    const token = randomBytes(32).toString('base64url');
    for (const [key, row] of state.sessions) if (row.expires <= Date.now()) state.sessions.delete(key);
    state.sessions.set(digest(token), { guest: challenge.guest, groupId: permittedProperty(challenge.propertyId).hotelGroupId,
      expires: Date.now() + 12 * 3600000 });
    const offer = (experienceState().offers ?? []).find((row) => row.guestId === challenge.guest.id &&
      row.groupId === permittedProperty(challenge.propertyId).hotelGroupId && !row.used && row.expires >= Date.now());
    return { token, name: challenge.guest.name, offer: offer?.code };
  }

  public current(propertyId: string, token?: string) {
    const property = permittedProperty(propertyId);
    const current = this.session(property.id, token);
    if (!current) return {};
    const offer = (experienceState().offers ?? []).find((row) => row.guestId === current.guest.id && row.groupId === current.groupId && !row.used && row.expires >= Date.now());
    return { name: current.guest.name, offer: offer?.code };
  }

  public clear(token?: string) {
    if (token) access().sessions.delete(digest(token));
    return { success: true };
  }

  public availability(input: BusinessInput) {
    return experienceService.availability(permittedProperty(field(input, 'propertyId', 100)), field(input, 'day', 10));
  }

  public chat(input: BusinessInput, language: Language, token?: string, verifiedGuest?: GuestIdentity) {
    const property = permittedProperty(field(input, 'propertyId', 100));
    const t = words(language);
    const guest = verifiedGuest ?? this.session(property.id, token)?.guest;
    const suggestions = guest ? guestCare(property, guest.id, language) : [];
    const raw = optionalField(input, 'message', 500).normalize('NFKC').toLowerCase();
    const q = raw.replace(/\p{Script=Latin}+/gu, (word) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'));
    if (/gia phong|room rate|tarif|客室料金|객실 요금|房价|房價/.test(q)) {
      const day = optionalField(input, 'day', 10) || todayAt(property);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || addDays(day, 0) !== day || day < todayAt(property) || day > addDays(todayAt(property), 365)) throw new ValidationError('Chọn ngày nhận phòng hợp lệ.');
      const plans = repo.getRatePlans([property.id]).filter((row) => row.isActive && ['BAR', 'WEEKEND', 'SEASONAL'].includes(row.rateCategory));
      return { suggestions, answer: t('rates'), rates: repo.getRoomTypes([property.id]).map((room) => {
        const plan = plans.find((row) => row.roomTypeId === room.id);
        return { name: room.name, amount: plan ? operationsService.resolveRateSnapshot(property.id, room.id, plan.id, day).nightlyRate : room.baseRate,
          currency: property.currency };
      }) };
    }
    if (/tra chieu|tea|the de l.apres|アフタヌーンティー|애프터눈|下午茶/.test(q)) return { suggestions, answer: t('tea'), action: 'TEA' };
    if (/ho boi|pool|cabana|piscine|プール|수영장|泳池/.test(q)) return { suggestions, answer: t('pool'), action: 'POOL' };
    if (/ho tro|giup|support|help|aide|demande|サポート|問い合わせ|도움|지원|帮助|協助|协助/.test(q)) return { suggestions, answer: t('support'), action: 'SUPPORT' };
    if (!guest) return { answer: t('public') };
    const record = guestContacts(property).find((row) => row.id === guest.id);
    const historical = experienceState().bookings.filter((row) => row.guestId === guest.id && row.status === 'COMPLETED');
    const currentGroup = new Set(repo.getProperties().filter((row) => row.hotelGroupId === property.hotelGroupId).map((row) => row.id));
    const byPool = historical.filter((row) => currentGroup.has(row.propertyId) && row.service === 'POOL').length;
    const byTea = historical.filter((row) => currentGroup.has(row.propertyId) && row.service === 'TEA').length;
    const profile = workspaceAttribute('guestService/profiles', () => new Map<string, { preferences: { room: string; dietary: string; notes: string } }>()).get(guest.id);
    const preferred = profile?.preferences;
    const likesPool = /hồ bơi|tắm nắng|pool|swim|cabana|piscine|プール|수영장|泳池/i.test([preferred?.room, preferred?.notes].filter(Boolean).join(' '));
    const description = { name: guest.name, area: t(likesPool || byPool > byTea ? 'poolside' : 'lounge') };
    return { suggestions, answer: record && (record.totalSpent >= 50000000 || record.nights >= 8) ? t('loyal', description)
      : record && (record.nights || byPool || byTea) ? t('returning', description) : t('first', description) };
  }

  public book(input: BusinessInput, token?: string) {
    const property = permittedProperty(field(input, 'propertyId', 100));
    const session = this.session(property.id, token);
    if (!session) throw authRequired();
    const saved = experienceService.book(property, session.guest, input);
    return { reference: saved.id, amount: saved.amount, currency: saved.currency, included: Boolean(saved.included), day: saved.day, start: saved.start };
  }

  public request(input: BusinessInput, token?: string) {
    const property = permittedProperty(field(input, 'propertyId', 100));
    const session = this.session(property.id, token);
    if (!session) throw authRequired();
    const pending = experienceState().requests.filter((row) => row.guestId === session.guest.id && !row.resolvedAt);
    if (pending.length >= 5) throw new ValidationError('Đội ngũ đang xử lý các yêu cầu trước của bạn.');
    const row = { id: randomUUID(), propertyId: property.id, guestId: session.guest.id,
      message: field(input, 'message', 500), createdAt: new Date().toISOString() };
    experienceState().requests.unshift(row);
    if (!experienceState().identities.some((item) => item.id === row.guestId && item.propertyId === row.propertyId)) {
      experienceState().identities.push({ ...session.guest, propertyId: row.propertyId });
    }
    workspace().dataset.alerts.unshift({ id: 'concierge-' + row.id, propertyId: row.propertyId, category: 'CHECKOUT', severity: 'WARNING',
      title: 'Có yêu cầu từ cổng khách hàng', description: 'Mở Phản hồi khách hàng để tiếp nhận.', status: 'OPEN', createdAt: row.createdAt });
    return { reference: row.id };
  }

  private session(propertyId: string, token?: string) {
    if (!token) return undefined;
    const found = access().sessions.get(digest(token));
    return found && found.expires > Date.now() && found.groupId === permittedProperty(propertyId).hotelGroupId ? found : undefined;
  }
}
export const conciergeService = new ConciergeService();

