import { registrationPhone,registrationEmail } from '../../../server/src/application/services/registrationContact.ts';
import { getCountries,getCountryCallingCode,getExampleNumber,parsePhoneNumberFromString } from 'libphonenumber-js/max';
import examples from 'libphonenumber-js/examples.mobile.json';
import { languages, locales, translate } from './language.js';
import './payment.css';
import { apiUrl } from '../../src/services/apiOrigin';
import { mimiPortrait, trackMimi } from './mimi.js';
import { introLocale, rememberIntro, replayIntroLabel, takeAutomaticIntro } from '../../src/components/cinematic-intro/shared/session';

const isLanguage = (code) => Object.hasOwn(languages, code);
let chosen;
try { chosen = localStorage.getItem('aurelia-language'); } catch { /* language can still be changed */ }
const state = { language: isLanguage(chosen) ? chosen : 'vi', catalog: null, guest: null, bookings: null,
  roomDates: null, view: null, chatOpen: false, chatFlow: null, messages: [], offer: null, roomIndex: 0, mimiGreeting: '' };
const noticedFeedback = new Set();
const editorialVietnamese = {
  'Our Heritage': 'Câu chuyện Aurelia',
  'Where Saigon meets Indochina.': 'Nơi Sài Gòn gặp gỡ Đông Dương.',
  'At 88 Dong Khoi, the warmth of Saigon is reflected in Indochine lines, hand-finished details and quiet spaces shaped by the rhythm of the city.': 'Tại 88 Đồng Khởi, tinh thần Sài Gòn hiện diện trong đường nét Đông Dương, những chi tiết thủ công và khoảng lặng giữa nhịp sống thành phố.',
  'Our Heritage & Inspiration': 'Câu chuyện & Nguồn cảm hứng',
  'Suggested for you': 'Gợi ý riêng cho bạn',
  'Welcome back, {name}.': 'Chào mừng {name} trở lại.',
  'Completed stays': 'Số lần lưu trú',
  'Guest details': 'Thông tin khách đặt chỗ',
  'Book as a walk-in guest': 'Đặt nhanh & thanh toán',
  'Create an account and continue': 'Tạo tài khoản nhanh và tiếp tục',
  'Held · awaiting payment': 'Đã giữ chỗ · chờ thanh toán',
  'Your reservation is held until payment.': 'Chỗ của bạn đang được giữ đến khi thanh toán.',
  'End guest checkout': 'Kết thúc phiên đặt nhanh',
  'Verify your account':'Xác minh tài khoản',
  'Your demo verification code is:':'Mã xác minh demo của bạn là',
  'Confirm registration':'Xác nhận', 'Edit registration details':'Sửa thông tin',
  'Create account':'Đăng ký tài khoản', 'Country / Region':'Quốc gia/Vùng',
  'Search by country or code':'Tìm tên nước hoặc mã gọi',
  'Check the phone number and selected region.':'Kiểm tra số điện thoại và vùng đã chọn.',
  'Use at least 10 characters and no more than 72 bytes.':'Tối thiểu 10 ký tự, tối đa 72 byte.',

  'Confirm password': 'Xác nhận mật khẩu',
  'Passwords do not match.': 'Mật khẩu xác nhận chưa khớp.',
  'This email already has an Aurelia account.': 'Email này đã có tài khoản Aurelia.',
  'This phone number already has an Aurelia account.': 'Số điện thoại này đã có tài khoản Aurelia.',
  'Please enter all four digits.': 'Vui lòng nhập đủ bốn chữ số.',
  'Please wait 60 seconds before requesting another code.': 'Vui lòng đợi 60 giây trước khi yêu cầu mã mới.',
  'This code expired or reached its attempt limit. Return to registration or request a new code.': 'Mã đã hết hạn hoặc hết lượt thử. Vui lòng quay lại đăng ký hoặc yêu cầu mã mới.',
  'Your demo code is ready.': 'Mã OTP đã sẵn sàng.',
  'Save profile': 'Lưu hồ sơ',
  'Profile saved.': 'Đã lưu hồ sơ.',
  'Customer ID': 'Mã khách hàng', 'Date of birth': 'Ngày sinh', 'Nationality': 'Quốc tịch',
  'Profile photo': 'Ảnh đại diện', 'Remove photo': 'Gỡ ảnh đại diện', 'Food allergies': 'Dị ứng thực phẩm',
  'Special requests': 'Yêu cầu đặc biệt', 'Membership': 'Thẻ thành viên', 'Membership benefits': 'Quyền lợi thành viên',
  'Member': 'Thành viên', 'Silver': 'Bạc', 'Gold': 'Vàng', 'Diamond': 'Kim Cương',
  'Eligible spending': 'Chi tiêu đủ điều kiện', 'Completed nights': 'Đêm lưu trú', 'Next tier': 'Hạng tiếp theo',
  'Qualify by spending or completed nights.': 'Đạt một trong hai mốc chi tiêu hoặc số đêm lưu trú.',
  'You have reached Diamond.': 'Bạn đã đạt hạng Kim Cương.', 'Tier history': 'Lịch sử thay đổi hạng',
  'No tier changes have been recorded.': 'Chưa ghi nhận thay đổi hạng.', 'Available offers': 'Ưu đãi đang có',
  'Manage your bookings, invoices and preferences in one place.': 'Quản lý đặt chỗ, hóa đơn và sở thích trên cùng một tài khoản.',
  'No additional benefits are configured for this tier.': 'Chưa có quyền lợi bổ sung được cấu hình cho hạng này.',
  'Contact reception to update your verified email or phone.': 'Liên hệ Lễ tân để cập nhật email hoặc số điện thoại đã xác minh.',
  'Change password': 'Đổi mật khẩu', 'Forgot password?': 'Quên mật khẩu?', 'Current password': 'Mật khẩu hiện tại', 'New password': 'Mật khẩu mới',
  'Reset password': 'Đặt lại mật khẩu', 'Recovery code': 'Mã khôi phục',
  'Please contact reception to verify your identity and recover account access.': 'Vui lòng liên hệ Lễ tân để xác minh danh tính và được hỗ trợ khôi phục tài khoản.',
  'Use the one-time recovery code issued by the local demo operator.': 'Nhập mã khôi phục dùng một lần do quản trị viên demo cục bộ cấp.',
  'Password updated. Please sign in again.': 'Đã cập nhật mật khẩu. Vui lòng đăng nhập lại.',
  'The current password is incorrect.': 'Mật khẩu hiện tại chưa chính xác.', 'Choose a different password.': 'Mật khẩu mới cần khác mật khẩu hiện tại.',
  'The recovery code is invalid or expired.': 'Mã khôi phục không hợp lệ hoặc đã hết hạn.',
  'Use at least 10 characters and no more than 72 bytes.': 'Mật khẩu cần ít nhất 10 ký tự và tối đa 72 byte.',
  'Please enter a valid date of birth.': 'Vui lòng nhập ngày sinh hợp lệ.', 'Choose a valid photo up to 8 MB.': 'Vui lòng chọn ảnh hợp lệ tối đa 8 MB.',
  'Upcoming reservations': 'Đặt phòng sắp tới', 'Current stay': 'Đang lưu trú', 'Past stays': 'Lịch sử lưu trú',
  'Cancelled reservations': 'Đặt phòng đã hủy', 'Service history': 'Lịch sử dịch vụ', 'Invoices and payments': 'Hóa đơn và thanh toán',
  'Submitted feedback': 'Phản hồi đã gửi', 'Test payment': 'Thanh toán thử', 'Payment history': 'Lịch sử thanh toán',
  'Feedback category': 'Loại phản hồi', 'Room quality': 'Chất lượng phòng nghỉ', 'Staff service': 'Thái độ nhân viên',
  'Housekeeping': 'Dịch vụ buồng phòng', 'Billing': 'Hóa đơn', 'Amenities': 'Tiện nghi', 'Support request': 'Yêu cầu hỗ trợ',
  'Other complaint': 'Khiếu nại khác', 'Related booking or service': 'Đặt phòng hoặc dịch vụ liên quan',
  'No linked booking': 'Không kèm đặt chỗ', 'No rating': 'Không chấm sao', 'Awaiting acknowledgment': 'Chờ tiếp nhận',
  'Enter the verification code if you received one.': 'Nếu đã nhận được mã xác minh, hãy nhập mã bên dưới.',
  'Received': 'Đã tiếp nhận', 'Awaiting manager review': 'Chờ quản lý duyệt', 'Awaiting guest confirmation': 'Chờ khách xác nhận',
  'Resolution': 'Kết quả xử lý', 'Your feedback has an update. Open your booking history to confirm.': 'Phản hồi của bạn đã có kết quả. Mở lịch sử đặt chỗ để xác nhận.',
  'Registration successful! Welcome to Aurelia Grand Saigon, {name}.': 'Đăng ký thành công! Chào mừng {name} đến với Aurelia Grand Saigon.',
  'Hello, {name}! I’m Mimi, here to help you make the most of Aurelia Grand Saigon. Would you like to explore our rooms or discover the hotel experiences today?': 'Xin chào {name}! Mimi rất vui được đồng hành cùng bạn tại Aurelia Grand Saigon. Bạn muốn khám phá phòng nghỉ hay trải nghiệm các dịch vụ của khách sạn hôm nay?',
  'Confirm & pay': 'Xác nhận & Thanh toán',
  'Payment confirmed': 'Đã thanh toán',
  'Confirm demo payment': 'Xác nhận thanh toán thử',
  'Demo payment · no funds are collected.': 'Thanh toán thử nghiệm, không thu tiền.',
  'Payment is being verified.': 'Đang xác minh kết quả thanh toán.',
  'Thank you, {name}. Your payment is confirmed. We look forward to welcoming you to Aurelia.': 'Cảm ơn {name}. Aurelia đã xác nhận thanh toán và rất mong được đón tiếp bạn.',
  'Mimi can help you plan your stay.': 'Mimi có thể giúp bạn lên lịch cho kỳ lưu trú.',
  'Open Mimi concierge': 'Mở trợ lý Mimi',
  'Aurelia Concierge': 'Trợ lý khách hàng Aurelia',
  'Previous room': 'Hạng phòng trước', 'Next room': 'Hạng phòng tiếp theo',
};
const t = (key) => state.language === 'vi' && editorialVietnamese[key] ? editorialVietnamese[key] : translate(key, state.language);
const personalized = (key, name) => t(key).replace('{name}', () => name);
const tierLabel = (tier) => t(({ MEMBER: 'Member', SILVER: 'Silver', GOLD: 'Gold', DIAMOND: 'Diamond' })[tier] ?? 'Member');
const registrationErrors = {
  'invalid-email': 'Enter a valid email address.',
  'phone-required': 'Enter your phone number.',
  'invalid-phone':'Check the phone number and selected region.',

  'registration-unavailable': 'Online registration is currently unavailable. Please contact reception.',
  'email-in-use': 'This email already has an Aurelia account.',
  'phone-in-use': 'This phone number already has an Aurelia account.',
  'password-mismatch': 'Passwords do not match.',

  'wait-for-code': 'Please wait 60 seconds before requesting another code.',
  'expired-code': 'This code expired or reached its attempt limit. Return to registration or request a new code.',
  'wrong-password': 'The current password is incorrect.', 'password-unchanged': 'Choose a different password.',
  'invalid-recovery': 'The recovery code is invalid or expired.', 'password-length': 'Use at least 10 characters and no more than 72 bytes.',
  'birth-date': 'Please enter a valid date of birth.', avatar: 'Choose a valid photo up to 8 MB.',
};
const registrationFields = {
  'invalid-email': 'email', 'email-in-use': 'email',
  'phone-required': 'phone', 'invalid-phone': 'phone', 'phone-in-use': 'phone',
  'password-length': 'password', 'password-mismatch': 'confirmPassword',
};
const formatLocale = () => locales[state.language];
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const text = (key) => escape(t(key));
const logo = '<span class="wordmark">AURELIA<small>GRAND SAIGON</small></span>';
const at = (id) => document.getElementById(id);
const modal = at('modal');
const money = (amount) => amount == null ? '—' : new Intl.NumberFormat(formatLocale(), { style: 'currency', currency: 'VND' }).format(amount);
const localDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const dayPlus = (day, days) => new Date(Date.parse(day) + days * 86400000).toISOString().slice(0, 10);
const today = () => state.catalog?.today ?? localDay();
const clock = (date) => date ? new Intl.DateTimeFormat(formatLocale(), { timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(date)) : '';
const nav = [['rooms','Rooms & Suites'], ['heritage','Our Heritage'], ['tea','Afternoon Tea Lounge'], ['pool','Pool & Cabana']];
const products = { CLASSIC: 'Classic Set', ROYAL: 'Royal Set', HERBAL: 'Herbal Set', CABANA: 'Private Cabana', DAY_PASS: 'Pool Day Pass' };
const feedbackCategories = { ROOM_QUALITY:'Room quality', STAFF:'Staff service', HOUSEKEEPING:'Housekeeping', TEA:'Afternoon Tea Lounge',
  POOL:'Pool & Cabana', SKY_BAR:'Sky Bar', BILLING:'Billing', AMENITIES:'Amenities', SUPPORT:'Support request', COMPLAINT:'Other complaint' };
const statuses = { CONFIRMED: 'Confirmed', CHECKED_IN: 'Checked in', CHECKED_OUT: 'Checked out', CANCELLED: 'Cancelled', NO_SHOW: 'No-show', COMPLETED: 'Completed', ARRIVED: 'Arrived' };
const previews = [
  { id: 'rt-lgs-dlx', category: 'DELUXE', name: 'Deluxe City View', image: 'deluxeCityView', guests: 2 },
  { id: 'rt-lgs-ste', category: 'SUITE', name: 'Executive Suite', image: 'executiveKing', guests: 2 },
  { id: 'rt-lgs-pht', category: 'PENTHOUSE', name: 'Presidential Suite', image: 'executiveKing', guests: 4 },
];
const roomCopy = {
  DELUXE: 'A restful retreat with the city just beyond your window.',
  SUITE: 'Separate living space and panoramic views over Saigon.',
  PENTHOUSE: 'Generous private spaces for an exceptional stay above the city.',
};
const glyph = (name) => ({
  arrow: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>',
  lock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="5" y="11" width="14" height="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  chat: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H3l2-4A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11h9m-9 4h5"/></svg>',
  eye: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  eyeOff: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m3 3 18 18M9 6c1-.3 2-.5 3-.5 6.5 0 10 6.5 10 6.5s-.9 1.6-2.6 3.2M6 7.6C3.3 9.6 2 12 2 12s3.5 6.5 10 6.5c1.7 0 3.2-.4 4.5-1"/></svg>',
}[name]);
const image = (file, alt, eager = false) =>
  `<img src="/aurelia-saigon/public/${escape(file.includes('.') ? file : file + '.webp')}" alt="${escape(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
const action = (name, title, classes = 'btn outline', extra = '') =>
  `<button type="button" class="${classes}" data-open="${name}" ${extra}>${text(title)}</button>`;
const choice = (value, label, selected) => `<option value="${escape(value)}" ${value == selected ? 'selected' : ''}>${escape(label)}</option>`;
const field = (name, label, options = {}) =>
  `<label class="field">${text(label)}<input name="${name}" type="${options.type ?? 'text'}" value="${escape(options.value)}" ${options.min ? 'min="' + escape(options.min) + '"' : ''} ${options.max ? 'max="' + escape(options.max) + '"' : ''} ${options.maxLength ? 'maxlength="' + options.maxLength + '"' : ''} ${options.autocomplete ? 'autocomplete="' + options.autocomplete + '"' : ''} ${options.required === false ? '' : 'required'} ${options.readonly ? 'readonly' : ''}${options.registration ? ` aria-describedby="register-${name}-error"` : ''}>${options.registration ? `<span id="register-${name}-error" class="field-error" hidden></span>` : ''}</label>`;
const select = (name, label, values, selected, data = '') => `<label class="field">${text(label)}<select name="${name}" ${data} required>${values.map(([value, title]) => choice(value, title, selected)).join('')}</select></label>`;
const box = (name, label, value = '', maxLength = 500, required = false) => `<label class="field">${text(label)}<textarea name="${name}" rows="2" maxlength="${maxLength}" ${required ? 'required' : ''}>${escape(value)}</textarea></label>`;
const submit = (key) => `<button type="submit" class="btn primary">${text(key)}</button>`;
const form = (name, content, key) => `<form class="stack" data-form="${name}">${content}<p class="message" role="status" data-message hidden></p>${submit(key)}</form>`;
const message = (value, success = false) => `<p class="message ${success ? 'success' : ''}">${escape(value)}</p>`;
const requestId = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + '-' + Math.random().toString(36).slice(2);

async function api(path, body, base = '/api/aurelia') {
  const res = await fetch(apiUrl(base + path), { credentials: 'include', cache: 'no-store',
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify({ ...body, language: state.language }),
      headers: { 'Content-Type': 'application/json', 'x-luxora-request': '1' } }),
  }).catch(() => {
    throw new Error(t('Cannot connect to the server. Please try again.'));
  });
  const result = await res.json().catch(() => ({}));
  if (path === '/catalog' && (!res.ok || typeof result?.registrationAvailable !== 'boolean' || !Array.isArray(result?.rooms))) {
    throw new Error(t('We could not complete your request. Please try again.'));
  }
  if (path === '/login' && (res.status >= 500 || (res.ok && typeof result?.verified !== 'boolean'))) {
    throw new Error(t('The sign-in service is temporarily unavailable. Please try again.'));
  }
  if (!res.ok) {
    const label = Object.hasOwn(registrationErrors, result?.reason) && registrationErrors[result.reason];
    const error = new Error(label ? t(label) : state.language === 'vi' && result?.error ? result.error : t('We could not complete your request. Please try again.'));
    error.reason = result?.reason;
    throw error;
  }
  return result;
}
let toastTimer;
function toast(value, success = false) {
  const node = at('toast');
  node.textContent = value;
  node.classList.toggle('otp-welcome', success);
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 5500);
}
function dateFields(values = {}) {
  const checkIn = values.checkIn ?? today();
  return field('checkIn', 'Check-in', { type: 'date', value: checkIn, min: today() }) +
    field('checkOut', 'Check-out', { type: 'date', value: values.checkOut ?? dayPlus(checkIn, 1), min: dayPlus(checkIn, 1) }) +
    select('people', 'Guests', [1, 2, 3, 4].map((count) => [count, String(count)]), values.people ?? 2);
}
function selectedGuest() {
  const guest = state.guest;
  return guest ? `<p class="meta"><strong>${escape(guest.name)}</strong> · ${escape(guest.email)} · ${escape(guest.phone)}</p>` : '';
}

function header() {
  const guest = state.guest;
  const initials = guest?.name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join('').toLocaleUpperCase(formatLocale());
  at('top').innerHTML = `<div class="header-inner"><a href="/aurelia-saigon" aria-label="Aurelia Grand Saigon">${logo}</a>
    <nav class="main-nav" id="site-nav" aria-label="${text('Navigation')}">${nav.map(([id, title]) => `<a href="#${id}">${text(title)}</a>`).join('')}</nav>
    <div class="header-actions"><select id="language" aria-label="${text('Language')}">${Object.entries(languages).map(([id, title]) => choice(id, title, state.language)).join('')}</select>
    ${guest ? `<details class="profile-menu"><summary><span class="guest-avatar" aria-hidden="true">${guest.personal?.avatar ? `<img alt="" src="${escape(guest.personal.avatar)}">` : escape(initials)}</span><span>${escape(guest.name)}</span></summary><div class="menu">
      ${action('profile','Profile & Preferences','quiet')}${action('membership','Membership','quiet')}${action('bookings','Bookings & Services History','quiet')}
      ${action('invoices','My Electronic Invoices','quiet')}${action('feedback','Share feedback','quiet')}${action('logout','Sign out','quiet')}</div></details>`
    : (state.bookings?.checkoutGuest ? action('bookings','Your bookings','quiet') : '') + action('login','Sign in','quiet') + action('register','Register','btn outline')}</div>
    <button class="nav-toggle" id="menu-toggle" type="button" aria-controls="site-nav" aria-expanded="false" aria-label="${text('Navigation')}">☰</button></div>`;
}
function roomCard(room, featured = false) {
  return `<article class="room-card"><picture>${image(room.image, room.name)}</picture><div class="room-copy">
    ${featured ? '<p class="room-recommended">' + text('Suggested for you') + '</p>' : ''}<h3>${escape(room.name)}</h3><p>${text(roomCopy[room.category])}</p>
    <div class="meta">${room.area ? '<span>' + escape(room.area) + ' m²</span>' : ''}<span>${escape(room.guests)} ${text('Guests').toLowerCase()}</span></div>
    <div class="room-bottom"><div>${room.from ? `<small>${text('From')}</small><strong>${money(room.from)} <small>/ ${text('per night')}</small></strong>` : ''}</div>
      <button type="button" class="text-link" data-open="room" data-room="${escape(room.id)}">${text('Book this room')}${glyph('arrow')}</button></div></div></article>`;
}
function experience(id, reverse) {
  const tea = id === 'tea';
  const title = tea ? 'Afternoon tea, beautifully paced.' : 'A quieter side of the city.';
  return `<section class="experience ${reverse ? 'reverse' : ''}" id="${id}">
    ${image(tea ? 'aurelia-afternoon-tea.jpg' : 'presidentialPoolVilla', t(tea ? 'Afternoon Tea Lounge' : 'Pool & Cabana'))}
    <div class="experience-body"><div class="overline">${text(tea ? 'AFTERNOONS AT AURELIA' : 'BY THE WATER')}</div><h2>${text(title)}</h2>
      <p>${text(tea ? 'Seasonal pastries and carefully selected teas, served in the Lounge each afternoon.' : 'Settle into a private cabana or spend the day by the infinity pool.')}</p>
      <div class="meta"><span>${tea ? '14:00–17:30' : '08:00–20:00'}</span><span>${escape(advertisedPrice(tea ? 'CLASSIC' : 'CABANA'))}</span>
        <span>${escape(advertisedPrice(tea ? 'ROYAL' : 'DAY_PASS'))}</span>${tea ? '<span>' + escape(advertisedPrice('HERBAL')) + '</span>' : ''}</div>
      ${action(id, tea ? 'Reserve afternoon tea' : 'Reserve the pool','btn primary')}</div></section>`;
}
function roomCollection() {
  const rooms = state.catalog?.rooms?.length ? state.catalog.rooms : previews;
  const preference = (state.guest?.preferences?.room ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const roomsByPreference = /presidential|penthouse|rieng tu|private|rong|spacious/.test(preference) ? 'PENTHOUSE' :
    /tang cao|high floor|skyline|suite|panoram/.test(preference) ? 'SUITE' : /yen tinh|quiet|gan thang may|elevator|deluxe/.test(preference) ? 'DELUXE' : '';
  const preferred = rooms.find((room) => room.category === roomsByPreference);
  return { preferred, rooms: preferred ? [preferred, ...rooms.filter((room) => room.id !== preferred.id)] : rooms };
}
function roomGallery() {
  const { rooms, preferred } = roomCollection();
  const index = Math.min(state.roomIndex, rooms.length - 1), selected = rooms[index];
  return `<div class="room-gallery-frame"><div class="room-showing">${roomCard(selected, selected.id === preferred?.id)}</div>
    <div class="room-gallery-nav"><div class="room-choices">${rooms.map((room, i) =>
      `<button type="button" class="room-choice" data-open="room-choice" data-index="${i}" aria-pressed="${i === index}">${escape(room.name)}</button>`).join('')}</div>
      <div class="room-arrows"><button type="button" data-open="room-choice" data-index="${(index + rooms.length - 1) % rooms.length}" aria-label="${text('Previous room')}">←</button>
      <button type="button" data-open="room-choice" data-index="${(index + 1) % rooms.length}" aria-label="${text('Next room')}">→</button></div></div></div>`;
}

function showPage() {
  document.documentElement.lang = state.language;
  document.querySelector('.skip').textContent = t('Main content');
  header();
  at('main').innerHTML = `<section class="hero"><div class="hero-image">${image('aurelia-saigon-hero.jpg','',true)}</div><div class="hero-shade"></div>
    <div class="hero-inner"><div class="overline">${text('DON KHOI · HO CHI MINH CITY')}</div><h1>${text('Saigon,')}<br><em>${text('at its most refined.')}</em></h1>
    ${state.guest ? '<p class="hero-welcome">' + escape(personalized('Welcome back, {name}.', state.guest.name)) + '</p>' : ''}<p>${text('A landmark stay on Dong Khoi, with skyline suites, afternoons over tea and quiet moments by the water.')}</p>
    <a class="btn outline" href="#rooms">${text('Explore our rooms')}${glyph('arrow')}</a></div></section>
    <form class="booking-strip" data-form="search"><h2>${text('Your Saigon stay')}</h2>${dateFields(state.roomDates ?? {})}${submit('Check availability')}</form>
    <section class="section content" id="rooms"><header class="section-heading"><div><div class="overline">${text('STAY IN SAIGON')}</div>
      <h2>${text('Rooms with a sense of place.')}</h2><p>${text('Quiet interiors, generous space and a new perspective on the city.')}</p></div>
      <a class="text-link" href="#tea">${text('Afternoon Tea Lounge')}${glyph('arrow')}</a></header>
      <div id="room-gallery">${roomGallery()}</div></section>
    <section class="heritage" id="heritage">
      <figure>${image('executiveKing', 'Aurelia Grand Saigon')}</figure>
      <div><p class="overline">${text('Our Heritage & Inspiration')}</p><h2>${text('Where Saigon meets Indochina.')}</h2>
      <p>${text('At 88 Dong Khoi, the warmth of Saigon is reflected in Indochine lines, hand-finished details and quiet spaces shaped by the rhythm of the city.')}</p>
      <span class="heritage-address">88 Đồng Khởi · Sài Gòn</span></div>
    </section>
    <div class="experience-band"><div class="section content">${experience('tea',false)}${experience('pool',true)}</div></div>`;
  at('footer').innerHTML = `<div class="content"><div class="footer-top"><div>${logo}<p>${escape(state.catalog?.address || 'Đồng Khởi, Sài Gòn · Việt Nam')}</p></div>
    <nav class="footer-links" aria-label="${text('Navigation')}">${nav.map(([id,title]) => `<a href="#${id}">${text(title)}</a>`).join('')}</nav></div>
    <div class="footer-base"><span>© ${new Date().getFullYear()} Aurelia Grand Saigon</span>
    <button type="button" class="quiet" data-open="replay-intro">${escape(replayIntroLabel(state.language))}</button>
    <a class="admin-lock" href="/login" aria-label="${text('Hotel administration')}">${glyph('lock')}</a></div></div>`;
}
let otpTimer;
function dialog(title, body) {
  clearInterval(otpTimer);
  modal.removeAttribute('aria-describedby');
  at('modal-body').innerHTML = `<header class="dialog-head"><h2 id="modal-title">${text(title)}</h2><button type="button" class="close" data-open="close" aria-label="${text('Close')}">×</button></header>
    <div class="dialog-inner stack">${body}</div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
const authPrompt = () => message(t('Sign in to complete your booking.')) + `<div>${action('login','Sign in','btn primary')} ${action('register','Register')}</div>`;
async function signIn() {
  state.view = { name: 'login' };
  const email = field('email','Email address',{ type:'email', autocomplete:'username' });
  const password = field('password','Password',{ type:'password', autocomplete:'current-password' });
  dialog('Sign in', `<form class="stack" data-form="login">${email}<div class="login-password">${password}
    <button type="button" class="password-toggle" aria-label="${text('Show password')}" data-password-toggle>${glyph('eye')}</button></div>
    <p class="message" role="status" data-message hidden></p>
    <button type="submit" class="btn primary"><span class="otp-spinner" aria-hidden="true"></span><span data-signin-idle>${text('Sign in')}</span>
      <span data-signin-busy>${text('Signing in…')}</span></button></form>` + action('register','Register','text-link') +
    action('forgot-password','Forgot password?','text-link'));
  const login = modal.querySelector('[data-form=login]');
  const toggle = login.querySelector('[data-password-toggle]');
  toggle.addEventListener('click', () => {
    const input = login.elements.password;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-label', t(show ? 'Hide password' : 'Show password'));
    toggle.innerHTML = glyph(show ? 'eyeOff' : 'eye');
  });
  if (__LUXORA_DEMO_PICKERS__) {
    const customers = await api('/demo-customers', undefined, '/api/public').catch(() => []);
    if (!login.isConnected || !modal.open || !customers.length) return;
    const labels = state.language === 'vi' ? { title:'Tài khoản trải nghiệm', use:'Sử dụng tài khoản', services:'Đã đặt dịch vụ', fresh:'Khách mới' } :
      { title:'Demo accounts', use:'Use account', services:'Services booked', fresh:'New guest' };
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'btn outline';
    trigger.textContent = labels.title;
    trigger.onclick = async () => {
      try {
        const { openDemoAccountPicker } = await import('../../src/components/auth/demoAccountPicker');
        if (!login.isConnected || !modal.open) return;
        const entries = customers.map((guest) => ({ name: guest.name, email: guest.email, details: [tierLabel(guest.loyaltyTier),
          t('Completed stays') + ' ' + guest.stays, statuses[guest.status] ? t(statuses[guest.status]) : guest.status === 'SERVICE' ? labels.services : labels.fresh] }));
        openDemoAccountPicker(entries, { ...labels, close: t('Close') }, (email, password) => {
          login.elements.email.value = email;
          login.elements.password.value = password;
        });
      } catch { toast(t('We could not complete your request. Please try again.')); }
    };
    login.after(trigger);
  }
}
function registrationError(input, error) {
  const feedback = at(`register-${input.name}-error`);
  if (!feedback) return;
  feedback.textContent = error;
  feedback.hidden = !error;
  if (error) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}
function regionError(form) {
  const raw=form.elements.phone.value.trim();
  const region=raw.startsWith('+') && parsePhoneNumberFromString(raw)?.country;
  if (region && region!==form.elements.country.value) {
    const label=new Intl.DisplayNames(state.language,{type:'region'}).of(region);
    return state.language==='vi'?'Vui lòng đổi vùng sang '+label+'.':'Please change your region to '+label+'.';
  }
  return registrationErrors['invalid-phone'];
}

function installRegion(form, initial) {
  const holder=form.querySelector('.region'), button=holder.querySelector('button');
  const list=holder.querySelector('#region-list'), search=list.querySelector('input'), options=list.querySelector('select');
  const names=new Intl.DisplayNames(state.language,{type:'region'});
  const regionNames=['vi','en'].map(lang=>new Intl.DisplayNames(lang,{type:'region'}));
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
  const regions=getCountries().map(iso=>{
    const name=names.of(iso);
    const flag=String.fromCodePoint(...[...iso].map(c=>127397+c.charCodeAt(0)));
    return {iso,name,index:fold([iso,name,...regionNames.map(n=>n.of(iso)),'+'+getCountryCallingCode(iso)].join(' ')),label:flag+' '+name+' +'+getCountryCallingCode(iso)};
  }).sort((a,b)=>a.name.localeCompare(b.name,state.language));
  const phone=form.elements.phone;
  function choose(iso) {
    const region=regions.find(item=>item.iso===iso);
    if(!region)return;
    form.elements.country.value=iso;
    button.textContent=region.label;
    phone.placeholder=getExampleNumber(iso,examples)?.formatNational() || '';
    if(phone.value)registrationError(phone,registrationPhone(phone.value,iso)?'':t(regionError(form)));
    list.hidden=true;
    button.setAttribute('aria-expanded','false');
  }
  function filter(){
    const matches=regions.filter(item=>item.index.includes(fold(search.value.trim())));
    options.replaceChildren(...matches.map(({iso,label})=>new Option(label,iso)));
    options.selectedIndex=matches.length?0:-1;
  }
  choose(initial);
  button.onclick=()=>{
    list.hidden=!list.hidden;
    button.setAttribute('aria-expanded',String(!list.hidden));
    if(!list.hidden){search.value=''; filter(); options.value=form.elements.country.value; search.focus();}
  };
  search.oninput=filter;
  list.onkeydown=e=>{
    if(e.key==='ArrowDown' && e.target===search){e.preventDefault();options.focus();}
    if(e.key==='Enter'||e.key==='Escape'){
      e.preventDefault();e.stopPropagation();
      choose(e.key==='Enter'?options.value:form.elements.country.value);
      if(list.hidden)button.focus();
    }
  };
  options.onclick=()=>{choose(options.value);phone.focus();};
  holder.onfocusout=e=>{if(e.relatedTarget && !holder.contains(e.relatedTarget))choose(form.elements.country.value);};
}
function validateRegistration(form, body) {

  body.name = body.name.trim();
  body.email = body.email.trim().toLowerCase();
  body.phone = body.phone.trim();

  const errors = {};
  if (!body.name) errors.name = 'Enter your full name.';
  if (!registrationEmail(body.email) || form.elements.email.validity.typeMismatch) errors.email = registrationErrors['invalid-email'];
  if (!body.phone) errors.phone = registrationErrors['phone-required'];
  else if (!registrationPhone(body.phone, body.country)) errors.phone = regionError(form);

  if ([...body.password].length < 10 || new TextEncoder().encode(body.password).length > 72) errors.password = registrationErrors['password-length'];
  if (body.password !== body.confirmPassword) errors.confirmPassword = registrationErrors['password-mismatch'];
  for (const name of ['name', 'email', 'phone', 'password', 'confirmPassword']) {
    registrationError(form.elements[name], errors[name] ? t(errors[name]) : '');
  }
  const first = Object.keys(errors)[0];
  if (first) form.elements[first].focus();
  return !first;
}
async function register(contact = {}, checkout = false) {
  if (!state.catalog) {
    const loading = { name: 'register-loading' };
    state.view = loading;
    dialog('Register', message(t('Loading registration options…')));
    await ready;
    if (!modal.open || state.view !== loading) return;
    if (!state.catalog) {
      try { state.catalog = await api('/catalog'); }
      catch (error) {
        if (modal.open && state.view === loading) {
          dialog('Register',message(error.message)+'<button type="button" class="btn primary" data-retry-registration>'+
            (state.language === 'vi' ? 'Thử kết nối lại' : 'Retry')+'</button>');
          modal.querySelector('[data-retry-registration]').onclick=()=>register(contact,checkout);
        }
        return;
      }
      if (!modal.open || state.view !== loading) return;
    }
  }
  state.view = { name: 'register' };
  if (state.catalog?.registrationAvailable !== true) {
    dialog('Register', message(t(registrationErrors['registration-unavailable'])) + action('retry-catalog',state.language==='vi'?'Thử lại':'Retry','text-link') + action('login', 'Sign in', 'text-link'));
    return;
  }
  dialog('Register', form('register', `${checkout ? '<input type="hidden" name="checkout" value="1">' : ''}<div class="columns">
    ${field('name','Full name',{ autocomplete:'name', value:contact.name, maxLength:120, registration:true })}
    ${field('email','Email address',{ type:'email', autocomplete:'email', value:contact.email, maxLength:150, registration:true })}
    <div class="field region"><label for="reg-region">${text('Country / Region')}</label>
      <button type="button" class="region-pick" aria-expanded="false" aria-controls="region-list" id="reg-region"></button>
      <input type="hidden" name="country"><div id="region-list" hidden>
        <input type="search" aria-label="${text('Search by country or code')}" placeholder="${text('Search by country or code')}">
        <select size="5" aria-label="${text('Country / Region')}"></select>
      </div></div>
    ${field('phone','Phone number',{ type:'tel', autocomplete:'tel', value:contact.phone, maxLength:28, registration:true })}
    ${field('password','Password',{ type:'password', autocomplete:'new-password', maxLength:72, registration:true })}
    ${field('confirmPassword','Confirm password',{ type:'password', autocomplete:'new-password', maxLength:72, registration:true })}
    </div><small>${text(registrationErrors['password-length'])}</small>`, 'Create account') +
    action('login','Sign in','text-link') + '<button class="text-link" type="button" data-reg-lang>'+ (state.language==='vi'?'English':'Tiếng Việt')+'</button>');

  const registration = modal.querySelector('[data-form="register"]');
  registration.noValidate = true;
  installRegion(registration, contact.country || 'VN');
  for (const input of [registration.elements.password, registration.elements.confirmPassword]) {
    const wrap=document.createElement('div');
    wrap.className='reg-secret';
    input.replaceWith(wrap);
    const button=document.createElement('button');
    button.type='button';
    const update=()=>{
      button.innerHTML=glyph(input.type==='password'?'eye':'eyeOff');
      button.setAttribute('aria-label', t(input.type==='password'?'Show password':'Hide password'));
    };
    button.onclick=()=>{input.type=input.type==='password'?'text':'password';update();input.focus();};
    update();
    wrap.append(input,button);
  }
  modal.querySelector('[data-reg-lang]').onclick=()=>{
    if(busy)return;
    const values=Object.fromEntries(new FormData(registration));
    state.language=state.language==='vi'?'en':'vi';
    try {localStorage.setItem('aurelia-language',state.language);}catch{}
    showPage(); showConcierge(); register(values,checkout);
  };
  registration.elements.password.value = contact.password ?? '';
  registration.elements.confirmPassword.value = contact.confirmPassword ?? '';
  registration.addEventListener('input', ({ target }) => {
    if (target.getAttribute('aria-invalid')) registrationError(target, '');
  });
}
const otpValue = (form) => Array.from(form.querySelectorAll('.otp-fields input'), (input) => input.value).join('');
function updateOtpSubmit(form) {
  form.querySelector('.otp-confirm').disabled = busy || !/^\d{4}$/.test(otpValue(form));
}
function demoVerification(challenge, contact, checkout) {
  state.view = { name: 'verify-demo', challenge, contact, checkout };
  dialog('Verify your account', `<div class="otp-intro"><span class="otp-lock">${glyph('lock')}</span>
    <p id="otp-description">${text('Enter the verification code to complete your Aurelia Grand Saigon registration.')}</p>
    <p class="otp-email">${escape(challenge.email)}</p></div>
    <div class="otp-display"><span>${text('Your demo verification code is:')}</span><strong>${escape(challenge.demoCode)}</strong></div>
    <form class="stack otp-form" data-form="verify-demo">
      <fieldset class="otp-fields"><legend class="otp-visually-hidden">${text('Verification code')}</legend>
      ${Array.from({ length: 4 }, (_, index) => `<input name="digit${index}" type="text" inputmode="numeric" autocomplete="off" maxlength="1" aria-label="${text('Digit')} ${index + 1}">`).join('')}</fieldset>
      <p class="message" role="status" data-message hidden></p>
      <button type="submit" class="btn primary otp-confirm" disabled><span class="otp-spinner" aria-hidden="true"></span>${text('Confirm registration')}</button>
      <div class="otp-actions"><button type="button" class="text-link" data-open="otp-resend" disabled>${text('Resend code')} <span data-countdown aria-hidden="true"></span></button>
        ${action('otp-edit','Edit registration details','text-link')}</div>
    </form>`);
  modal.setAttribute('aria-describedby', 'otp-description');
  const form = modal.querySelector('[data-form=verify-demo]');
  const digits = [...form.querySelectorAll('.otp-fields input')];
  const resend = form.querySelector('[data-open=otp-resend]');
  const countdown = form.querySelector('[data-countdown]');
  function updateCountdown() {
    const remaining = Math.max(0, Math.ceil((challenge.resendAvailableAt - Date.now()) / 1000));
    resend.disabled = remaining > 0 || busy;
    countdown.textContent = remaining ? `(${remaining}s)` : '';
    if (!modal.open || !form.isConnected) clearInterval(otpTimer);
  }
  for (const [index, input] of digits.entries()) {
    input.addEventListener('focus', () => input.select());
    input.addEventListener('input', () => {
      input.value = input.value.replace(/[^0-9]/g, '').slice(0, 1);
      updateOtpSubmit(form);
      if (input.value) digits[index + 1]?.focus();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        if (!form.querySelector('.otp-confirm').disabled) form.requestSubmit();
        return;
      }
      if (event.key === 'Backspace' && !input.value && index > 0) {
        event.preventDefault();
        digits[index - 1].value = '';
        digits[index - 1].focus();
        updateOtpSubmit(form);
      }
      if (event.key === 'ArrowLeft') digits[index - 1]?.focus();
      if (event.key === 'ArrowRight') digits[index + 1]?.focus();
    });
    input.addEventListener('paste', (event) => {
      event.preventDefault();
      const pasted = event.clipboardData.getData('text').trim().replace(/\s/g, '');
      if (!/^\d{1,4}$/.test(pasted)) return;
      const start = pasted.length === 4 ? 0 : index;
      [...pasted].forEach((digit, offset) => { if (digits[start + offset]) digits[start + offset].value = digit; });
      digits[Math.min(3, start + pasted.length)].focus();
      updateOtpSubmit(form);
    });
  }
  digits[0].focus();
  updateCountdown();
  otpTimer = setInterval(updateCountdown, 250);
}
function lookup(inChat = false, suggestedCode = '') {
  const body = form(inChat ? 'lookup-chat' : 'lookup',
    field('code','Booking reference',{ maxLength:80, value:suggestedCode }) + field('contact','Email or phone number',{ maxLength:150 }), 'Send verification code');
  if (inChat) { state.chatFlow = { name: 'lookup', body }; showConcierge(); return; }
  state.view = { name: 'lookup' };
  dialog('Find a booking', body + action('login','Sign in','text-link'));
}
function verifyForm(challenge, inChat = false, registration = false) {
  const body = message(t('Enter the verification code if you received one.')) + form(inChat ? 'verify-chat' : 'verify',
    field('otp',challenge.phoneRequired ? 'Email code' : 'Verification code',{ maxLength:6, autocomplete:'one-time-code' }) +
    (challenge.phoneRequired ? field('phoneOtp','Phone code',{ maxLength:6 }) : '') +
    `<input type="hidden" name="id" value="${escape(challenge.id)}">`, 'Confirm code') +
    (registration ? `<div class="guest-profile-actions">${action('login','Sign in','text-link')}${action('forgot-password','Forgot password?','text-link')}</div>` : '');
  if (inChat) { state.chatFlow = { name: 'verify', body }; showConcierge(); return; }
  state.view = { name: 'verify', challenge };
  dialog('Confirm code', body);
}
function profile() {
  if (!state.guest) return signIn();
  state.view = { name: 'profile' };
  const { preferences = {}, personal = {}, membership = {}, email, phone, id, name } = state.guest;
  const photo = personal.avatar ? `<img class="guest-profile-photo" alt="${text('Profile photo')}" src="${escape(personal.avatar)}">` :
    `<span class="guest-profile-photo" aria-hidden="true">${escape(name.split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toLocaleUpperCase(formatLocale()))}</span>`;
  dialog('Profile & Preferences', `<div class="guest-profile-heading">${photo}<div><strong>${escape(name)}</strong><p>${text('Customer ID')} ${escape(id)}</p></div></div>` +
    `<div class="membership-stats"><div>${text('Membership')}<strong>${escape(tierLabel(membership.tier))}</strong></div>
      <div>${text('Completed stays')}<strong>${membership.stays ?? 0}</strong></div><div>${text('Eligible spending')}<strong>${money(membership.totalSpent ?? 0)}</strong></div></div>` +
    form('profile', `<div class="columns">${field('name','Full name',{ autocomplete:'name', value:name, maxLength:120 })}
      ${field('email','Email address',{ type:'email',value:email,readonly:true })}${field('phone','Phone number',{ value:phone,readonly:true,required:false })}
      ${field('birthDate','Date of birth',{ type:'date',value:personal.birthDate,max:today(),min:'1900-01-01',required:false })}
      ${field('nationality','Nationality',{ value:personal.nationality,maxLength:80,required:false })}</div>
      <p class="meta">${text('Contact reception to update your verified email or phone.')}</p>
      <label class="field">${text('Profile photo')}<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>
      ${personal.avatar ? `<label><input type="checkbox" name="removePhoto"> ${text('Remove photo')}</label>` : ''}` +
      box('room','Room preferences',preferences.room,400) + box('dietary','Dietary preferences',preferences.dietary,400) +
      box('allergies','Food allergies',personal.allergies,400) + box('specialRequests','Special requests',personal.specialRequests), 'Save profile') +
    `<div class="guest-profile-actions">${action('membership','Membership','text-link')}${action('change-password','Change password','text-link')}</div>`);
}
async function avatarData(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error(t('Choose a valid photo up to 8 MB.'));
  const image = await createImageBitmap(file).catch(() => { throw new Error(t('Choose a valid photo up to 8 MB.')); });
  try {
    const size = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(size, 160);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FAF6F0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, (image.width-size)/2, (image.height-size)/2, size, size, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .82);
  } finally { image.close(); }
}
async function membershipCard() {
  if (!state.guest) return signIn();
  const current = await api('/me');
  if (!current) return signIn();
  state.guest = current;
  const { tier, next, totalSpent, stays, nights, history, offers } = current.membership;
  const progress = (label, value, threshold, format) => `<label>${text(label)} <strong>${format(value)} / ${format(threshold)}</strong>
    <progress value="${Math.min(value, threshold)}" max="${threshold}"></progress></label>`;
  const number = (value) => new Intl.NumberFormat(formatLocale()).format(value);
  const date = new Intl.DateTimeFormat(formatLocale(), { dateStyle: 'medium' });
  dialog('Membership', `<div class="digital-membership"><span>AURELIA GRAND SAIGON</span><h3>${escape(tierLabel(tier))}</h3>
    <strong>${escape(current.name)}</strong><small>${escape(current.id)}</small></div>
    <div class="membership-stats"><div>${text('Completed stays')}<strong>${number(stays)}</strong></div>
      <div>${text('Completed nights')}<strong>${number(nights)}</strong></div><div>${text('Eligible spending')}<strong>${money(totalSpent)}</strong></div></div>
    <section class="membership-progress"><h3>${text('Next tier')}</h3>${next ? `<strong>${escape(tierLabel(next.tier))}</strong>
      <p>${text('Qualify by spending or completed nights.')}</p>${progress('Eligible spending',totalSpent,next.spend,money)}${progress('Completed nights',nights,next.nights,number)}` : `<p>${text('You have reached Diamond.')}</p>`}</section>
    <section><h3>${text('Membership benefits')}</h3><p>${text('Manage your bookings, invoices and preferences in one place.')}</p>
      <p>${text('No additional benefits are configured for this tier.')}</p>
      ${offers.length ? `<p><strong>${text('Available offers')}</strong></p><ul>${offers.map((offer) => `<li>${escape(offer.code)} · ${date.format(offer.expires)}</li>`).join('')}</ul>` : ''}</section>
    <section><h3>${text('Tier history')}</h3>${history.length ? `<ol>${history.slice().reverse().map((entry) => `<li>${date.format(new Date(entry.at))} · ${entry.previousTier ? escape(tierLabel(entry.previousTier)) + ' → ' : ''}${escape(tierLabel(entry.tier))}</li>`).join('')}</ol>` : `<p>${text('No tier changes have been recorded.')}</p>`}</section>`);
}
function passwordForm(reset = false) {
  const passwordFields = field('password','New password',{ type:'password',autocomplete:'new-password',maxLength:72 }) +
    field('confirmPassword','Confirm password',{ type:'password',autocomplete:'new-password',maxLength:72 });
  if (!reset) {
    if (!state.guest) return signIn();
    dialog('Change password', form('password-change', field('currentPassword','Current password', { type:'password',autocomplete:'current-password',maxLength:72 }) + passwordFields, 'Change password'));
    return;
  }
  const recovery = state.catalog?.demoRegistration ? message(t('Use the one-time recovery code issued by the local demo operator.')) +
    form('password-reset', field('email','Email address',{ type:'email',autocomplete:'username',maxLength:150 }) + field('recoveryCode','Recovery code',{ maxLength:80 }) + passwordFields, 'Reset password') :
    message(t('Please contact reception to verify your identity and recover account access.'));
  dialog('Forgot password?', recovery + action('login','Sign in','text-link'));
}
function roomForm(roomId, values = {}, inChat = false) {
  const rooms = state.catalog?.rooms ?? previews;
  const body = selectedGuest() + form(inChat ? 'room-quote-chat' : 'room-quote',
    select('roomTypeId','Room type',rooms.map((room) => [room.id,room.name]),roomId ?? rooms[0]?.id) +
    `<div class="columns">${dateFields(values)}</div>`, 'Check availability');
  if (inChat) { state.chatFlow = { name: 'room-form', body }; showConcierge(); return; }
  state.view = { name: 'room', roomId, dates: values };
  dialog('Select a room', body);
}
function checkoutForm(name, content, confirm, details = {}) {
  if (state.guest) return selectedGuest() + form(name, content, confirm);

  return `<form class="stack" data-form="${name}">${content}
    <fieldset class="walkin-contact"><legend>${text('Guest details')}</legend>
      <div class="columns">
        ${field('guestName','Full name',{ value:details.guestName,autocomplete:'name',maxLength:120 })}
        ${field('guestEmail','Email address',{ type:'email',value:details.guestEmail,autocomplete:'email',maxLength:150 })}
        ${field('guestPhone','Phone number',{ type:'tel',value:details.guestPhone,autocomplete:'tel',maxLength:28 })}
      </div></fieldset>
    <p class="message" role="status" data-message hidden></p>
    <div class="walkin-actions">
      <button type="submit" class="btn primary" data-checkout="quick">${text('Book as a walk-in guest')}</button>
      <button type="submit" class="btn outline" data-checkout="account">${text('Create an account and continue')}</button>
      ${action('login','Sign in','text-link')}
    </div></form>`;
}
function quoteReview(quote, inChat) {
  const body = `<div class="card-mini"><header><strong>${escape(quote.room.name)}</strong><strong>${money(quote.total)}</strong></header>
    <p>${escape(quote.from)} → ${escape(quote.until)} · ${escape(quote.people)} ${text('Guests').toLowerCase()}</p>
    <p>${text('Service charge 5%')} · ${money(quote.fee)}</p></div>`;
  const payable = quote.available ? checkoutForm(inChat ? 'room-book-chat' : 'room-book',
    `<input type="hidden" name="roomTypeId" value="${escape(quote.room.id)}"><input type="hidden" name="checkIn" value="${escape(quote.from)}">
      <input type="hidden" name="checkOut" value="${escape(quote.until)}"><input type="hidden" name="people" value="${quote.people}">
      <input type="hidden" name="total" value="${quote.total}"><input type="hidden" name="requestId" value="${requestId()}">` +
    paymentPicker() + box('notes','Special requests'), 'Confirm room booking') : message(t('Booking unavailable'));
  if (inChat) { state.chatFlow = { name: 'room-confirm', body: body + payable }; showConcierge(); return; }
  state.view = { name: 'quote', quote };
  dialog('Price for your stay', body + payable);
}
function quickQuotes(quotes) {
  state.view = { name: 'results', quotes };
  dialog('Select a room', quotes.map((quote, index) => `<div class="card-mini"><header><strong>${escape(quote.room.name)}</strong>
    <span>${quote.available ? money(quote.total) : text('Booking unavailable')}</span></header>${quote.available ?
      action('choose-quote','Book this room','text-link','data-index="' + index + '"') : ''}</div>`).join(''));
}

const optionValues = (mode) => Object.entries(products).filter(([key]) => mode === 'tea' ? ['CLASSIC','ROYAL','HERBAL'].includes(key) : ['CABANA','DAY_PASS'].includes(key));
const advertisedPrice = (id) => {
  const item = state.catalog?.packages.find((product) => product.id === id);
  return t(products[id]) + (item ? ' · ' + money(item.price) + (id === 'CABANA' ? '' : ' / ' + t('per guest')) : '');
};
function experienceFields(mode, availability, details = {}, inChat = false) {
  const pinned = details.resourceId;
  const options = optionValues(mode).filter(([id]) => !pinned || mode !== 'pool' || id === 'CABANA');
  const product = details.product ?? options[0][0], area = details.area || 'LOUNGE';
  const day = details.day || availability.day;
  const selectedTime = details.time || '';
  const slotList = mode === 'tea' ? availability.tea.filter((slot) => !slot.past && slot.tables.some((table) => table.area === area && table.available && (!pinned || table.id === pinned))) :
    availability.pool.filter((slot) => !slot.past && (product === 'CABANA' ? slot.cabanas.some((cabana) => !pinned || cabana.id === pinned) && slot.cabanaRemaining : slot.remaining));
  const stays = state.bookings?.folios?.filter((folio) => folio.canChargeRoom) ?? [];
  const max = product === 'CABANA' ? 4 : pinned ? [2, 4, 4, 8][Number(pinned.split('-').at(-1)) - 1] : 8;
  const settlement = paymentPicker(details.settlement,stays.length > 0);
  const selectedStay = details.settlement === 'ROOM' && stays.length ? select('folioId','Charge to my room',stays.map((row) =>
    [row.id,(row.room || '') + ' · ' + row.number]), details.folioId ?? stays[0].id) : '';
  const poolNotice = product === 'DAY_PASS' && availability.dayPassPolicy?.blocked ? message(t('Day-pass sales are paused for your selected date.')) : '';
  const seats = field('people','Guests',{ type:'number', value:details.people || 2,min:1,max });
  let content = `<input type="hidden" name="mode" value="${mode}"><input type="hidden" name="requestId" value="${escape(details.requestId || requestId())}">
    ${pinned ? '<input type="hidden" name="resourceId" value="' + escape(pinned) + '">' + message((mode === 'tea' ? t(area === 'GARDEN' ? 'Garden' : area === 'ROOFTOP' ? 'Rooftop' : 'Lounge') : 'Cabana') + ' · ' + pinned.split('-').at(-1)) : ''}
    <div class="columns">${select('product','Package',options.map(([id]) => [id,advertisedPrice(id)]),product,'data-update')}
    ${field('day','Service date',{ type:'date', value:day, min:today() })}
    ${mode === 'tea' ? pinned ? '<input type="hidden" name="area" value="' + escape(area) + '">' : select('area','Area',[['LOUNGE',t('Lounge')],['GARDEN',t('Garden')],['ROOFTOP',t('Rooftop')]],area,'data-update') : ''}
    ${select('time','Time',[['',t('Select a time')],...slotList.map((item) => [item.time,item.time])],selectedTime)}
    ${seats}${settlement}${selectedStay}</div>${poolNotice}`;
  if (mode === 'tea') content += box('allergies','Food allergies / dietary needs',details.allergies ?? (state.guest?.personal?.allergies || state.guest?.preferences?.dietary));
  if (state.offer) content += field('offerCode','Offer code',{ value: details.offerCode, required:false, maxLength:40 });
  return checkoutForm(inChat ? 'experience-chat' : 'experience', content, 'Confirm experience booking', details);
}
async function openExperience(mode, details = {}, inChat = false) {
  if (state.guest && !state.bookings) await reloadBookings();
  if (!inChat && !modal.open) dialog(mode === 'tea' ? 'Afternoon Tea Lounge' : 'Pool & Cabana', message(t('Loading…')));
  const data = await api('/experiences?' + new URLSearchParams({ day: details.day || today() }));
  const body = experienceFields(mode, data, details, inChat);
  if (inChat) { state.chatFlow = { name: mode, body }; showConcierge(); return; }
  state.view = { name: mode, details };
  dialog(mode === 'tea' ? 'Afternoon Tea Lounge' : 'Pool & Cabana', body);
}
function billTable(folio) {
  return `<table class="ledger-table"><thead><tr><th scope="col">${text('Charge')}</th><th scope="col">${text('Total')}</th></tr></thead><tbody>
    ${folio.items.map((item) => `<tr><td>${item.category === 'SERVICE_FEE' ? text('Service charge 5%') : escape(item.description)}</td><td>${money(item.amount)}</td></tr>`).join('')}
    ${folio.vat != null ? `<tr><td>${text('VAT included where shown')}</td><td>${money(folio.vat)}</td></tr>` : ''}
    <tr><th scope="row">${text('Total')}</th><td><strong>${money(folio.total)}</strong></td></tr>
    <tr><td>${text('Paid')}</td><td>${money(folio.paid)}</td></tr><tr><th scope="row">${text('Balance due')}</th><td>${money(Math.max(0,folio.balance))}</td></tr>
    </tbody></table>`;
}
function bookingCards(mode = 'bookings') {
  const data = state.bookings;
  if (!data?.access) return '';
  const section = (title, articles) => articles ? `<section class="guest-history-group"><h3>${text(title)}</h3>${articles}</section>` : '';
  const reservationCard = (item) => {
    const rooms = (data.stays ?? []).filter((stay) => stay.reservationId === item.id && stay.roomNumber).map((stay) => stay.roomNumber);
    return `<article class="card-mini"><header><strong>${escape(item.code)}</strong><span>${text(item.awaitingPayment ? 'Held · awaiting payment' : statuses[item.status] || item.status)}</span></header>
      <p>${item.rooms.map(escape).join(', ')}${rooms.length ? ' · ' + rooms.map(escape).join(', ') : ''}</p><p>${escape(item.checkIn)} → ${escape(item.checkOut)}</p></article>`;
  };
  const groups = [['Upcoming reservations',['CONFIRMED']],['Current stay',['CHECKED_IN']],['Past stays',['CHECKED_OUT']],['Cancelled reservations',['CANCELLED','NO_SHOW']]];
  const reservations = mode === 'invoices' ? '' : groups.map(([title, values]) => section(title, data.reservations.filter((item) => values.includes(item.status)).map(reservationCard).join(''))).join('');
  const services = mode === 'invoices' ? '' : data.services.map((item) => `<article class="card-mini"><header><strong>${text(products[item.product])}</strong><span>${text(item.awaitingPayment ? 'Held · awaiting payment' : statuses[item.status] || item.status)}</span></header>
    <p>${escape(item.day)} · ${clock(item.start)} · ${money(item.amount)}</p></article>`).join('');
  const requests = mode === 'invoices' ? '' : (data.requests ?? []).map((row) => {
    const status = { SUBMITTED: 'Awaiting acknowledgment', RECEIVED: 'Received', ASSIGNED: 'Assigned', IN_PROGRESS: 'In progress',
      MANAGER_REVIEW: 'Awaiting manager review', COMPLETED: 'Awaiting guest confirmation', CONFIRMED: 'Service confirmed' }[row.status];
    const title = row.category ? feedbackCategories[row.category] : 'Concierge request';
    return `<article class="card-mini"><header><strong>${text(title)}</strong><span>${text(status)}</span></header>
      ${row.category ? `<p>${escape(row.id)} · ${escape(new Date(row.createdAt).toLocaleDateString(formatLocale()))}${row.rating ? ` · ${row.rating} ★` : ''}</p>` : ''}
      <p>${escape(row.message)}</p>${row.related ? `<p>${escape(row.related.label)}</p>` : ''}${row.department ? `<p>${escape(row.department)}</p>` : ''}
      ${row.result ? `<p><strong>${text('Resolution')}</strong> ${escape(row.result)}</p>` : ''}${row.status === 'COMPLETED' ?
        action('confirm-request', 'Confirm service completed', 'btn outline', 'data-request="' + escape(row.id) + '"') : ''}</article>`;
  }).join('');
  const folios = data.folios.filter((item) => mode !== 'invoices' || item.paymentConfirmed).map((item) => {
    const folio = 'data-folio="' + escape(item.id) + '"';
    if (item.paymentConfirmed) return paidCard(item);
    if (item.balance <= 0) return '';
    return `<article class="card-mini"><header><strong>${escape(item.number)}</strong><span>${text('Balance due')} · ${money(item.balance)}</span></header>
      ${paymentHistory(item)}${action('pay','Confirm & pay','btn primary',folio)}</article>`;
  }).join('');
  return reservations + section('Service history',services) + section('Invoices and payments',folios) + section('Submitted feedback',requests) || message(t('No bookings or services yet.'));
}
function paymentHistory(folio) {
  const methods = { CASH:'Cash', CARD:'Card', BANK_TRANSFER:'Bank transfer', QR_PAY:'VietQR' };
  const date = new Intl.DateTimeFormat(formatLocale(), { dateStyle:'medium' });
  return folio.payments?.length ? `<details><summary>${text('Payment history')}</summary><ul>${folio.payments.map((payment) =>
    `<li>${escape(date.format(new Date(payment.paidAt)))} · ${text(payment.channel === 'MOMO' ? 'MoMo' : methods[payment.method] || payment.method)} · ${money(payment.amount)}${payment.simulated ? ' · ' + text('Test payment') : ''}</li>`).join('')}</ul></details>` : '';
}
function paidCard(item) {
  const folio = 'data-folio="' + escape(item.id) + '"';
  return `<article class="card-mini paid-card"><header><strong>${escape(item.number)}</strong><span class="paid-stamp">${text('Payment confirmed')}</span></header>
    <details><summary>${text('Charge')}</summary>${billTable(item)}</details>${paymentHistory(item)}
    ${item.invoice ? ((item.invoice.downloadable ? '<a class="btn primary" href="' + escape(apiUrl('/api/aurelia/invoices/' + encodeURIComponent(item.id) + '/pdf')) +
      '">' + text('Download invoice PDF') + '</a> ' : '') + action('print','Print / save PDF','btn outline',folio)) :
      item.invoiceRequested ? '<p>' + text('Invoice requested') + '</p>' : action('invoice','Request an electronic invoice','btn outline',folio)}</article>`;
}
function trackPayment(folioId) {
  state.pendingPayment = folioId;
  try { sessionStorage.setItem('aurelia-payment', folioId); } catch { /* The current tab still keeps the reference. */ }
}
async function reloadBookings() {
  state.bookings = await api('/bookings');
  let pending = state.pendingPayment;
  try { pending ||= sessionStorage.getItem('aurelia-payment'); } catch { /* Storage is optional. */ }
  const paid = pending && state.bookings.folios.find((item) => item.id === pending && item.paymentConfirmed);
  const guest = state.guest ?? state.bookings.checkoutGuest;
  if (paid && guest) {
    state.pendingPayment = null;
    try { sessionStorage.removeItem('aurelia-payment'); } catch { /* State is already cleared. */ }
    greetMimi(personalized('Thank you, {name}. Your payment is confirmed. We look forward to welcoming you to Aurelia.', guest.name), true);
  }
  return state.bookings;
}
async function openBookings(mode = 'bookings', inChat = false) {
  if (!inChat) dialog(mode === 'invoices' ? 'My Electronic Invoices' : 'Bookings & Bills', message(t('Loading…')));
  const data = await reloadBookings();
  if (!data.access) return lookup(inChat);
  if (inChat) { state.chatFlow = { name: 'bills', body: bookingCards(mode) }; showConcierge(); return; }
  state.view = { name: mode };
  dialog(mode === 'invoices' ? 'My Electronic Invoices' : 'Your bookings', '<div id="live-bookings" class="stack">' + bookingCards(mode) + '</div>' +
    (state.bookings.checkoutGuest ? action('logout','End guest checkout','text-link') : ''));
}
const preferences = new Map();
function paymentOptions(held = !state.guest) {
  const { card, momo, momoTest, bank, vietqr } = state.catalog?.payments || {};
  const demo = state.catalog?.demo && (!state.guest || state.guest.demo);
  const options = [];
  if (!held) options.push(['DIRECT',t('Pay directly')]);
  if (demo || card) options.push(['CARD',t('Visa / Mastercard')]);
  if (demo || (bank && !held)) options.push(['BANK',bank ? 'VietQR · TPBank' : 'VietQR']);
  if (vietqr) options.push(['VIETQR','VietQR · payOS']);
  if (demo || momo) options.push(['MOMO',momoTest ? 'MoMo · Sandbox' : 'MoMo']);
  return options;
}
function paymentPicker(selected, canChargeRoom = false) {
  const choices = paymentOptions();
  if (canChargeRoom) choices.push(['ROOM',t('Charge to my room')]);
  return choices.length ? select('settlement','Payment method',choices,selected || choices[0][0],canChargeRoom ? 'data-update' : '')
    : message(t('Online payments are currently unavailable.'));
}
async function renderSlip(item, container, demo) {
  try {
    const [bank, {default: QRCode}] = await Promise.all([
      api('/bank-instructions',{folioId:item.id}), import('qrcode')
    ]);
    if (!container.isConnected) return;
    if (bank.amount !== item.balance || bank.demo !== demo) throw new Error(t('Refresh balance'));
    container.innerHTML = `<canvas role="img" aria-label="VietQR · TPBank"></canvas>
      <div><strong>TPBank · ${escape(bank.name)}</strong>
      <b>${escape(bank.account)}</b>
      ${demo ? '' : `<strong>${money(bank.amount)}</strong>
        <span>${text('Transfer reference')}</span><strong>${escape(bank.reference)}</strong>`}
      <p>${text(demo ? 'Real QR. No transfer needed for the demo.' : 'Check the recipient before transferring. Payment requires reconciliation.')}</p></div>`;
    await QRCode.toCanvas(container.querySelector('canvas'), bank.qr, {margin:4,scale:6,errorCorrectionLevel:'M'});
  } catch(error) { if (container.isConnected) container.textContent=error.message; }
}
function payment(folioId, confirmation = '') {
  const item = state.bookings?.folios.find((folio) => folio.id === folioId);
  if (!item) return;
  state.view = { name:'pay', folioId, confirmation };
  if (item.paymentConfirmed) { dialog('Payment confirmed', confirmation + paidCard(item)); return; }
  const demo = Boolean(state.catalog?.demo && (state.guest?.demo || state.bookings?.checkoutGuest?.demo));
  const choices = state.catalog?.demo && !demo ? [] : paymentOptions(!!item.awaitingPayment);
  const selected = choices.find(([key])=>key===preferences.get(folioId))?.[0] || choices[0]?.[0];
  const folio = 'data-folio="' + escape(folioId) + '"';
  const attrs = folio + ' data-gateway="' + selected + '" data-amount="' + item.balance + '"';
  const manual = selected === 'BANK' || selected === 'DIRECT';
  const slip = selected === 'BANK' && state.catalog?.payments.bank;
  const controls = selected ? `<section class="aur-payment">
    ${select('gateway','Payment method',choices,selected,'data-pay-method')}
    ${demo && !slip ? message(t('Demo payment · no funds are collected.')) : ''}
    ${slip ? '<div class="aur-bank" aria-live="polite">' + text('Loading…') + '</div>' : ''}
    ${selected === 'DIRECT' ? '<p>' + text('Pay at the hotel upon arrival.') + '</p>' : ''}
    ${demo ? action('demo-payment','Confirm demo payment','btn primary',attrs) :
      manual ? action('refresh-payment','Refresh balance','btn outline',folio) :
      action('checkout','Continue to payment','btn primary',attrs)}
    </section>` : message(t('Online payments are currently unavailable.'));
  dialog('Confirm & pay', confirmation + billTable(item) + controls);
  if (slip) void renderSlip(item,modal.querySelector('.aur-bank'),demo);
}
function finishBooking(confirmation, folioId, inChat) {
  if (inChat) {
    state.chatFlow = { name:'confirmation', body: confirmation +
      (folioId ? action('pay','Confirm & pay','btn primary','data-folio="' + escape(folioId) + '"') : '') };
    showConcierge();
  } else if (folioId) payment(folioId, confirmation);
  else dialog('Your bookings', confirmation + bookingCards());
}
function invoiceRequest(folioId) {
  state.view = { name:'invoice',folioId };
  dialog('Request an electronic invoice', form('invoice', `<input type="hidden" name="folioId" value="${escape(folioId)}">` +
    field('name','Company name',{ required:false, maxLength:180 }) + field('taxId','Tax ID',{ required:false, maxLength:40 }) +
    field('address','Billing address',{ required:false,maxLength:300 }), 'Submit request'));
}
function printInvoice(folioId) {
  const target = state.bookings?.folios.find((item) => item.id === folioId)?.invoice;
  if (!target) return;
  const { document: data, receipt } = target;
  const print = at('print');
  print.innerHTML = `<header class="tax-head">${logo}<h1>${text('Official tax invoice')}</h1><p>${escape(receipt.series)} · ${escape(receipt.number)} · ${escape(receipt.issuedAt.slice(0,10))}</p></header>
    <p><strong>${escape(data.seller.legalName)}</strong> · ${escape(data.seller.address)} · ${escape(data.seller.taxId)}</p>
    <p><strong>${escape(data.buyer.name)}</strong> · ${escape(data.buyer.address)} · ${escape(data.buyer.taxId)} · ${escape(data.buyer.email)}</p>
    <p>${escape(data.folioNumber)} · ${data.roomNumbers.map(escape).join(', ')}</p>
    <table class="ledger-table"><thead><tr><th>${text('Charge')}</th><th>VAT</th><th>${text('Total')}</th></tr></thead>
      <tbody>${data.items.map((item) => `<tr><td>${escape(item.description)} × ${item.quantity}</td><td>${item.vatRate ?? '—'}% · ${money(item.vat)}</td><td>${money(item.total)}</td></tr>`).join('')}
      <tr><th>${text('Total')}</th><td>${money(data.vat)}</td><td><strong>${money(data.total)}</strong></td></tr></tbody></table>
    <p>${escape(receipt.taxAuthorityCode || receipt.providerId)}</p>`;
  const previousTitle = document.title;
  document.title = 'Aurelia-' + receipt.number;
  document.body.classList.add('printing');
  print.hidden = false;
  const clean = () => { document.title = previousTitle; document.body.classList.remove('printing'); print.hidden = true; };
  window.addEventListener('afterprint', clean, { once:true });
  try { window.print(); } catch { clean(); }
}
async function feedback() {
  const data = await reloadBookings();
  if (!data.access) return lookup();
  const ratings = [5,4.5,4,3.5,3,2.5,2,1.5,1].map((rating) => [rating,rating + ' ★']);
  if (state.guest) {
    const links = [['NONE', t('No linked booking')], ...data.reservations.map((item) => ['ROOM:' + item.id, item.code]), ...data.services.map((item) =>
      [(['CLASSIC','ROYAL','HERBAL'].includes(item.product) ? 'TEA:' : 'POOL:') + item.id, t(products[item.product]) + ' · ' + item.day])];
    state.view = { name: 'feedback' };
    dialog('Share feedback', form('feedback', `<input type="hidden" name="requestKey" value="${escape(requestId())}">` +
      select('category','Feedback category',Object.entries(feedbackCategories).map(([id,label]) => [id,t(label)]),'ROOM_QUALITY') +
      select('experience','Related booking or service',links,'NONE') + select('rating','Rating',[['NONE',t('No rating')],...ratings],'NONE') +
      box('comment','Your comments','',2000,true),'Send feedback'));
    return;
  }
  const done = data.reservations.filter((item) => item.status === 'CHECKED_OUT').map((item) => ['ROOM:' + item.id,item.code]);
  const services = data.services.filter((item) => item.status === 'COMPLETED').map((item) =>
    [(['CLASSIC','ROYAL','HERBAL'].includes(item.product) ? 'TEA:' : 'POOL:') + item.id, t(products[item.product]) + ' · ' + item.day]);
  const all = [...done, ...services];
  state.view = { name:'feedback' };
  dialog('Share feedback', all.length ? form('feedback', select('experience','Experience',all,all[0][0]) +
    select('rating','Rating',ratings,5) + box('comment','Your comments'), 'Send feedback')
    : message(t('Choose a completed booking to review.')));
}
let mimiTimer;
function greetMimi(value, addMessage = false) {
  clearTimeout(mimiTimer);
  state.mimiGreeting = value;
  if (addMessage) state.messages.push({ text: value });
  showConcierge();
  mimiTimer = window.setTimeout(() => {
    state.mimiGreeting = '';
    const button = at('concierge').querySelector('.mimi-fab');
    if (!button) return;
    button.classList.remove('mimi-celebrate');
    const bubble = button.querySelector('.mimi-bubble');
    if (bubble) bubble.textContent = t('Mimi can help you plan your stay.');
  }, 8500);
}
function showConcierge() {
  at('concierge').innerHTML = `<button type="button" class="mimi-fab ${state.mimiGreeting ? 'mimi-celebrate' : ''}" data-open="chat"
    aria-label="${text('Open Mimi concierge')}" aria-expanded="${state.chatOpen}">
    <span class="mimi-bubble">${escape(state.mimiGreeting || t('Mimi can help you plan your stay.'))}</span>
    ${mimiPortrait}<span class="mimi-name">Mimi</span></button>
   ${state.chatOpen ? `<section class="chat-panel" aria-label="${text('Aurelia Concierge')}">
   <header class="chat-head"><span><strong>Mimi</strong><small>${text('Aurelia Concierge')}</small></span><button type="button" class="close" data-open="chat" aria-label="${text('Close')}">×</button></header>
   <div class="chat-scroll" role="log">${state.messages.map((item) => `<div class="chat-text ${item.guest ? 'guest' : ''}">${escape(item.text)}</div>`).join('')}
    ${!state.messages.length ? '<div class="chat-text">' + text('How may we assist you?') + '</div>' : ''}
    ${state.offer ? '<p class="message">' + text('Return offer · 10%') + ' · <strong>' + escape(state.offer.code) + '</strong></p>' : ''}
    ${state.chatFlow ? '<div class="chat-flow">' + state.chatFlow.body + '</div>' : ''}</div>
   <div class="chat-quick">${action('chat-room','Rooms & Suites','quiet')}${action('chat-tea','Afternoon Tea Lounge','quiet')}
    ${action('chat-pool','Pool & Cabana','quiet')}${action('chat-bill','Bookings & Bills','quiet')}</div>
   <form class="chat-form" data-form="chat"><input aria-label="${text('Write a message')}" name="message" maxlength="500" placeholder="${text('Write a message')}" required>
   ${submit('Send')}</form></section>` : ''}`;
  const scroll = at('concierge').querySelector('.chat-scroll');
  if (scroll) scroll.scrollTop = scroll.scrollHeight;
}
async function answerChat(value) {
  if (value) state.messages.push({ guest:true,text:value });
  const reply = await api('/chat', { message:value });
  state.messages.push({ text:reply.answer }, ...(reply.suggestions ?? []).map((suggestion) => ({ text:suggestion.message })));
  if (reply.offer) state.offer = reply.offer;
  if (reply.action === 'ROOM') roomForm(undefined,state.roomDates ?? {},true);
  else if (reply.action === 'TEA' || reply.action === 'POOL') await openExperience(reply.action.toLowerCase(),{},true);
  else if (reply.action === 'BILL') {
    const bookings = await reloadBookings();
    if (!bookings.access) lookup(true,reply.bookingCode);
    else { state.chatFlow = { name:'bills',body:bookingCards() }; }
  }
  else if (reply.action === 'SUPPORT') {
    state.chatFlow = { name:'support', body: state.guest ? form('chat-support',box('message','Write a message',value),'Ask the hotel team') : authPrompt() };
  }
  showConcierge();
}
async function refreshAccount() {
  state.guest = await api('/me');
  state.bookings = null;
  state.roomIndex = 0;
  state.messages = []; state.offer = null; state.chatFlow = null;
  showPage();
  if (state.guest) greetMimi(personalized('Welcome back, {name}.', state.guest.name));
  else showConcierge();
}
async function reserveCheckout(name, body, inChat) {
  const room = name.startsWith('room-book');
  const details = { ...body, people: Number(body.people) };
  if (room) {
    details.total = Number(body.total);
    delete details.settlement;
  } else details.settlement = body.settlement === 'ROOM' ? 'ROOM' : 'DIRECT';
  const result = await api(room ? '/rooms/book' : '/experiences/book', details);
  await reloadBookings();
  if (state.bookings.checkoutGuest) header();
  const title = result.awaitingPayment ? 'Your reservation is held until payment.' : room ? 'Room booking confirmed.' : 'Experience booking confirmed.';
  const confirmation = message(t(title) + ' ' + (room ? result.code : money(result.amount)), true);
  const folioId = room ? state.bookings.folios.find((item) => item.reservationId === result.reservationId)?.id : result.folioId;
  const chargeRoom = body.settlement === 'ROOM';
  if (folioId && !chargeRoom) preferences.set(folioId,body.settlement);
  finishBooking(confirmation, chargeRoom ? null : folioId, inChat);
}
let busy = false;
async function submitForm(event) {
  const element = event.target;
  const name = element.dataset.form;
  if (!name) return;
  event.preventDefault();
  if (busy) return;
  const body = Object.fromEntries(new FormData(element));
  const inChat = name.endsWith('-chat');
  const output = element.querySelector('[data-message]');
  const button = element.querySelector('button[type=submit]');
  if (output && ['login', 'register', 'verify-demo'].includes(name)) output.hidden = true;
  if (name === 'register' && !validateRegistration(element, body)) return;
  if (button) button.disabled = true;
  busy = true;
  if (name === 'verify-demo' || name === 'login') element.setAttribute('aria-busy', 'true');
  try {
    if (name === 'register' || name.startsWith('lookup')) {
      const result = await api(name === 'register' ? '/register' : '/lookup', name === 'register' ? { ...body, checkout: body.checkout === '1' } : body);
      if (result.demoRegistration) {
        demoVerification(result, body, body.checkout === '1');
      } else verifyForm(result,inChat,name === 'register');
    } else if (name.startsWith('verify') || name === 'login') {
      const demo = name === 'verify-demo';
      if (demo) {
        body.otp = otpValue(element);
        if (!/^\d{4}$/.test(body.otp)) throw new Error(t('Please enter all four digits.'));
        body.id = state.view.challenge.id;
      }
      const payload = demo ? { id: body.id, otp: body.otp } : body;
      const result = await api('/' + (name === 'login' ? 'login' : 'verify'),payload);
      if (!result.verified) throw new Error(t(demo ? 'The verification code is incorrect.' : name === 'login' ? 'Incorrect email or password.' : 'Invalid or expired code.'));
      await refreshAccount();
      if (demo && state.guest) {
        modal.close();
        state.view = null;
        toast(personalized('Registration successful! Welcome to Aurelia Grand Saigon, {name}.', state.guest.name), true);
        greetMimi(personalized('Hello, {name}! I’m Mimi, here to help you make the most of Aurelia Grand Saigon. Would you like to explore our rooms or discover the hotel experiences today?', state.guest.name), true);
        if (!state.checkoutDraft) return;
      }
      if (name !== 'login' && !result.account) {
        await openBookings('bookings',inChat);
        if (inChat) await answerChat('');
      }
      else if (name.startsWith('verify') && result.account && state.checkoutDraft) {
        const draft = state.checkoutDraft;
        try { await reserveCheckout(draft.name, draft.body, false); }
        catch (error) { await openBookings(); toast(error.message); }
        finally { state.checkoutDraft = null; }
      }
      else { modal.close(); if (state.chatOpen) { state.messages = []; await answerChat(''); } }
    } else if (name === 'profile') {
      const { photo, removePhoto, email: _email, phone: _phone, ...details } = body;
      if (photo?.size) details.avatar = await avatarData(photo);
      else if (removePhoto) details.avatar = '';
      state.guest = await api('/profile',details);
      state.roomIndex = 0;
      showPage();
      modal.close();
      toast(t('Profile saved.'));
    } else if (name === 'password-change' || name === 'password-reset') {
      if (body.password !== body.confirmPassword) throw new Error(t('Passwords do not match.'));
      await api(name === 'password-change' ? '/password/change' : '/password/reset', body);
      await refreshAccount();
      await signIn();
      toast(t('Password updated. Please sign in again.'), true);
    } else if (name === 'search') {
      state.roomDates = body;
      const rooms = (state.catalog?.rooms ?? []).filter((room) => room.guests >= Number(body.people));
      const quotes = await Promise.all(rooms.map((room) => api('/rooms/quote',{ ...body,people:Number(body.people),roomTypeId:room.id })));
      if (quotes.length) quickQuotes(quotes);
      else dialog('Select a room',message(t('Booking unavailable')));
    } else if (name.startsWith('room-quote')) {
      const quote = await api('/rooms/quote',{ ...body,people:Number(body.people) });
      quoteReview(quote,inChat);
    } else if (name.startsWith('room-book') || name.startsWith('experience')) {
      const { guestName, guestEmail, guestPhone, ...details } = body;
      if (!state.guest) {
        const contact = { name: guestName, email: guestEmail, phone: guestPhone };
        if (event.submitter?.dataset.checkout === 'account') {
          state.checkoutDraft = { name, body: details };
          await register(contact, true);
          return;
        }
        await api('/walk-in/session', contact);
        try { sessionStorage.setItem('aurelia-walkin', '1'); } catch { /* Storage is optional. */ }
      }
      await reserveCheckout(name, details, inChat);
    } else if (name === 'invoice') {
      await api('/invoices',body);
      await openBookings('invoices');
    } else if (name === 'feedback') {
      const [kind, reference] = body.experience.split(':');
      const rating = body.rating === 'NONE' ? undefined : Number(body.rating);
      const result = await api('/feedback',{ kind, reference, rating, comment:body.comment, category:body.category, requestKey:body.requestKey });
      dialog('Share feedback',message(t('Thank you for sharing your experience with Aurelia.'),true) +
        (result.reference ? `<p class="meta">${escape(result.reference)}</p>` + action('bookings','Bookings & Services History','text-link') : '') +
        (rating !== undefined && rating < 4 ? '<p>' + text('Our team will look into your feedback promptly.') + '</p>' : '') +
        (result.reviewUrl ? `<a class="text-link" href="${escape(result.reviewUrl)}" target="_blank" rel="noopener noreferrer">${text('Review on Google Maps')}${glyph('arrow')}</a>` : ''));
    } else if (name === 'chat') {
      await answerChat(body.message);
    } else if (name === 'chat-support') {
      await api('/chat/support',body);
      state.chatFlow = null;
      state.messages.push({ text:t('The hotel team received your request.') });
      showConcierge();
    }
  } catch (error) {
    const invalidField = name === 'register' && Object.hasOwn(registrationFields, error.reason)
      ? element.elements[registrationFields[error.reason]] : undefined;
    if (invalidField && element.isConnected) {
      registrationError(invalidField, error.message);
      invalidField.focus();
    }
    if (output?.isConnected && (!invalidField || error.reason === 'email-in-use')) {
      output.textContent = invalidField ? '' : error.message;
      if (name === 'register' && error.reason === 'email-in-use') output.insertAdjacentHTML('beforeend', ' ' + action('login','Sign in','text-link') + ' ' + action('forgot-password','Forgot password?','text-link'));
      output.classList.remove('success'); output.hidden = false;
    }
    else if (!invalidField) toast(error.message);
    if (name === 'chat') showConcierge();
  } finally {
    busy = false;
    element.removeAttribute('aria-busy');
    if (button?.isConnected) {
      if (name === 'verify-demo') updateOtpSubmit(element);
      else button.disabled = false;
    }
  }
}
async function click(event) {
  const btn = event.target.closest('button[data-open]');
  if (!btn) {
    if (event.target.closest('#site-nav a')) {
      at('site-nav').classList.remove('open');
      at('menu-toggle').setAttribute('aria-expanded','false');
    }
    if (event.target.id === 'menu-toggle') {
      const opened = at('site-nav').classList.toggle('open');
      event.target.setAttribute('aria-expanded',String(opened));
    }
    return;
  }
  const actionName = btn.dataset.open;
  try {
    if (actionName === 'replay-intro') { void showHotelIntro(true); return; }
    if (actionName === 'close') {
      if (busy && ['login', 'register', 'verify-demo'].includes(state.view?.name)) return;
      state.checkoutDraft = null;
      modal.close();
    }
    if (actionName === 'otp-edit' || actionName === 'otp-resend') {
      if (busy || state.view?.name !== 'verify-demo') return;
      const { challenge, contact, checkout } = state.view;
      const resend = actionName === 'otp-resend';
      busy = true;
      btn.disabled = true;
      try {
        if (resend) {
          const replacement = await api('/register/resend', { id: challenge.id });
          demoVerification(replacement, contact, checkout);
          const status = modal.querySelector('[data-message]');
          status.textContent = t('Your demo code is ready.');
          status.classList.add('success');
          status.hidden = false;
        } else {
          await api('/register/cancel', { id: challenge.id });
          await register(contact, checkout);
        }
      } catch (error) {
        const status = modal.querySelector('[data-message]');
        status.textContent = error.message;
        status.classList.remove('success');
        status.hidden = false;
      } finally {
        busy = false;
        if (!resend && btn.isConnected) btn.disabled = false;
      }
      return;
    }
    if (actionName === 'login') await signIn();
    if (actionName === 'retry-catalog') { state.catalog=null; await register(); }
    if (actionName === 'register') { state.checkoutDraft = null; await register(); }
    if (actionName === 'profile') profile();
    if (actionName === 'membership') await membershipCard();
    if (actionName === 'change-password') passwordForm();
    if (actionName === 'forgot-password') passwordForm(true);
    if (actionName === 'room-choice') {
      state.roomIndex = Number(btn.dataset.index);
      at('room-gallery').innerHTML = roomGallery();
      at('room-gallery').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
    }
    if (actionName === 'room') roomForm(btn.dataset.room,state.roomDates ?? {});
    if (actionName === 'choose-quote') quoteReview(state.view.quotes[Number(btn.dataset.index)],false);
    if (actionName === 'tea' || actionName === 'pool') await openExperience(actionName);
    if (actionName === 'bookings' || actionName === 'invoices') await openBookings(actionName);
    if (actionName === 'pay') payment(btn.dataset.folio);
    if (actionName === 'confirm-request') {
      btn.disabled = true;
      try {
        await api('/service-requests/' + encodeURIComponent(btn.dataset.request) + '/confirm', {});
        await openBookings('bookings', Boolean(btn.closest('.chat-panel')));
      } finally { btn.disabled = false; }
    }
    if (actionName === 'refresh-payment') {
      btn.disabled = true;
      try {
        await reloadBookings();
        if (btn.isConnected && modal.open) payment(btn.dataset.folio);
      } finally { btn.disabled = false; }
    }
    if (actionName === 'demo-payment') {
      btn.disabled = true;
      try {
        const result = await api('/demo-payment', { folioId: btn.dataset.folio,
          gateway:btn.dataset.gateway === 'BANK' ? 'VIETQR' : btn.dataset.gateway, amount:Number(btn.dataset.amount) });
        if (!result.confirmed) throw new Error(t('Payment is being verified.'));
        trackPayment(btn.dataset.folio);
        await reloadBookings();
        payment(btn.dataset.folio);
      } finally { btn.disabled = false; }
    }
    if (actionName === 'checkout') {
      btn.disabled = true;
      try {
        const result = await api('/checkout',{ folioId:btn.dataset.folio,gateway:btn.dataset.gateway,amount:Number(btn.dataset.amount) });
        const next = new URL(result.url);
        if (next.protocol !== 'https:' || next.username || next.password || !['checkout.stripe.com','pay.payos.vn','payment.momo.vn','test-payment.momo.vn'].includes(next.host)) throw new Error(t('Online payments are currently unavailable.'));
        trackPayment(btn.dataset.folio);
        window.location.assign(next);
      } finally { btn.disabled = false; }
    }
    if (actionName === 'invoice') invoiceRequest(btn.dataset.folio);
    if (actionName === 'print') printInvoice(btn.dataset.folio);
    if (actionName === 'feedback') await feedback();
    if (actionName === 'logout') {
      await api('/logout',{});
      preferences.clear();
      state.guest = null; state.bookings = null; state.messages = []; state.offer = null; state.chatFlow = null;
      state.roomIndex = 0; state.mimiGreeting = ''; state.pendingPayment = null;
      try { sessionStorage.removeItem('aurelia-payment'); sessionStorage.removeItem('aurelia-walkin'); } catch { /* Storage is optional. */ }
      showPage(); showConcierge(); if (modal.open) modal.close();
    }
    if (actionName === 'chat') {
      state.chatOpen = !state.chatOpen;
      showConcierge();
      if (state.chatOpen && !state.messages.length) await answerChat('');
    }
    if (actionName === 'chat-room') roomForm(undefined,state.roomDates ?? {},true);
    if (actionName === 'chat-tea' || actionName === 'chat-pool') await openExperience(actionName.slice(5),{},true);
    if (actionName === 'chat-bill') await openBookings('bookings',true);
  } catch (error) { toast(error.message); }
}

modal.addEventListener('cancel', (event) => {
  if (busy && ['login', 'register', 'verify-demo'].includes(state.view?.name)) event.preventDefault();
  else state.checkoutDraft = null;
});
modal.addEventListener('close', () => {
  if (modal.open) return;
  clearInterval(otpTimer);
  if (['register', 'verify-demo'].includes(state.view?.name)) state.view = null;
});
document.addEventListener('click',click);
document.addEventListener('submit',submitForm);
document.addEventListener('change',async (event) => {
  const element = event.target, parent = element.closest('form');
  if (element.hasAttribute('data-pay-method') && state.view?.name==='pay') {
    const {folioId,confirmation}=state.view;
    preferences.set(folioId,element.value);
    payment(folioId,confirmation);
    modal.querySelector('[data-pay-method]')?.focus();
    return;
  }
  if (element.id === 'language' && isLanguage(element.value)) {
    state.language = element.value;
    try { localStorage.setItem('aurelia-language',state.language); } catch { /* storage is optional */ }
    const reg=modal.querySelector('[data-form=register]');
    const saved=modal.open && reg && Object.fromEntries(new FormData(reg));
    state.messages = []; state.chatFlow = null; showPage(); showConcierge();
    if(saved) await register(saved, saved.checkout==='1');
    else if (modal.open && state.view?.name!=='verify-demo') modal.close();
    if (state.chatOpen) await answerChat('').catch(() => {});
  }
  if (element.name === 'checkIn' && parent) {
    const out = parent.elements.checkOut;
    out.min = dayPlus(element.value,1);
    if (out.value <= element.value) out.value = out.min;
  }
  if (parent?.dataset.form?.startsWith('experience') && (element.name === 'day' || element.hasAttribute('data-update'))) {
    const values = Object.fromEntries(new FormData(parent));
    if (['day','area','product'].includes(element.name)) values.time = '';
    try { await openExperience(values.mode,values,parent.dataset.form.endsWith('-chat')); }
    catch (error) { toast(error.message); }
  }
});
window.setInterval(async () => {
  const target = at('live-bookings'), mode = state.view?.name;
  if (!modal.open || !target || busy || (mode !== 'bookings' && mode !== 'invoices')) return;
  try {
    const previous = JSON.stringify(state.bookings);
    await reloadBookings();
    if (target.isConnected && previous !== JSON.stringify(state.bookings)) target.innerHTML = bookingCards(mode);
  } catch { /* Keep the existing folio visible while the connection recovers. */ }
}, 7000);
window.setInterval(async () => {
  const guestId = state.guest?.id;
  if (!guestId || document.hidden) return;
  try {
    const rows = await api('/feedback');
    if (state.guest?.id !== guestId) return;
    const ready = rows.filter((row) => row.category && row.status === 'COMPLETED' && !noticedFeedback.has(row.id));
    if (!ready.length) return;
    ready.forEach(({ id }) => noticedFeedback.add(id));
    toast(t('Your feedback has an update. Open your booking history to confirm.'), true);
  } catch { /* The booking history remains available when the connection recovers. */ }
}, 15_000);
function updateParallax() {
  document.querySelectorAll('.heritage figure img, .experience img').forEach((photo) => {
    const area = photo.parentElement.getBoundingClientRect();
    if (area.bottom > 0 && area.top < window.innerHeight) {
      const offset = Math.max(-32, Math.min(32, (area.top + area.height / 2 - window.innerHeight / 2) * -.075));
      photo.style.setProperty('--aurelia-shift', offset.toFixed(1) + 'px');
    }
  });
}
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let scrolling = false;
  window.addEventListener('scroll', () => {
    if (scrolling) return;
    scrolling = true;
    window.requestAnimationFrame(() => { scrolling = false; updateParallax(); });
  }, { passive: true });
}
trackMimi(at('concierge'));
showPage();
showConcierge();
const ready = Promise.allSettled([api('/catalog'),api('/me')]).then(([catalog,guest]) => {
  if (catalog.status === 'fulfilled') state.catalog = catalog.value;
  if (guest.status === 'fulfilled') state.guest = guest.value;
  showPage();
  if (!state.guest && window.location.hash !== '#bookings') {
    try { if (sessionStorage.getItem('aurelia-walkin')) void reloadBookings().then(header).catch(() => {}); } catch { /* Storage is optional. */ }
  }
  if (state.guest) greetMimi(personalized('Welcome back, {name}.', state.guest.name));
});
if (window.location.hash === '#bookings') void ready.then(() => openBookings()).catch(() => {});
if (new URLSearchParams(window.location.search).get('sign-in') === '1') void ready.then(() => { if (!state.guest) return signIn(); });

let currentIntro;
let loadingIntro = false;
async function showHotelIntro(replay = false) {
  if (currentIntro || loadingIntro || modal.open) return;
  rememberIntro('hotel');
  loadingIntro = true;
  try {
    const { openHotelIntro } = await import('../../src/components/cinematic-intro/hotel/hotelIntro');
    if (!modal.open) currentIntro = openHotelIntro(introLocale(state.language), () => { currentIntro = undefined; });
    if (currentIntro && replay) window.scrollTo({ top: 0, behavior: 'instant' });
  } catch { /* Booking and account controls remain available if the intro cannot load. */ }
  finally { loadingIntro = false; }
}
let paymentInProgress = false;
try { paymentInProgress = Boolean(sessionStorage.getItem('aurelia-payment')); } catch { /* Storage is optional. */ }
if (!paymentInProgress && takeAutomaticIntro('hotel')) void showHotelIntro();
