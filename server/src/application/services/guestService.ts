import { randomUUID } from 'node:crypto';
import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repository } from '../../dataAccess/repositories/hospitalityRepository';
import { loyaltyTiers } from '../../domain/entities/experience';
import { customerLedger } from '../../domain/services/customerLedger';
import { workspace } from '../../dataAccess/prisma/workspaceStore';
import { billingState } from './billingState';
import { readBuyer } from './billingBuyer';
import { experienceState } from './experienceState';
import { pulseService } from './pulseService';
import { ResolvedScope } from '../../domain/services/rbacPolicy';
import { assertPropertyInScope, assertWritePermission, NotFoundError, ValidationError } from './operationsService';
import { BusinessInput, choice, field, integer, optionalField } from './businessValidation';


interface GuestPreferences {
  room: string;
  dietary: string;
  notes: string;
}

interface GuestTicket {
  id: string;
  stayId: string;
  propertyId: string;
  guestName: string;
  kind: 'REQUEST' | 'COMPLAINT';
  subject: string;
  details: string;
  assignedTo: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
  dueAt: string;
  resolvedAt?: string;
}

interface GuestSurvey {
  stayId: string;
  propertyId: string;
  guestName: string;
  nps: number;
  csat: number;
  feedback: string;
  submittedAt: string;
}

class GuestService {
  private get profiles() { return workspaceAttribute('guestService/profiles', () => new Map<string, { preferences: GuestPreferences }>()); }
  private get tickets() { return workspaceAttribute<GuestTicket[]>('guestService/tickets', () => []); }
  private get surveys() { return workspaceAttribute<GuestSurvey[]>('guestService/surveys', () => []); }

  public workspace(scope: ResolvedScope) {
    const stays = repository.getStayRecords(scope.allowedPropertyIds).map((stay) => ({
      id: stay.id, guestId: stay.guestId, propertyId: stay.propertyId, guestName: stay.guestName,
      roomNumber: stay.roomNumber, status: stay.status, checkedInAt: stay.checkedInAt, checkedOutAt: stay.checkedOutAt,
    }));
    const experience = experienceState();
    const scopeIds = new Set(scope.allowedPropertyIds);
    const groupIds = workspace().dataset.properties.filter((row) => row.hotelGroupId === scope.user.hotelGroupId).map((row) => row.id);
    const groupLedger = new Map(customerLedger(workspace().dataset, experience, groupIds).map((row) => [row.guestId, row]));
    const guests = customerLedger(workspace().dataset, experience, scope.allowedPropertyIds).map((row) => {
      const profile = this.profiles.get(row.guestId);
      return {
        id: row.guestId, name: row.name, email: row.email, phone: row.phone, tier: groupLedger.get(row.guestId)?.loyaltyTier ?? row.loyaltyTier,
        totalSpent: row.totalSpent, nights: row.nights, visitCount: row.stays,
        billingBuyer: billingState().customerBuyers.get(scope.user.hotelGroupId + '/' + row.guestId),
        preferences: profile?.preferences ?? { room: '', dietary: '', notes: '' },
        stays: stays.filter((stay) => stay.guestId === row.guestId).sort((first, second) => second.checkedInAt.localeCompare(first.checkedInAt)),
        experiences: experience.bookings.filter((item) => item.guestId === row.guestId && scopeIds.has(item.propertyId)),
        feedback: experience.reviews.filter((item) => item.guestId === row.guestId && scopeIds.has(item.propertyId)),
      };
    });
    const surveys = this.surveys.filter((survey) => scope.allowedPropertyIds.includes(survey.propertyId));
    const promoters = surveys.filter((survey) => survey.nps >= 9).length;
    const detractors = surveys.filter((survey) => survey.nps <= 6).length;
    return {
      guests, stays, tiers: loyaltyTiers, surveys,
      tickets: this.tickets.filter((ticket) => scope.allowedPropertyIds.includes(ticket.propertyId)),
      nps: surveys.length ? Math.round(100 * (promoters - detractors) / surveys.length) : null,
      csat: surveys.length ? Math.round(100 * surveys.filter((survey) => survey.csat >= 4).length / surveys.length) : null,
    };
  }

  public saveProfile(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền sửa hồ sơ khách.');
    const guestId = field(input, 'guestId');
    if (!customerLedger(workspace().dataset, experienceState(), scope.allowedPropertyIds).some((row) => row.guestId === guestId)) {
      throw new NotFoundError('Không tìm thấy khách trong phạm vi hiện tại.');
    }
    if ('tier' in input || 'loyaltyTier' in input || 'totalSpent' in input) throw new ValidationError('Hạng thành viên và chi tiêu được hệ thống tính tự động.');
    const profile = {
      preferences: {
        room: optionalField(input, 'room'),
        dietary: optionalField(input, 'dietary'),
        notes: optionalField(input, 'notes'),
      },
    };
    this.profiles.set(guestId, profile);
    return profile;
  }

  public saveBillingBuyer(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền sửa hồ sơ người mua.');
    const guestId = field(input, 'guestId');
    if (!customerLedger(workspace().dataset, experienceState(), scope.allowedPropertyIds).some((row) => row.guestId === guestId)) {
      throw new NotFoundError('Không tìm thấy khách trong phạm vi hiện tại.');
    }
    const buyer = readBuyer(input);
    billingState().customerBuyers.set(scope.user.hotelGroupId + '/' + guestId, buyer);
    repository.appendAuditLog({ id: randomUUID(), actorName: scope.user.fullName, actorRole: scope.user.roleCode,
      action: 'CUSTOMER_BILLING_DETAILS_UPDATED', resourceType: 'Guest', resourceId: guestId,
      scopeContext: scope.requested.propertyId ?? scope.user.hotelGroupId, createdAt: new Date().toISOString() });
    return buyer;
  }

  public createTicket(scope: ResolvedScope, input: BusinessInput) {
    const stay = this.getStay(scope, input);
    if (stay.status !== 'CHECKED_IN') throw new ValidationError('Chọn khách đang lưu trú.');
    const slaMinutes = integer(input, 'slaMinutes', 1, 10080);
    const now = Date.now();
    const ticket: GuestTicket = {
      id: randomUUID(), stayId: stay.id, propertyId: stay.propertyId, guestName: stay.guestName,
      kind: choice(input, 'kind', ['REQUEST', 'COMPLAINT']),
      subject: field(input, 'subject'),
      details: optionalField(input, 'details'),
      assignedTo: optionalField(input, 'assignedTo', 120),
      status: 'OPEN', createdAt: new Date(now).toISOString(),
      dueAt: new Date(now + slaMinutes * 60_000).toISOString(),
    };
    this.tickets.unshift(ticket);
    return ticket;
  }

  public updateTicket(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền cập nhật yêu cầu khách.');
    const ticketId = field(input, 'ticketId', 100);
    const ticket = this.tickets.find((item) => item.id === ticketId);
    if (!ticket) throw new NotFoundError('Không tìm thấy phiếu yêu cầu.');
    assertPropertyInScope(scope, ticket.propertyId);
    const status = choice(input, 'status', ['IN_PROGRESS', 'RESOLVED'] as const);
    if (ticket.status === 'RESOLVED') {
      if (status === 'RESOLVED') return ticket;
      throw new ValidationError('Phiếu đã hoàn tất.');
    }
    ticket.status = status;
    if (status === 'RESOLVED') ticket.resolvedAt = new Date().toISOString();
    return ticket;
  }

  public saveSurvey(scope: ResolvedScope, input: BusinessInput) {
    const stay = this.getStay(scope, input);
    if (stay.status !== 'CHECKED_OUT') throw new ValidationError('Chỉ ghi khảo sát sau khi khách trả phòng.');
    if (this.surveys.some((survey) => survey.stayId === stay.id)) {
      throw new ValidationError('Lượt lưu trú này đã có khảo sát.');
    }
    const survey = {
      stayId: stay.id, propertyId: stay.propertyId, guestName: stay.guestName,
      nps: integer(input, 'nps', 0, 10),
      csat: integer(input, 'csat', 1, 5),
      feedback: optionalField(input, 'feedback'),
      submittedAt: new Date().toISOString(),
    };
    this.surveys.unshift(survey);
    pulseService.record({ propertyId: stay.propertyId, guestId: stay.guestId, source: 'INTERNAL',
      reference: 'staff-survey/' + stay.id, context: 'POST_STAY', rating: survey.csat, comment: survey.feedback, complaint: false });
    return survey;
  }

  private getStay(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền cập nhật trải nghiệm khách.');
    const stay = repository.findStayById(field(input, 'stayId', 100));
    if (!stay) throw new NotFoundError('Không tìm thấy lượt lưu trú.');
    assertPropertyInScope(scope, stay.propertyId);
    return stay;
  }
}

export const guestService = new GuestService();

