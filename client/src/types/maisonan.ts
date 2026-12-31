export type RoleCode =
  | 'GROUP_OWNER'
  | 'BRAND_MANAGER'
  | 'PROPERTY_GM'
  | 'DEPARTMENT_MANAGER'
  | 'STAFF'
  | 'FINANCE_AUDITOR';

export type DataScopeLevel = 'GROUP' | 'BRAND' | 'PROPERTY';

export type OperationalStatus = 'VACANT' | 'OCCUPIED' | 'OUT_OF_ORDER';
export type OccupancyStatus = OperationalStatus;

export type HousekeepingStatus = 'CLEAN' | 'DIRTY' | 'INSPECTED' | 'IN_PROGRESS';

export type AvailabilityStatus = 'OPEN' | 'BLOCKED' | 'GROUP_ALLOTMENT';

export type BookingChannel =
  | 'DIRECT_WEB'
  | 'BOOKING_COM'
  | 'AGODA'
  | 'EXPEDIA'
  | 'CORPORATE_MICE'
  | 'GDS_TA';

export interface HotelGroup {
  id: string;
  code: string;
  name: string;
  legalName: string;
  headquarters: string;
  baseCurrency: string;
  timezone: string;
  status: string;
}

export interface Brand {
  id: string;
  hotelGroupId: string;
  code: string;
  name: string;
  positioning: string;
  accentColor: string;
  description: string;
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
  status: string;
}

export interface RoomType {
  id: string;
  propertyId: string;
  propertyName?: string;
  code: string;
  name: string;
  category: string;
  areaSqm: number;
  bedConfig: string;
  baseRate: number;
}

export interface UserPersona {
  id: string;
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

export interface RoleDefinition {
  code: RoleCode;
  name: string;
  description: string;
  defaultScope: DataScopeLevel;
  permissions: string[];
}

export interface ContextBootstrap {
  activeUser: UserPersona;
  activeRole: RoleDefinition;
  hierarchy: {
    groups: HotelGroup[];
    brands: Brand[];
    properties: Property[];
  };
  activeScope: {
    effectiveScopeLevel: DataScopeLevel;
    selectedGroupId: string;
    selectedBrandId: string | null;
    selectedPropertyId: string | null;
    allowedBrandCount: number;
    allowedPropertyCount: number;
    isClamped: boolean;
  };
  databaseMode: string;
}

export interface ExecutiveKpis {
  occupancyRate: number;
  occupancyDelta: number;
  totalRevenue: number;
  revenueDeltaPct: number;
  adr: number;
  adrDeltaPct: number;
  revpar: number;
  revparDeltaPct: number;
  roomsAvailable: number;
  roomsSold: number;
  directSharePct: number;
}

export interface PropertyRevenuePoint {
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  brandName: string;
  roomRevenue: number;
  fnbRevenue: number;
  ancillaryRevenue: number;
  totalRevenue: number;
  occupancyRate: number;
  adr: number;
  revpar: number;
}

export interface ChannelRevenuePoint {
  channel: string;
  channelLabel: string;
  revenue: number;
  bookings: number;
  roomNights: number;
  sharePct: number;
  avgCommissionPct: number;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  occupancyRate: number;
  totalRevenue: number;
  adr: number;
  revpar: number;
}

export interface EnrichedRoom {
  id: string;
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  buildingId: string;
  buildingName: string;
  floorId: string;
  floorNumber: number;
  roomTypeId: string;
  roomTypeName: string;
  roomCategory: string;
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

export interface EnrichedAlert {
  id: string;
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  category: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title: string;
  description: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  acknowledgedBy?: string;
  createdAt: string;
}

export interface RoomInventoryReconciliation {
  propertyId: string; businessDate: string; declared: number; configured: number; configuredSellable: number;
  availableForNight: number; outOfOrder: number; difference: number; requiresReconciliation: boolean;
}

export interface ExecutiveDashboardPayload {
  businessDate: string;
  operations: {
    occupiedRooms: number; availableRooms: number; inHouseGuests: number; dirtyRooms: number; maintenanceRooms: number;
    arrivals: number; departures: number; pendingRequests: number; businessDate: string; timezone: string;
    propertyIds: string[]; lastUpdated: string;
  };
  history: {
    source: string; businessDate: string; timezone: string; propertyIds: string[]; readAt: string; lastUpdated: string | null;
    reportedPropertyIds: string[]; recognizedRevenue: number; foodAndBeverageRevenue: number; ancillaryRevenue: number;
    revenueMonthToDate: number; refunds: { day: number; monthToDate: number };
  };
  inventory: RoomInventoryReconciliation[];
  kpis: ExecutiveKpis;
  revenueByProperty: PropertyRevenuePoint[];
  revenueByChannel: ChannelRevenuePoint[];
  dailyTrend: DailyTrendPoint[];
  rooms: EnrichedRoom[];
  alerts: EnrichedAlert[];
  roomStatusSummary: {
    totalSampled: number;
    occupied: number;
    vacant: number;
    reserved: number;
    dueOut: number;
    outOfOrder: number;
    dirty: number;
  };
}

export interface LumiAction {
  id: string;
  title: string;
  target: string;
  impact: string;
  status: 'PENDING' | 'REJECTED' | 'EXECUTED' | 'APPROVED' | 'FAILED';
  canDecide: boolean;
  reviewConfigured: boolean;
}
export interface CopilotResponse {
  proposals: LumiAction[];
  contextLabel: string;
  pageLabel: string;
  answer: string;
  insights: {
    id: string;
    tag: 'REVENUE' | 'OPERATIONS' | 'RISK' | 'OPPORTUNITY';
    title: string;
    detail: string;
  }[];
  suggestedPrompts: string[];
  generatedAt: string;
}

export interface ScopeParams {
  groupId?: string;
  brandId?: string | null;
  propertyId?: string | null;
}

// Core Operations Interfaces
export interface RoomBlock {
  id: string;
  propertyId: string;
  propertyCode?: string;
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

export interface RackRoomItem {
  id: string;
  propertyId: string;
  buildingId: string;
  floorId: string;
  roomTypeId: string;
  roomTypeName: string;
  roomTypeCode: string;
  roomCategory: string;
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
  activeBlock: RoomBlock | null;
}

export interface RatePlan {
  id: string;
  propertyId: string;
  propertyName?: string;
  roomTypeId: string;
  roomTypeName?: string;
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
  propertyName?: string;
  ratePlanId: string;
  ratePlanName?: string;
  name: string;
  seasonType: 'WEEKDAY' | 'WEEKEND' | 'PEAK_SEASON' | 'HOLIDAY' | 'PACKAGE';
  startDate: string;
  endDate: string;
  multiplierPct: number;
  overrideRate?: number;
  priority: number;
  isActive: boolean;
}

export interface RoomsRatesPayload {
  rack: Array<
    Property & {
      buildings: Array<{
        id: string;
        code: string;
        name: string;
        floors: Array<{
          id: string;
          floorNumber: number;
          name: string;
          wing?: string;
          rooms: RackRoomItem[];
        }>;
      }>;
    }
  >;
  roomTypes: RoomType[];
  ratePlans: RatePlan[];
  seasonalRules: SeasonalRule[];
}

export interface GroupAllotment {
  id: string;
  propertyId: string;
  propertyCode?: string;
  propertyName?: string;
  roomTypeId: string;
  roomTypeName?: string;
  groupCode: string;
  groupName: string;
  organization: string;
  allocatedRooms: number;
  pickedUpRooms: number;
  releasedRooms: number;
  remainingRooms?: number;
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

export interface ReservationItem {
  id: string;
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  guestId: string;
  allotmentId?: string;
  confirmationCode: string;
  reservationType: 'INDIVIDUAL' | 'GROUP';
  guestName: string;
  guestPhone?: string;
  guestEmail?: string;
  loyaltyTier: 'CLASSIC' | 'GOLD' | 'PLATINUM' | 'BLACK_DIAMOND';
  customerTier?: 'MEMBER' | 'SILVER' | 'GOLD' | 'DIAMOND';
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
  specialRequests?: string;
  rooms: ReservationRoomItem[];
  createdAt: string;
}

export interface ReservationsWorkspacePayload {
  reservations: ReservationItem[];
  allotments: GroupAllotment[];
  roomTypes: RoomType[];
  ratePlans: RatePlan[];
  seasonalRules: SeasonalRule[];
  availableRooms: EnrichedRoom[];
}

export interface FolioItem {
  id: string;
  folioId: string;
  category: 'ROOM_CHARGE' | 'FNB' | 'SPA' | 'MICE' | 'MINIBAR' | 'LAUNDRY' | 'TRANSPORT' | 'TAX';
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  postedAt: string;
}

export interface PaymentRecord {
  id: string;
  folioId: string;
  amount: number;
  method: 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'QR_PAY';
  referenceNo: string;
  receivedBy: string;
  notes?: string;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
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

export interface GuestDocument {
  id: string;
  guestId: string;
  documentType: 'CCCD' | 'PASSPORT' | 'VISA' | 'DRIVER_LICENSE';
  documentNumber: string;
  issuingCountry: string;
  expiryDate?: string;
  verifiedBy: string;
  verifiedAt: string;
}

export interface InHouseStay {
  id: string;
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  reservationId: string;
  reservationRoomId: string;
  confirmationCode: string;
  bookingChannel: string;
  roomId: string;
  roomNumber: string;
  guestId: string;
  guestName: string;
  vipLevel: number;
  status: 'CHECKED_IN' | 'CHECKED_OUT';
  keyCardCode: string;
  checkOutDate: string;
  checkedInAt: string;
  checkedInBy: string;
  folioId: string;
  folio?: Folio;
  documents: GuestDocument[];
}

export interface FrontDeskWorkspacePayload {
  arrivals: ReservationItem[];
  inHouse: InHouseStay[];
  departures: InHouseStay[];
  readyRooms: EnrichedRoom[];
  recentFolios: Folio[];
}

export interface HousekeepingTask {
  revision?: number;
  id: string;
  propertyId: string;
  propertyCode?: string;
  propertyName?: string;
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
  propertyCode?: string;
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
  propertyCode?: string;
  propertyName?: string;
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

export interface HousekeepingEngineeringPayload {
  tasks: HousekeepingTask[];
  assets: RoomAsset[];
  tickets: MaintenanceTicket[];
  roomBlocks: RoomBlock[];
  rooms: EnrichedRoom[];
}
