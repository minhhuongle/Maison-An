export type RoleCode =
  | 'GROUP_OWNER'
  | 'BRAND_MANAGER'
  | 'PROPERTY_GM'
  | 'DEPARTMENT_MANAGER'
  | 'STAFF'
  | 'FINANCE_AUDITOR';

export type DataScopeLevel = 'GROUP' | 'BRAND' | 'PROPERTY';

// Strict 3-axis Room Status Model
export type OperationalStatus = 'VACANT' | 'OCCUPIED' | 'OUT_OF_ORDER';
export type OccupancyStatus = OperationalStatus; // Alias for dashboard compatibility

export type HousekeepingStatus = 'CLEAN' | 'DIRTY' | 'INSPECTED' | 'IN_PROGRESS';

export type AvailabilityStatus = 'OPEN' | 'BLOCKED' | 'GROUP_ALLOTMENT';

export type BookingChannel =
  | 'DIRECT_WEB'
  | 'BOOKING_COM'
  | 'AGODA'
  | 'EXPEDIA'
  | 'CORPORATE_MICE'
  | 'GDS_TA';

export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface HotelGroup {
  id: string;
  code: string;
  name: string;
  legalName: string;
  headquarters: string;
  baseCurrency: string;
  timezone: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface Brand {
  id: string;
  hotelGroupId: string;
  code: string;
  name: string;
  positioning: string;
  accentColor: string;
  description: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface Property {
  id: string;
  hotelGroupId: string;
  brandId: string;
  code: string;
  name: string;
  propertyType: 'CITY_HOTEL' | 'RESORT' | 'BOUTIQUE';
  starRating: number;
  city: string;
  country: string;
  address: string;
  currency: string;
  totalRooms: number;
  checkInTime: string;
  checkOutTime: string;
  status: 'OPERATIONAL' | 'PRE_OPENING' | 'MAINTENANCE';
}

export interface Building {
  id: string;
  propertyId: string;
  code: string;
  name: string;
  totalFloors: number;
}

export interface Floor {
  id: string;
  propertyId: string;
  buildingId: string;
  floorNumber: number;
  name: string;
  wing?: string;
}

export interface RoomType {
  id: string;
  propertyId: string;
  code: string;
  name: string;
  category: 'DELUXE' | 'SUITE' | 'VILLA' | 'PENTHOUSE';
  areaSqm: number;
  bedConfig: string;
  baseRate: number;
}

export interface Room {
  id: string;
  propertyId: string;
  buildingId: string;
  floorId: string;
  roomTypeId: string;
  roomNumber: string;
  occupancyStatus: OperationalStatus;
  housekeepingStatus: HousekeepingStatus;
  availabilityStatus: AvailabilityStatus;
  viewType: string;
  currentRate: number;
  guestName?: string;
  vipTier?: number;
  checkOutDate?: string;
  notes?: string;
  lastInspectedAt: string;
}

export interface RatePlan {
  id: string;
  propertyId: string;
  roomTypeId: string;
  code: string;
  name: string;
  rateCategory: 'BAR' | 'WEEKEND' | 'SEASONAL' | 'PACKAGE' | 'GROUP';
  weekdayRate: number;
  weekendRate: number;
  peakRate: number;
  packageInclusions?: string;
  cancellationPolicy: string;
  isActive: boolean;
}

export interface SeasonalRule {
  id: string;
  propertyId: string;
  ratePlanId: string;
  name: string;
  seasonType: 'WEEKDAY' | 'WEEKEND' | 'PEAK_SEASON' | 'HOLIDAY' | 'PACKAGE';
  startDate: string;
  endDate: string;
  multiplierPct: number;
  overrideRate?: number;
  priority: number;
  isActive: boolean;
}

export interface GroupAllotment {
  id: string;
  propertyId: string;
  roomTypeId: string;
  groupCode: string;
  groupName: string;
  organization: string;
  allocatedRooms: number;
  pickedUpRooms: number;
  releasedRooms: number;
  contractedRate: number;
  startDate: string;
  endDate: string;
  cutoffDate: string;
  status: 'ACTIVE' | 'CUTOFF_PASSED' | 'RELEASED';
}

export interface ReservationRoomItem {
  id: string;
  reservationId: string;
  roomTypeId: string;
  roomTypeName: string;
  roomId?: string;
  roomNumber?: string;
  ratePlanCode: string;
  ratePlanName: string;
  nightlyRateSnapshot: number;
  rateSnapshotAt: string;
  status: 'RESERVED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';
}

export interface BillingBuyer { name?: string; taxId?: string; address?: string; email?: string }

export interface Reservation {
  id: string;
  propertyId: string;
  guestId: string;
  allotmentId?: string;
  confirmationCode: string;
  reservationType: 'INDIVIDUAL' | 'GROUP';
  guestName: string;
  guestPhone?: string;
  guestEmail?: string;
  preferredPaymentMethod?: PaymentRecord['method'];
  billingBuyer?: BillingBuyer;
  loyaltyTier: 'CLASSIC' | 'GOLD' | 'PLATINUM' | 'BLACK_DIAMOND';
  vipLevel: number;
  bookingChannel: BookingChannel;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'NO_SHOW';
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  children: number;
  totalAmount: number;
  paidAmount: number;
  cancellationPolicy: string;
  cancellationReason?: string;
  cancelledAt?: string;
  specialRequests?: string;
  rooms: ReservationRoomItem[];
  createdAt: string;
}

export interface GuestDocument {
  id: string;
  propertyId?: string;
  guestId: string;
  documentType: 'CCCD' | 'PASSPORT' | 'VISA' | 'DRIVER_LICENSE';
  documentNumber: string;
  issuingCountry: string;
  expiryDate?: string;
  verifiedBy: string;
  verifiedAt: string;
}

export interface StayRecord {
  id: string;
  propertyId: string;
  reservationId: string;
  reservationRoomId: string;
  roomId: string;
  roomNumber: string;
  guestId: string;
  guestName: string;
  vipLevel: number;
  status: 'CHECKED_IN' | 'CHECKED_OUT';
  keyCardCode: string;
  checkOutDate: string;
  checkedInAt: string;
  checkedOutAt?: string;
  checkedInBy: string;
  checkedOutBy?: string;
  folioId: string;
}

export interface FolioItem {
  id: string;
  folioId: string;
  category: 'ROOM_CHARGE' | 'FNB' | 'SPA' | 'MICE' | 'MINIBAR' | 'LAUNDRY' | 'TRANSPORT' | 'SERVICE_FEE' | 'TAX';
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  vatRate?: number;
  postedAt: string;
}

export interface PaymentRecord {
  id: string;
  propertyId: string;
  folioId: string;
  amount: number;
  method: 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'QR_PAY';
  referenceNo: string;
  receivedBy: string;
  billingMode?: 'FULL' | 'PARTIAL';
  notes?: string;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  propertyId: string;
  folioId: string;
  paymentId?: string;
  amount: number;
  method: 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'QR_PAY';
  reason: string;
  approvedBy: string;
  createdAt: string;
}

export interface Folio {
  id: string;
  propertyId: string;
  reservationId: string;
  stayId?: string;
  supplementFor?: string;
  provisional?: boolean;
  guestId: string;
  guestName: string;
  folioNumber: string;
  status: 'OPEN' | 'SETTLED' | 'VOID';
  totalCharges: number;
  totalPayments: number;
  totalRefunds: number;
  balance: number;
  currency: string;
  items: FolioItem[];
  payments: PaymentRecord[];
  refunds: RefundRecord[];
  createdAt: string;
}

export interface HousekeepingTask {
  revision?: number;
  assigneeId?: string;
  id: string;
  propertyId: string;
  roomId: string;
  roomNumber: string;
  taskType: 'TURNOVER' | 'STAYOVER' | 'DEEP_CLEAN' | 'TURNDOWN' | 'INSPECTION';
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'INSPECTED';
  shift: 'MORNING' | 'AFTERNOON' | 'NIGHT';
  assignedTo?: string;
  inspectedBy?: string;
  scheduledAt: string;
  completedAt?: string;
  inspectedAt?: string;
  notes?: string;
}

export interface RoomAsset {
  id: string;
  propertyId: string;
  roomId: string;
  roomNumber: string;
  assetCode: string;
  name: string;
  category: 'HVAC' | 'PLUMBING' | 'ELECTRICAL' | 'IT_NETWORK' | 'FURNITURE' | 'SMART_LOCK';
  brandModel: string;
  status: 'OPERATIONAL' | 'NEEDS_SERVICE' | 'FAULTY';
  lastServicedAt: string;
  nextServiceDueAt: string;
}

export interface MaintenanceTicket {
  id: string;
  propertyId: string;
  roomId?: string;
  roomNumber?: string;
  assetId?: string;
  assetName?: string;
  maintenanceType: 'CORRECTIVE' | 'PREVENTIVE';
  category: 'HVAC' | 'PLUMBING' | 'ELECTRICAL' | 'IT_NETWORK' | 'FURNITURE' | 'SMART_LOCK';
  title: string;
  description?: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED';
  assignedTo?: string;
  requiresRoomBlock: boolean;
  reportedAt: string;
  scheduledDueAt?: string;
  resolvedAt?: string;
}

export interface RoomBlock {
  id: string;
  propertyId: string;
  roomId: string;
  roomNumber: string;
  blockReason: 'MAINTENANCE' | 'VIP_HOLD' | 'RENOVATION' | 'GROUP_ALLOTMENT';
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'RELEASED';
  createdBy: string;
  notes?: string;
  createdAt: string;
}

export interface OperationalAlert {
  id: string;
  propertyId: string;
  category: 'VIP_ARRIVAL' | 'HOUSEKEEPING' | 'ENGINEERING' | 'REVENUE' | 'CHANNEL' | 'CHECKOUT';
  recipientRoles?: RoleCode[];
  severity: AlertSeverity;
  title: string;
  description: string;
  status: AlertStatus;
  acknowledgedBy?: string;
  createdAt: string;
}

export interface DailyMetricSnapshot {
  propertyId: string;
  businessDate: string;
  updatedAt?: string;
  roomsAvailable: number;
  roomsSold: number;
  roomRevenue: number;
  fnbRevenue: number;
  ancillaryRevenue: number;
  directSharePct: number;
}

export interface ChannelRevenueBreakdown {
  propertyId: string;
  channel: BookingChannel;
  channelLabel: string;
  bookings: number;
  roomNights: number;
  revenue: number;
  commissionPct: number;
}

export interface RoleDefinition {
  code: RoleCode;
  name: string;
  description: string;
  defaultScope: DataScopeLevel;
  permissions: string[];
}

export interface UserPersona {
  id: string;
  hasCompletedTour?: boolean;
  loginCount?: number;
  preferredLanguage?: import('./language').Language;
  permissions?: string[];
  roleName?: string;
  roleDescription?: string;
  roleDefaultScope?: DataScopeLevel;
  fullName: string;
  email: string;
  title: string;
  department: string;
  roleCode: RoleCode;
  scopeLevel: DataScopeLevel;
  hotelGroupId: string;
  brandId?: string;
  propertyId?: string;
}

export interface ScopeFilter {
  groupId?: string;
  brandId?: string;
  propertyId?: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: RoleCode;
  action: string;
  resourceType: string;
  resourceId: string;
  scopeContext: string;
  details?: string;
  createdAt: string;
}
