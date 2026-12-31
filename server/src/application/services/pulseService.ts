import { randomBytes, randomUUID } from 'node:crypto';
import { runWorkspace, workspace } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { GuestIdentity, guestRequestStatus, PulseReview, reviewSources, SeoSettings, SurveyInvite } from '../../domain/entities/experience';
import { ResolvedScope } from '../../domain/services/rbacPolicy';
import { addDays } from '../../domain/services/businessDate';
import { ForbiddenError } from './dashboardService';
import { BusinessInput, choice, field, integer, optionalField } from './businessValidation';
import { canReceiveFeedback, requestAssignees } from './guestRequestTasks';
import { experienceState } from './experienceState';
import { guestContacts, operationalProperty, todayAt } from './experienceService';
import { assertPropertyInScope, assertWritePermission, NotFoundError, ValidationError } from './operationsService';

const dayMs = 86400000;
const googleHosts = new Set(['google.com', 'www.google.com', 'maps.google.com', 'maps.app.goo.gl', 'g.page', 'search.google.com']);
export function bridgeConfig(prefix: string) {
  try {
    const url = new URL(process.env[prefix + '_URL'] ?? '');
    const token = process.env[prefix + '_TOKEN'];
    return url.protocol === 'https:' && !url.username && !url.password && token ? { url, token } : undefined;
  } catch { return undefined; }
}
export async function notifyGuest(contact: string, message: object, id: string) {
  const config = bridgeConfig('MAISONAN_GUEST_BRIDGE');
  if (!config || /\.(invalid|example|test)$/i.test(contact)) return false;
  try {
    const result = await fetch(config.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.token, 'Idempotency-Key': id },
      body: JSON.stringify({ contact, ...message }) });
    return result.ok;
  } catch { return false; }
}
const visitorOrigin = () => {
  try {
    const url = new URL(process.env.MAISONAN_GUEST_ORIGIN ?? '');
    return url.protocol === 'https:' && !url.username && !url.password ? url.origin : undefined;
  } catch { return undefined; }
};
const blankSeo = (propertyId: string): SeoSettings => ({ propertyId, reviewUrl: '', title: '', description: '', content: '', rank: [] });
const stateFor = (propertyId: string) => experienceState().seo.get(propertyId) ?? blankSeo(propertyId);
const sentiment = (rating: number, complaint: boolean) => complaint || rating < 4 ? 'NEGATIVE' : rating === 4 ? 'NEUTRAL' : 'POSITIVE';
function inviteUrl(invite: SurveyInvite) {
  const path = '/guest/feedback?ticket=' + encodeURIComponent(invite.token);
  return (visitorOrigin() ?? '') + path;
}
const readScore = (input: BusinessInput) => {
  const rating = input.rating;
  if (typeof rating !== 'number' || rating < 1 || rating > 5 || !Number.isInteger(rating * 2)) throw new ValidationError('Chọn điểm từ 1 đến 5 theo mỗi nửa sao.');
  return rating;
};
const belongsToProperty = (guestId: string, propertyId: string) =>
  repo.getReservations([propertyId]).some((row) => row.guestId === guestId) ||
  experienceState().bookings.some((row) => row.guestId === guestId && row.propertyId === propertyId);

class PulseService {
  public async view(scope: ResolvedScope) {
    const state = experienceState();
    const includes = (row: { propertyId: string }) => scope.allowedPropertyIds.includes(row.propertyId);
    const names = new Map<string, string>();
    for (const row of repo.getReservations(scope.allowedPropertyIds)) names.set(row.guestId, row.guestName);
    for (const row of state.identities.filter(includes)) names.set(row.id, row.name);
    const requests = state.requests.filter(includes);
    const managed = new Map(requests.flatMap((row) => row.feedback?.reviewId ? [[row.feedback.reviewId, row.id]] : []));
    const feedbackReport = scope.allowedPropertyIds.map((propertyId) => {
      const feedback = requests.filter((row) => row.propertyId === propertyId && row.feedback);
      const ratings = feedback.flatMap((row) => row.feedback?.rating === undefined ? [] : [row.feedback.rating]);
      const durations = feedback.flatMap((row) => {
        const finished = row.feedback!.reviewRequired ? row.feedback!.reviewedAt : row.task?.completedAt;
        return finished ? [(Date.parse(finished) - Date.parse(row.createdAt)) / 60000] : [];
      });
      const departments = new Map<string, number>();
      for (const row of feedback) departments.set(row.feedback!.department, (departments.get(row.feedback!.department) ?? 0) + 1);
      return { propertyId, total: feedback.length, open: feedback.filter((row) => !row.resolvedAt && guestRequestStatus(row) !== 'COMPLETED').length,
        completed: feedback.filter((row) => ['COMPLETED', 'CONFIRMED'].includes(guestRequestStatus(row))).length,
        averageRating: ratings.length ? ratings.reduce((total, value) => total + value, 0) / ratings.length : null,
        averageMinutes: durations.length ? durations.reduce((total, value) => total + value, 0) / durations.length : null,
        departments: [...departments].map(([department, count]) => ({ department, count })) };
    });
    return {
      reviews: state.reviews.filter(includes).map((row) => ({ ...row, workflowId: managed.get(row.id), sentiment: sentiment(row.rating, row.complaint), guestName: row.guestId && names.get(row.guestId) })),
      invites: state.invites.filter(includes).slice(0, 80).map(({ token: _token, ...row }) => ({
        ...row, guestName: names.get(row.guestId), link: row.status !== 'SUBMITTED' ? inviteUrl(state.invites.find((invite) => invite.id === row.id)!) : undefined,
      })),
      requests: requests.map((row) => ({ ...row, status: guestRequestStatus(row), guestName: names.get(row.guestId) })),
      feedbackReport, canReceiveFeedback: canReceiveFeedback(scope), viewerDepartment: scope.user.department,
      managesProperty: ['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode),
      requestAssignees: await requestAssignees(scope),
      viewerId: scope.user.id,
      guests: [...names].map(([id, name]) => ({ id, name })),
      canManageSeo: ['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode),
      bridgeConfigured: Boolean(bridgeConfig('MAISONAN_GUEST_BRIDGE') && visitorOrigin()),
      reviewFeedConfigured: Boolean(bridgeConfig('MAISONAN_REVIEW_FEED')),
      seo: repo.getProperties().filter((property) => scope.allowedPropertyIds.includes(property.id)).map((property) => {
        const cfg = stateFor(property.id);
        const rows = state.reviews.filter((review) => review.propertyId === property.id && review.source === 'GOOGLE');
        return { ...cfg, propertyName: property.name, google: cfg.google ?? (rows.length ? {
          count: rows.length, average: rows.reduce((sum, row) => sum + row.rating, 0) / rows.length, at: rows[0].createdAt,
        } : undefined) };
      }),
    };
  }

  public record({ propertyId, guestId, source, context, rating, complaint, comment, reference, createdAt, workflow = false }:
    Pick<PulseReview, 'propertyId' | 'guestId' | 'source' | 'context' | 'rating' | 'complaint' | 'comment' | 'reference'> & { createdAt?: string; workflow?: boolean }) {
    const state = experienceState();
    const previous = reference && state.reviews.find((row) => row.propertyId === propertyId && row.source === source && row.reference === reference);
    if (previous) return previous;
    const now = new Date();
    const hot = source === 'INTERNAL' && context !== 'POST_STAY' && sentiment(rating, complaint) === 'NEGATIVE';
    const review: PulseReview = {
      id: randomUUID(), propertyId, guestId, source, reference, context, rating, comment, complaint,
      createdAt: createdAt ?? now.toISOString(), dueAt: hot ? new Date(now.getTime() + 15 * 60000).toISOString() : undefined,
    };
    state.reviews.unshift(review);
    if (hot && !workflow) workspace().dataset.alerts.unshift({
      id: 'pulse-' + review.id, propertyId, category: 'CHECKOUT', severity: 'CRITICAL',
      title: 'Phản hồi cần xử lý trong 15 phút', description: 'Mở mục Phản hồi khách hàng để tiếp nhận và xử lý.',
      status: 'OPEN', createdAt: now.toISOString(),
    });
    return review;
  }

  public handle(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền xử lý phản hồi.');
    const id = field(input, 'id', 100);
    const review = experienceState().reviews.find((row) => row.id === id);
    if (!review) throw new NotFoundError('Không tìm thấy phản hồi.');
    assertPropertyInScope(scope, review.propertyId);
    if (experienceState().requests.some((row) => row.feedback?.reviewId === id)) throw new ValidationError('Xử lý phản hồi trong mục Điều phối phản hồi Aurelia.');
    const action = choice(input, 'action', ['ACK', 'RESOLVE'] as const);
    const now = new Date().toISOString();
    review.acknowledgedAt ??= now;
    review.handledBy = scope.user.fullName;
    if (action === 'RESOLVE') review.resolvedAt ??= now;
    const alert = workspace().dataset.alerts.find((row) => row.id === 'pulse-' + review.id);
    if (alert) { alert.acknowledgedBy = scope.user.fullName; alert.status = review.resolvedAt ? 'RESOLVED' : 'ACKNOWLEDGED'; }
    return review;
  }

  public handleRequest(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền cập nhật yêu cầu.');
    const id = field(input, 'id', 100);
    const request = experienceState().requests.find((row) => row.id === id);
    if (!request) throw new NotFoundError('Không tìm thấy yêu cầu.');
    assertPropertyInScope(scope, request.propertyId);
    if (request.task || request.feedback) throw new ValidationError('Tác vụ cần được nhân viên hoàn tất và khách xác nhận.');
    request.resolvedAt ??= new Date().toISOString();
    const alert = workspace().dataset.alerts.find((row) => row.id === 'concierge-' + request.id);
    if (alert) { alert.status = 'RESOLVED'; alert.acknowledgedBy = scope.user.fullName; }
    return request;
  }

  public importReview(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền nhập phản hồi ngoài.');
    const propertyId = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, propertyId);
    return this.externalRow(propertyId, input);
  }

  private externalRow(propertyId: string, input: BusinessInput) {
    const source = choice(input, 'source', reviewSources.filter((row) => row !== 'INTERNAL'));
    const reference = field(input, 'reference', 160);
    const confirmationCode = optionalField(input, 'confirmationCode', 100);
    const suppliedId = optionalField(input, 'guestId', 100);
    const guestId = suppliedId || (confirmationCode && repo.getReservations([propertyId]).find((row) => row.confirmationCode === confirmationCode)?.guestId) || undefined;
    if (confirmationCode && !guestId) throw new ValidationError('Không tìm thấy mã đặt phòng ở cơ sở này.');
    if (guestId && !belongsToProperty(guestId, propertyId)) throw new ValidationError('Khách không có giao dịch tại cơ sở này.');
    const row = this.record({ propertyId, guestId, source, reference, context: 'POST_STAY', rating: readScore(input),
      complaint: input.complaint === true, comment: optionalField(input, 'comment', 3000) });
    if (guestId && !row.guestId) row.guestId = guestId;
    return row;
  }

  public async sync(scope: ResolvedScope, input: BusinessInput) {
    if (!['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode)) throw new ForbiddenError('Cần quyền quản lý cơ sở để đồng bộ đánh giá.');
    const propertyId = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, propertyId);
    const property = operationalProperty(propertyId);
    const config = bridgeConfig('MAISONAN_REVIEW_FEED');
    if (!config) throw new ValidationError('Cần cấu hình cầu nối đánh giá.');
    let payload: { reviews?: BusinessInput[]; averageRating?: number; totalReviewCount?: number; ranks?: BusinessInput[] };
    try {
      const response = await fetch(config.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(7500),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.token },
        body: JSON.stringify({ propertyCode: property.code }) });
      if (!response.ok) throw new Error('Feed unavailable');
      payload = await response.json() as typeof payload;
    } catch { throw new ValidationError('Chưa lấy được dữ liệu từ cầu nối đánh giá.'); }
    if (!Array.isArray(payload?.reviews) || payload.reviews.length > 1000 ||
      payload.reviews.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
      throw new ValidationError('Cầu nối gửi dữ liệu đánh giá không hợp lệ.');
    }
    for (const row of payload.reviews) this.externalRow(propertyId, row);
    if (typeof payload.averageRating === 'number' && payload.averageRating >= 1 && payload.averageRating <= 5 &&
      Number.isSafeInteger(payload.totalReviewCount) && payload.totalReviewCount! > 0) {
      const settings = stateFor(propertyId);
      settings.google = { average: payload.averageRating, count: payload.totalReviewCount!, at: new Date().toISOString() };
      experienceState().seo.set(propertyId, settings);
    }
    if (Array.isArray(payload.ranks) && payload.ranks.length <= 100) {
      for (const rank of payload.ranks) this.recordRank(scope, { ...rank, propertyId });
    }
    return { synced: payload.reviews.length };
  }

  public saveSeo(scope: ResolvedScope, input: BusinessInput) {
    if (!['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode)) throw new ForbiddenError('Cần quyền quản lý cơ sở để chỉnh sửa SEO.');
    const propertyId = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, propertyId);
    const reviewUrl = optionalField(input, 'reviewUrl', 400);
    if (reviewUrl) {
      try {
        const url = new URL(reviewUrl);
        if (url.protocol !== 'https:' || url.username || url.password || !googleHosts.has(url.hostname) ||
          (['google.com', 'www.google.com', 'search.google.com'].includes(url.hostname) && !/^\/(maps|local\/writereview)(\/|$)/.test(url.pathname))) throw new Error('Review URL');
      } catch { throw new ValidationError('Nhập đường dẫn HTTPS hợp lệ của Google Maps.'); }
    }
    const previous = stateFor(propertyId);
    const saved = { ...previous, reviewUrl, title: optionalField(input, 'title', 100),
      description: optionalField(input, 'description', 200), content: optionalField(input, 'content', 12000) };
    experienceState().seo.set(propertyId, saved);
    return saved;
  }

  public recordRank(scope: ResolvedScope, input: BusinessInput) {
    if (!['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode)) throw new ForbiddenError('Cần quyền quản lý cơ sở để ghi thứ hạng.');
    const propertyId = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, propertyId);
    const cfg = stateFor(propertyId);
    const row = { keyword: field(input, 'keyword', 140), position: integer(input, 'position', 1, 100),
      location: field(input, 'location', 120), source: field(input, 'source', 100), at: new Date().toISOString() };
    cfg.rank.unshift(row);
    if (cfg.rank.length > 200) cfg.rank.length = 200;
    experienceState().seo.set(propertyId, cfg);
    return row;
  }

  public publicMeta(propertyId: string) {
    const { title, description, content } = stateFor(propertyId);
    return { title, description, content };
  }

  public survey(token: string) {
    const invite = experienceState().invites.find((row) => row.token === token && Date.parse(row.createdAt) + 14 * dayMs >= Date.now());
    if (!invite) throw new NotFoundError('Khảo sát không còn khả dụng.');
    return { property: operationalProperty(invite.propertyId).name, submitted: invite.status === 'SUBMITTED',
      reviewUrl: invite.context === 'IN_STAY' ? '' : stateFor(invite.propertyId).reviewUrl };
  }

  public respond(token: string, input: BusinessInput) {
    this.survey(token);
    const invite = experienceState().invites.find((row) => row.token === token)!;
    if (invite.status !== 'SUBMITTED') {
      this.record({ propertyId: invite.propertyId, guestId: invite.guestId, source: 'INTERNAL', reference: invite.id, context: invite.context,
        rating: readScore(input), complaint: input.complaint === true, comment: optionalField(input, 'comment', 3000) });
      invite.status = 'SUBMITTED';
    }
    return this.survey(token);
  }

  public prepareInvites() {
    const state = experienceState();
    const now = Date.now();
    const unique = new Set(state.invites.map((row) => row.reference));
    const append = (reference: string, propertyId: string, guestId: string, context: PulseReview['context']) => {
      if (!unique.has(reference)) {
        unique.add(reference);
        if (context !== 'IN_STAY') {
          const groupId = repo.getProperties().find((row) => row.id === propertyId)?.hotelGroupId;
          state.offers ??= [];
          if (groupId && !state.offers.some((row) => row.guestId === guestId && row.groupId === groupId && row.expires > now && !row.used)) {
            state.offers.push({ code: 'RETURN-' + randomBytes(6).toString('hex').toUpperCase(), guestId, groupId, expires: now + 60 * dayMs });
          }
        }
        state.invites.unshift({ id: randomUUID(), token: randomBytes(32).toString('base64url'), reference, propertyId, guestId, context,
          status: 'QUEUED', createdAt: new Date(now).toISOString() });
      }
    };
    for (const property of repo.getProperties().filter((row) => row.status === 'OPERATIONAL')) {
      const today = todayAt(property);
      const hour = (new Date(now).getUTCHours() + 7) % 24;
      const dateOf = (value: string) => new Date(Date.parse(value) + 7 * 3600000).toISOString().slice(0, 10);
      for (const stay of repo.getStayRecords([property.id])) {
        if (stay.guestId.startsWith('sample-experience-')) continue;
        if (stay.status === 'CHECKED_IN' && addDays(dateOf(stay.checkedInAt), 1) <= today && hour >= 8) {
          append('night/' + stay.reservationId, property.id, stay.guestId, 'IN_STAY');
        }
        if (stay.status === 'CHECKED_OUT' && stay.checkedOutAt && now - Date.parse(stay.checkedOutAt) <= 2 * dayMs) {
          append('checkout/' + stay.reservationId, property.id, stay.guestId, 'POST_STAY');
        }
      }
      for (const booking of state.bookings) {
        if (booking.propertyId === property.id && !booking.sample && booking.status === 'COMPLETED' && booking.completedAt &&
          now - Date.parse(booking.completedAt) <= 2 * dayMs) append('experience/' + booking.id, property.id, booking.guestId, 'EXPERIENCE');
      }
    }
  }

  public start() {
    let running = false;
    setInterval(() => {
      if (running) return;
      running = true;
      void this.deliver().catch((error: unknown) => console.error('Guest survey queue:', error instanceof Error ? error.name : 'unknown'))
        .finally(() => { running = false; });
    }, 30_000).unref();
  }

  private async deliver() {
    const work = await runWorkspace(undefined, async () => {
      this.prepareInvites();
      const state = experienceState();
      if (!bridgeConfig('MAISONAN_GUEST_BRIDGE') || !visitorOrigin()) return [];
      const pending: { invite: SurveyInvite; guest: GuestIdentity; contact: string; reviewUrl: string }[] = [];
      for (const row of state.invites) {
        if (pending.length >= 6) break;
        if (row.status !== 'QUEUED' || Date.now() - Date.parse(row.createdAt) > 2 * dayMs ||
          (row.attemptedAt && Date.now() - Date.parse(row.attemptedAt) < 300000)) continue;
        const property = repo.getProperties().find((item) => item.id === row.propertyId);
        if (!property) continue;
        const guest = guestContacts(property).find((item) => item.id === row.guestId);
        const contact = guest?.email ?? guest?.phone;
        if (!guest || !contact || /\.(invalid|example|test)$/i.test(contact)) continue;
        row.attemptedAt = new Date().toISOString();
        pending.push({ invite: { ...row }, guest, contact, reviewUrl: row.context === 'IN_STAY' ? '' : stateFor(row.propertyId).reviewUrl });
      }
      return pending;
    });
    await Promise.all(work.map(async ({ invite, guest, contact, reviewUrl }) => {
      const sent = await notifyGuest(contact, { template: 'EXPERIENCE_SURVEY', language: guest.language ?? 'vi',
        context: invite.context, link: inviteUrl(invite), reviewUrl: reviewUrl || undefined }, invite.id);
      if (sent) await runWorkspace(undefined, async () => {
        const row = experienceState().invites.find((item) => item.id === invite.id);
        if (row?.status === 'QUEUED') { row.status = 'SENT'; row.sentAt = new Date().toISOString(); }
      });
    }));
  }
}
export const pulseService = new PulseService();

