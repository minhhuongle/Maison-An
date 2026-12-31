import { phoneKey, registrationPhone, registrationEmail } from './registrationContact';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { runWorkspace, workspace, workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { loyaltyThresholds, loyaltyTiers, type GuestIdentity } from '../../domain/entities/experience';
import { customerLedger, membershipHistoryNamespace, type MembershipHistory } from '../../domain/services/customerLedger';
import type { Property } from '../../domain/entities/hospitality';
import { type Language } from '../../domain/entities/language';
import { ROLE_DEFINITIONS, type ResolvedScope } from '../../domain/services/rbacPolicy';
import { field, optionalField, type BusinessInput } from './businessValidation';
import { experienceState } from './experienceState';
import { guestContacts, contactValue } from './experienceService';
import { NotFoundError, ValidationError } from './operationsService';
import { notifyGuest, bridgeConfig } from './pulseService';
import { walkInMembers } from './walkInStore';
import { registrationDemoCode } from '../../runtime';
import { isSampleGuest, localDemoDatabase } from './localDemoAccounts';
import { aureliaDemoCustomers as demoCustomerFixtures, seedExperienceFixtures } from '../../dataAccess/prisma/experienceSeed';

export const aureliaSite = () => {
  const configured = process.env.AURELIA_PROPERTY_ID?.trim();
  const matching = repo.getProperties().filter((row) => (configured ? row.id === configured : row.code === 'LGS') &&
    row.status === 'OPERATIONAL' && row.currency === 'VND');
  const site = matching.length === 1 ? matching[0] : undefined;
  if (!site) throw new NotFoundError('Aurelia Grand Saigon chưa mở đặt chỗ trực tuyến.');
  return site;
};
export function aureliaScope(site: Property): ResolvedScope {
  return { user: { id: 'aurelia-portal', fullName: 'Aurelia Grand Saigon', email: '', title: '', department: 'Guest Services',
    hotelGroupId: site.hotelGroupId, brandId: site.brandId, propertyId: site.id, roleCode: 'STAFF', scopeLevel: 'PROPERTY',
    permissions: ROLE_DEFINITIONS.STAFF.permissions }, effectiveScopeLevel: 'PROPERTY', requested: { propertyId: site.id },
  allowedPropertyIds: [site.id], allowedBrandIds: [site.brandId], isClamped: false };
}
type PersonalDetails = { avatar?: string; birthDate?: string; nationality?: string; allergies?: string; specialRequests?: string };
type Account = GuestIdentity & { email: string; phone: string; country?: string; passwordHash: string; demo?: 'FIXTURE' | 'SIGNUP';
  createdAt?: string; status?: 'ACTIVE'; demoVerifiedAt?: string; passwordChangedAt?: string; personal?: PersonalDetails };
export const aureliaDemoEnabled = () => process.env.NODE_ENV !== 'production' && process.env.AURELIA_DEMO_MODE === '1';
const fixtureEmail = /^demo-guest-(?:0[1-9]|1[0-5])@example\.com$/;

type CheckoutGuest = GuestIdentity & { email: string; phone: string; demo: boolean };
type Access = { guestId: string; propertyId: string; bookingId?: string; checkoutGuest?: CheckoutGuest; expires: number };
type Challenge = { id: string; kind: 'REGISTER' | 'LOOKUP'; expiry: number; attempts: number; contact: string;
  hash: string; phoneHash?: string; guest?: Account; checkout?: boolean; reservationId?: string; guestId?: string;
  demoRegistration?: true; resendAvailableAt?: number; preferences?: { room: string; dietary: string; notes: string } };
const accountState = () => workspaceAttribute('aurelia/access', () => ({
  accounts: new Map<string, Account>(), sessions: new Map<string, Access>(), challenges: new Map<string, Challenge>(),
}));
const preferences = () => workspaceAttribute('guestService/profiles', () => new Map<string, { preferences: { room: string; dietary: string; notes: string } }>());
const recoveries = () => workspaceAttribute('aurelia/password-recovery', () => new Map<string, { account: string; expiresAt: number }>());
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const compare = (known: string, actual: string) => timingSafeEqual(Buffer.from(known, 'hex'), Buffer.from(actual, 'hex'));
const otp = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
const accountKey = (site: Property, email: string) => site.hotelGroupId + '/' + email;
const groupSites = (site: Property) => repo.getProperties().filter((row) => row.hotelGroupId === site.hotelGroupId).map((row) => row.id);
const normalizeName = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi-VN');
const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPhone = (phone: string) => /^\d{8,15}$/.test(phone);

const verificationReady = () => aureliaDemoEnabled() || Boolean(bridgeConfig('MAISONAN_GUEST_BRIDGE'));
const dummyHash = '$2b$10$C6UzMDM.H6dfI/f/IKxGhuWvPGIBtpdu2ThMXqDg//aTvS7wssH7W';
const resendDelay = 60_000;

export class RegistrationError extends ValidationError {
  constructor(readonly reason: string, message: string) { super(message); }
}

function ensureContactsAvailable(site: Property, email: string, phone: string) {
  const accounts = accountState().accounts;
  if (accounts.has(accountKey(site, email))) throw new RegistrationError('email-in-use', 'Email này đã có tài khoản Aurelia.');
  if (phone && [...accounts].some(([key, guest]) => key.startsWith(site.hotelGroupId + '/') && phoneKey(guest.phone) === phoneKey(phone))) {
    throw new RegistrationError('phone-in-use', 'Số điện thoại này đã có tài khoản Aurelia.');
  }
}

function demoOtpDetails(challenge: Challenge, demoCode: string) {
  return { id: challenge.id, email: challenge.contact, demoRegistration: true, demoCode,
    resendAvailableAt: challenge.resendAvailableAt, expiresAt: challenge.expiry };
}

function newPassword(input: BusinessInput) {
  const password = input.password;
  if (typeof password !== 'string' || Array.from(password).length < 10 || Buffer.byteLength(password) > 72) {
    throw new RegistrationError('password-length', 'Mật khẩu cần ít nhất 10 ký tự và tối đa 72 byte.');
  }
  if (input.confirmPassword !== password) throw new RegistrationError('password-mismatch', 'Mật khẩu xác nhận chưa khớp.');
  return password;
}

function personalDetails(current: PersonalDetails, input: BusinessInput): PersonalDetails {
  const next = { ...current };
  for (const [key, max] of [['nationality', 80], ['allergies', 400], ['specialRequests', 500]] as const) {
    if (input[key] !== undefined) next[key] = optionalField(input, key, max);
  }
  if (input.birthDate !== undefined) {
    const birth = optionalField(input, 'birthDate', 10);
    const today = new Date().toISOString().slice(0, 10);
    const time = Date.parse(birth);
    if (birth && (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || !Number.isFinite(time) ||
      new Date(time).toISOString().slice(0, 10) !== birth || birth < '1900-01-01' || birth > today)) {
      throw new RegistrationError('birth-date', 'Vui lòng nhập ngày sinh hợp lệ.');
    }
    next.birthDate = birth;
  }
  if (input.avatar !== undefined) {
    const avatar = optionalField(input, 'avatar', 52_000);
    if (avatar) {
      const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(avatar);
      const bytes = match && Buffer.from(match[1], 'base64');
      if (!bytes || bytes.length < 8 || bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
        bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) throw new RegistrationError('avatar', 'Vui lòng chọn ảnh đại diện hợp lệ.');
    }
    next.avatar = avatar;
  }
  return next;
}

function membership(site: Property, guest: Account) {
  const context = workspace();
  const ledger = customerLedger(context.dataset, experienceState(), groupSites(site)).find((record) => record.guestId === guest.id);
  const tier = ledger?.loyaltyTier ?? 'MEMBER';
  const history = context.attributes.get(membershipHistoryNamespace) as MembershipHistory | undefined;
  const next = loyaltyThresholds[loyaltyTiers.indexOf(tier)];
  const offers = experienceState().offers?.filter((offer) => offer.guestId === guest.id && offer.groupId === site.hotelGroupId &&
    !offer.used && offer.expires > Date.now()).map(({ code, expires }) => ({ code, expires })) ?? [];
  return { tier, next, totalSpent: ledger?.totalSpent ?? 0, nights: ledger?.nights ?? 0, stays: ledger?.stays ?? 0,
    history: history?.get(site.hotelGroupId + '/' + guest.id) ?? [], offers };
}

async function replacePassword(site: Property, account: Account, password: string) {
  if (await bcrypt.compare(password, account.passwordHash)) throw new RegistrationError('password-unchanged', 'Mật khẩu mới cần khác mật khẩu hiện tại.');
  account.passwordHash = await bcrypt.hash(password, 12);
  account.passwordChangedAt = new Date().toISOString();
  const sites = new Set(groupSites(site));
  for (const [key, session] of accountState().sessions) {
    if (session.guestId === account.id && sites.has(session.propertyId)) accountState().sessions.delete(key);
  }
  const key = accountKey(site, account.email);
  for (const [digest, recovery] of recoveries()) if (recovery.account === key) recoveries().delete(digest);
}

function accessSession(site: Property, token?: string) {
  const data = accountState();
  const found = token && data.sessions.get(hash(token));
  return found && found.propertyId === site.id && found.expires > Date.now() &&
    (aureliaDemoEnabled() || (!found.checkoutGuest?.demo && !accountFor(found.guestId, site)?.demo)) ? found : undefined;
}
function createSession(site: Property, guestId: string, bookingId?: string, checkoutGuest?: CheckoutGuest) {
  const data = accountState();
  const now = Date.now();
  for (const [key, item] of data.sessions) if (item.expires <= now) data.sessions.delete(key);
  const token = randomBytes(32).toString('base64url');
  data.sessions.set(hash(token), { propertyId: site.id, guestId, bookingId, checkoutGuest, expires: now + (bookingId ? 900_000 : 12 * 3600000) });
  return token;
}
function accountFor(guestId: string, site: Property) {
  return [...accountState().accounts].find(([key, guest]) => key.startsWith(site.hotelGroupId + '/') && guest.id === guestId)?.[1];
}
function historicalMatches(site: Property, name: string, value: string) {
  const matches = guestContacts(site).filter((row) => normalizeName(row.name) === normalizeName(name) &&
    (value.includes('@') ? contactValue(row.email ?? '') === value : phoneKey(row.phone ?? '') === phoneKey(value)));
  return matches.map((row) => row.id).filter((id) => !accountFor(id, site));
}
function accountIdentity({ id, propertyId, name, email, phone, language, sample, portalVerified }: Account): GuestIdentity {
  return { id, propertyId, name, email, phone, language, sample, portalVerified };
}
function linkHistory(site: Property, person: Account, ids: string[]) {
  const primary = ids[0] ?? person.id;
  const sites = new Set(groupSites(site)), secondary = new Set(ids.filter((id) => id !== primary));
  const data = workspace().dataset;
  const inScope = (row: { propertyId: string; guestId: string }) => sites.has(row.propertyId) && secondary.has(row.guestId);
  for (const row of [...data.reservations, ...data.stayRecords, ...data.folios, ...experienceState().bookings, ...experienceState().requests, ...experienceState().invites]) {
    if (inScope(row)) row.guestId = primary;
  }
  for (const row of [...experienceState().reviews, ...data.guestDocuments]) {
    if (row.propertyId && row.guestId && sites.has(row.propertyId) && secondary.has(row.guestId)) row.guestId = primary;
  }
  const state = experienceState();
  state.identities = state.identities.filter((row) => !(sites.has(row.propertyId) && (secondary.has(row.id) || row.id === primary && row.propertyId === site.id)));
  for (const offer of state.offers ?? []) if (offer.groupId === site.hotelGroupId && secondary.has(offer.guestId)) offer.guestId = primary;
  person.id = primary;
  state.identities.push({ ...accountIdentity(person), portalVerified: true });
  return person;
}
function known(site: Property, input: BusinessInput) {
  const code = field(input, 'code', 80).toUpperCase();
  const contact = contactValue(field(input, 'contact', 150));
  const booking = repo.getReservations([site.id]).find((row) => row.confirmationCode.toUpperCase() === code &&
    (contact.includes('@') ? contactValue(row.guestEmail ?? '') : contactValue(row.guestPhone ?? '')) === contact);
  return { booking, contact };
}
function createChallenge(kind: Challenge['kind'], contact: string) {
  const now = Date.now(), data = accountState();
  for (const [key, row] of data.challenges) if (row.expiry <= now) data.challenges.delete(key);
  const blocked = [...data.challenges.values()].some((row) => row.kind === kind && row.contact === contact && row.expiry > now + 540000);
  const id = randomUUID(), code = otp();
  return { blocked, code, challenge: { id, kind, contact, expiry: now + 600000, attempts: 0, hash: hash(id + ':' + code) } satisfies Challenge };
}

export async function initializeAureliaDemo() {
  await runWorkspace(undefined, async () => {
    if (!await localDemoDatabase(workspace().tx)) return;
    let site: Property;
    try { site = aureliaSite(); } catch (error) { if (error instanceof NotFoundError) return; throw error; }
    seedExperienceFixtures(site);
    const sites = new Set(groupSites(site));
    const identities = experienceState().identities;
    const accounts = accountState().accounts;
    const now = new Date().toISOString();
    let passwordHash: string | undefined;
    for (const fixture of demoCustomerFixtures) {
      const row = identities.find((item) => item.id === fixture.id && item.sample && sites.has(item.propertyId));
      if (!row || row.email !== fixture.email) continue;
      const key = accountKey(site, fixture.email);
      const previous = accounts.get(key);
      if (previous?.id === fixture.id && previous.demo === 'FIXTURE') {
        previous.status ??= 'ACTIVE';
        previous.demoVerifiedAt ??= now;
        row.portalVerified = true;
      } else if (!previous && !accountFor(fixture.id, site)) {
        passwordHash ??= await bcrypt.hash('123456', 12);
        row.portalVerified = true;
        accounts.set(key, { ...row, propertyId: site.id, email: fixture.email, phone: row.phone ?? '', passwordHash,
          demo: 'FIXTURE', status: 'ACTIVE', demoVerifiedAt: now, createdAt: now });
      }
    }
  });
}

export const aureliaAccess = {
  async demoCustomers(site: Property) {
    if (!await localDemoDatabase(workspace().tx)) throw new NotFoundError('Danh sách thử nghiệm hiện không khả dụng.');
    const fixtures = [...accountState().accounts.values()].filter((account) => account.propertyId === site.id && !account.passwordChangedAt &&
      (account.demo === 'SIGNUP' && isSampleGuest(account.id, account.email) || account.demo === 'FIXTURE' &&
        demoCustomerFixtures.some(({ id, email }) => id === account.id && email === account.email)));
    const profiles = await workspace().tx.customerProfile.findMany({ where: { hotelGroupId: site.hotelGroupId,
      guestId: { in: fixtures.map(({ id }) => id) } }, select: { guestId: true, loyaltyTier: true } });
    const tiers = new Map(profiles.map((row) => [row.guestId, row.loyaltyTier]));
    const stays = repo.getStayRecords(groupSites(site));
    const reservations = repo.getReservations(groupSites(site));
    const sites = new Set(groupSites(site));
    const experiences = experienceState().bookings.filter((row) => sites.has(row.propertyId));
    return fixtures.sort((a, b) => a.email.localeCompare(b.email)).map(({ id, name, email }) => {
      const completed = new Set(stays.filter((row) => row.guestId === id && row.status === 'CHECKED_OUT').map((row) => row.reservationId));
      const status = stays.some((row) => row.guestId === id && row.status === 'CHECKED_IN') ? 'CHECKED_IN' :
        reservations.some((row) => row.guestId === id && row.status === 'CONFIRMED') ? 'CONFIRMED' :
        completed.size ? 'CHECKED_OUT' : experiences.some((row) => row.guestId === id && row.status !== 'CANCELLED') ? 'SERVICE' : 'NEW';
      return { name, email, loyaltyTier: tiers.get(id) ?? 'MEMBER', stays: completed.size, status };
    });
  },
  startWalkIn(site: Property, token: string | undefined, input: BusinessInput, language: Language) {
    const name = field(input, 'name', 120);
    const email = contactValue(field(input, 'email', 150)), phone = contactValue(field(input, 'phone', 28));
    if (!validEmail(email) || !validPhone(phone) || fixtureEmail.test(email)) throw new ValidationError('Vui lòng kiểm tra email và số điện thoại.');
    const demo = aureliaDemoEnabled();

    const current = accessSession(site, token);
    if (current?.checkoutGuest) {
      if (email !== current.checkoutGuest.email || phone !== current.checkoutGuest.phone) {
        throw new ValidationError('Bạn đang có phiên đặt nhanh. Tiếp tục với thông tin đã nhập hoặc kết thúc phiên để đổi thông tin.');
      }
      return { name: current.checkoutGuest.name, demo: current.checkoutGuest.demo };
    }
    if (current && !current.bookingId) throw new ValidationError('Tài khoản đang đăng nhập có thể đặt chỗ trực tiếp.');
    const guest: CheckoutGuest = { id: randomUUID(), propertyId: site.id, name, email, phone, language, demo };
    walkInMembers().set(guest.id, {});
    if (token) accountState().sessions.delete(hash(token));
    return { name, demo, token: createSession(site, guest.id, undefined, guest) };
  },
  bookingGuest(site: Property, token?: string) {
    const session = accessSession(site, token);
    if (!session?.checkoutGuest) return this.guest(site, token);
    const { demo: _demo, ...guest } = session.checkoutGuest;
    return guest;
  },
  isDemoSession(site: Property, token?: string) {
    const session = accessSession(site, token);
    return Boolean(aureliaDemoEnabled() && session && !session.bookingId && (session.checkoutGuest?.demo || accountFor(session.guestId, site)?.demo));
  },
  verificationReady,
  session: accessSession,
  me(site: Property, token?: string) {
    const session = accessSession(site, token);
    if (!session || session.bookingId) return null;
    const guest = accountFor(session.guestId, site);
    if (!guest) return null;
    const saved = preferences().get(guest.id)?.preferences;
    return { id: guest.id, name: guest.name, email: guest.email, phone: guest.phone, language: guest.language, demo: Boolean(guest.demo),
      preferences: { room: saved?.room ?? '', dietary: saved?.dietary ?? '' }, personal: guest.personal ?? {}, membership: membership(site, guest) };
  },
  guest(site: Property, token?: string) {
    const session = accessSession(site, token);
    if (!session || session.bookingId) throw new ValidationError('Vui lòng đăng nhập để đặt dịch vụ.');
    const guest = accountFor(session.guestId, site);
    if (!guest) throw new ValidationError('Vui lòng đăng nhập lại.');
    return accountIdentity(guest);
  },
  registrationAvailable: () => Boolean(registrationDemoCode() || bridgeConfig('MAISONAN_GUEST_BRIDGE')),
  async register(site: Property, input: BusinessInput, language: Language) {
    const localCode = registrationDemoCode();
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (!registrationEmail(email) || email.length > 150) throw new RegistrationError('invalid-email', 'Vui lòng nhập email hợp lệ.');
    const rawPhone = typeof input.phone === 'string' ? input.phone.trim() : '';
    if (!rawPhone) throw new RegistrationError('phone-required', 'Vui lòng nhập số điện thoại.');
    const contact = registrationPhone(rawPhone, input.country);
    if (!contact) throw new RegistrationError('invalid-phone', 'Hãy kiểm tra số điện thoại và vùng đã chọn.');
    const {phone, country} = contact;

    const name = field(input, 'name', 120);
    if (localCode) {
      ensureContactsAvailable(site, email, phone);

    } else {
      if (fixtureEmail.test(email)) throw new RegistrationError('invalid-email', 'Vui lòng nhập email hợp lệ.');
      if (!this.registrationAvailable()) throw new RegistrationError('registration-unavailable', 'Đăng ký trực tuyến hiện chưa khả dụng. Vui lòng liên hệ Lễ tân.');
    }
    const password = newPassword(input);
    const { challenge, code, blocked } = createChallenge('REGISTER', email);
    if (blocked && localCode) throw new RegistrationError('wait-for-code', 'Vui lòng đợi 60 giây trước khi yêu cầu mã mới.');
    if (!localCode && (blocked || accountState().accounts.has(accountKey(site, email)))) return { id: challenge.id, phoneRequired: true };
    const guest: Account = { id: randomUUID(), propertyId: site.id, name, email, phone, country,
      passwordHash: await bcrypt.hash(password, 12), language, demo: localCode ? 'SIGNUP' : undefined };
    const room = optionalField(input, 'room', 400), dietary = optionalField(input, 'dietary', 400);
    const challengeData: Challenge = { ...challenge, guest, checkout: input.checkout === true,
      preferences: room || dietary ? { room, dietary, notes: '' } : undefined };
    if (localCode) {
      challengeData.demoRegistration = true;
      challengeData.resendAvailableAt = challenge.expiry - 600_000 + resendDelay;
      challengeData.hash = hash(challenge.id + ':' + localCode);
      accountState().challenges.set(challenge.id, challengeData);
      return demoOtpDetails(challengeData, localCode);
    }
    const phoneCode = otp();
    challengeData.phoneHash = hash(challenge.id + ':' + phoneCode);
    if (await notifyGuest(email, { template: 'AURELIA_REGISTER', language, propertyName: site.name, code }, 'aurelia-' + challenge.id)) {
      if (await notifyGuest(phone, { template: 'AURELIA_REGISTER', language, propertyName: site.name, code: phoneCode }, 'aurelia-phone-' + challenge.id)) {
        accountState().challenges.set(challenge.id, challengeData);
      }
    }
    return { id: challenge.id, phoneRequired: true };
  },
  resendRegistration(site: Property, input: BusinessInput) {
    const code = registrationDemoCode();
    if (!code) throw new NotFoundError('Gửi lại mã thử nghiệm hiện không khả dụng.');
    const challenges = accountState().challenges;
    const pending = challenges.get(field(input, 'id', 80));
    const now = Date.now();
    if (!pending?.demoRegistration || pending.guest?.propertyId !== site.id || pending.expiry <= now) {
      throw new RegistrationError('expired-code', 'Phiên xác thực đã hết hạn. Vui lòng quay lại để đăng ký lại.');
    }
    if ((pending.resendAvailableAt ?? 0) > now) throw new RegistrationError('wait-for-code', 'Vui lòng đợi 60 giây trước khi yêu cầu mã mới.');
    ensureContactsAvailable(site, pending.guest.email, pending.guest.phone);
    const { challenge } = createChallenge('REGISTER', pending.contact);
    const replacement = { ...pending, id: challenge.id, expiry: challenge.expiry, attempts: 0, hash: hash(challenge.id + ':' + code),
      resendAvailableAt: now + resendDelay };
    challenges.delete(pending.id);
    challenges.set(replacement.id, replacement);
    return demoOtpDetails(replacement, code);
  },
  cancelRegistration(site: Property, input: BusinessInput) {
    if (!registrationDemoCode()) throw new NotFoundError('Phiên đăng ký thử nghiệm hiện không khả dụng.');
    const challenges = accountState().challenges;
    const pending = challenges.get(field(input, 'id', 80));
    if (pending?.demoRegistration && pending.guest?.propertyId === site.id) challenges.delete(pending.id);
    return { ok: true };
  },
  async lookup(site: Property, input: BusinessInput, language: Language) {
    if (!bridgeConfig('MAISONAN_GUEST_BRIDGE')) throw new ValidationError('Xác minh liên hệ hiện chưa khả dụng.');
    const { booking, contact } = known(site, input);
    const { challenge, code, blocked } = createChallenge('LOOKUP', contact);
    if (!blocked && booking && await notifyGuest(contact, { template: 'AURELIA_LOOKUP', language, propertyName: site.name, code }, 'aurelia-' + challenge.id)) {
      accountState().challenges.set(challenge.id, { ...challenge, reservationId: booking.id, guestId: booking.guestId });
    }
    return { id: challenge.id };
  },
  verify(site: Property, input: BusinessInput) {
    const data = accountState(), id = field(input, 'id', 80), code = field(input, 'otp', 6);
    const pending = data.challenges.get(id);
    if (pending?.demoRegistration && (pending.expiry <= Date.now() || pending.attempts >= 6)) {
      throw new RegistrationError('expired-code', 'Mã đã hết hạn hoặc hết lượt thử. Vui lòng quay lại đăng ký hoặc yêu cầu mã mới.');
    }
    if (!pending || pending.expiry <= Date.now() || pending.attempts >= 6) return null;
    if (pending.demoRegistration && (!registrationDemoCode() || pending.guest?.propertyId !== site.id)) return null;
    pending.attempts++;
    if (!compare(pending.hash, hash(id + ':' + code)) ||
      (pending.phoneHash && !compare(pending.phoneHash, hash(id + ':' + String(input.phoneOtp ?? ''))))) return null;
    if (pending.kind === 'LOOKUP') {
      const booking = pending.reservationId && repo.findReservationById(pending.reservationId);
      if (!booking || booking.propertyId !== site.id || booking.guestId !== pending.guestId) return null;
      data.challenges.delete(id);
      return { token: createSession(site, booking.guestId, booking.id), account: false };
    }
    const guest = pending.guest;
    if (!guest || guest.propertyId !== site.id || (guest.demo && !pending.demoRegistration) || data.accounts.has(accountKey(site, guest.email))) return null;
    ensureContactsAvailable(site, guest.email, guest.phone);
    const temporaryId = guest.id, optionalPreferences = preferences().get(temporaryId);
    // A local demonstration code does not prove ownership of historical contact details.
    const ids = new Set(pending.demoRegistration ? [] : historicalMatches(site, guest.name, guest.email));
    if (pending.phoneHash) for (const match of historicalMatches(site, guest.name, guest.phone)) ids.add(match);

    linkHistory(site, guest, [...ids]);
    if (pending.checkout && !pending.demoRegistration && ids.size === 0) walkInMembers().set(guest.id, {});
    if (optionalPreferences && temporaryId !== guest.id) { preferences().delete(temporaryId); preferences().set(guest.id, optionalPreferences); }
    if (pending.preferences) preferences().set(guest.id, { preferences: pending.preferences });
    guest.createdAt = new Date().toISOString();
    guest.status = 'ACTIVE';
    if (pending.demoRegistration) guest.demoVerifiedAt = guest.createdAt;
    data.accounts.set(accountKey(site, guest.email), guest);
    data.challenges.delete(id);
    return { token: createSession(site, guest.id), account: true };
  },
  async login(site: Property, input: BusinessInput) {
    const email = contactValue(field(input, 'email', 150));
    const password = typeof input.password === 'string' ? input.password : '';
    const account = accountState().accounts.get(accountKey(site, email));
    const verified = Buffer.byteLength(password) <= 72 && await bcrypt.compare(password, account?.passwordHash ?? dummyHash);
    if (!account || !verified || (account.status && account.status !== 'ACTIVE') ||
        (account.demo && !await localDemoDatabase(workspace().tx))) return null;
    return { token: createSession(site, account.id) };
  },
  profile(site: Property, token: string | undefined, input: BusinessInput, language: Language) {
    const identity = this.guest(site, token), account = accountFor(identity.id, site)!;
    if (input.name !== undefined) account.name = field(input, 'name', 120);
    account.personal = personalDetails(account.personal ?? {}, input);
    const saved = preferences().get(identity.id)?.preferences;
    preferences().set(identity.id, { preferences: {
      room: input.room === undefined ? saved?.room ?? '' : optionalField(input, 'room', 400),
      dietary: input.dietary === undefined ? saved?.dietary ?? '' : optionalField(input, 'dietary', 400), notes: saved?.notes ?? '',
    } });
    account.language = language;
    const record = experienceState().identities.find((item) => item.id === identity.id && item.propertyId === site.id);
    if (record) { record.name = account.name; record.language = language; }
    return this.me(site, token);
  },
  async changePassword(site: Property, token: string | undefined, input: BusinessInput) {
    const identity = this.guest(site, token);
    const account = accountFor(identity.id, site)!;
    const current = input.currentPassword;
    if (typeof current !== 'string' || Buffer.byteLength(current) > 72 || !await bcrypt.compare(current, account.passwordHash)) {
      throw new RegistrationError('wrong-password', 'Mật khẩu hiện tại chưa chính xác.');
    }
    await replacePassword(site, account, newPassword(input));
    return { changed: true };
  },
  async issueRecovery(site: Property, email: string) {
    if (!await localDemoDatabase(workspace().tx)) throw new NotFoundError('Khôi phục demo hiện không khả dụng.');
    const key = accountKey(site, contactValue(email));
    if (!accountState().accounts.has(key)) throw new NotFoundError('Không tìm thấy tài khoản khách trong SQLite demo.');
    const now = Date.now();
    for (const [digest, recovery] of recoveries()) if (recovery.account === key || recovery.expiresAt <= now) recoveries().delete(digest);
    const code = randomBytes(24).toString('base64url');
    recoveries().set(hash(code), { account: key, expiresAt: now + 15 * 60_000 });
    return code;
  },
  async resetPassword(site: Property, input: BusinessInput) {
    if (!await localDemoDatabase(workspace().tx)) throw new NotFoundError('Khôi phục demo hiện không khả dụng.');
    const code = field(input, 'recoveryCode', 80);
    const recovery = recoveries().get(hash(code));
    const key = accountKey(site, contactValue(field(input, 'email', 150)));
    const account = accountState().accounts.get(key);
    if (!recovery || recovery.account !== key || recovery.expiresAt <= Date.now() || !account) {
      throw new RegistrationError('invalid-recovery', 'Mã khôi phục không hợp lệ hoặc đã hết hạn.');
    }
    await replacePassword(site, account, newPassword(input));
    return { changed: true };
  },
  logout(token?: string) {
    if (token) accountState().sessions.delete(hash(token));
    return { ok: true };
  },
};

