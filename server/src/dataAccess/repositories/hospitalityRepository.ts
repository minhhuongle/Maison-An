import { randomUUID } from 'node:crypto';
import { workspace } from '../prisma/workspaceStore';
import {
  AuditLogEntry,
  AvailabilityStatus,
  Brand,
  Building,
  ChannelRevenueBreakdown,
  DailyMetricSnapshot,
  Floor,
  Folio,
  GroupAllotment,
  GuestDocument,
  HotelGroup,
  HousekeepingStatus,
  HousekeepingTask,
  MaintenanceTicket,
  OperationalAlert,
  OperationalStatus,
  Property,
  RatePlan,
  Reservation,
  Room,
  RoomAsset,
  RoomBlock,
  RoomType,
  SeasonalRule,
  StayRecord,
} from '../../domain/entities/hospitality';

export class HospitalityRepository {
  private get dataset() { return workspace().dataset; }

  public getHotelGroups(): HotelGroup[] {
    return this.dataset.hotelGroups;
  }

  public getBrands(): Brand[] {
    return this.dataset.brands;
  }

  public getProperties(): Property[] {
    return this.dataset.properties;
  }

  public getBuildings(propertyIds?: string[]): Building[] {
    if (!propertyIds) return this.dataset.buildings;
    const set = new Set(propertyIds);
    return this.dataset.buildings.filter((b) => set.has(b.propertyId));
  }

  public getFloors(propertyIds?: string[]): Floor[] {
    if (!propertyIds) return this.dataset.floors;
    const set = new Set(propertyIds);
    return this.dataset.floors.filter((f) => set.has(f.propertyId));
  }

  public getRoomTypes(propertyIds?: string[]): RoomType[] {
    if (!propertyIds) return this.dataset.roomTypes;
    const set = new Set(propertyIds);
    return this.dataset.roomTypes.filter((rt) => set.has(rt.propertyId));
  }

  public getRooms(propertyIds?: string[]): Room[] {
    if (!propertyIds) return this.dataset.rooms;
    const set = new Set(propertyIds);
    return this.dataset.rooms.filter((r) => set.has(r.propertyId));
  }

  public findRoomById(roomId: string): Room | undefined {
    return this.dataset.rooms.find((r) => r.id === roomId);
  }

  public updateRoomStatus(
    roomId: string,
    patch: {
      occupancyStatus?: OperationalStatus;
      housekeepingStatus?: HousekeepingStatus;
      availabilityStatus?: AvailabilityStatus;
      guestName?: string;
      vipTier?: number;
      checkOutDate?: string;
      notes?: string;
    }
  ): Room | null {
    const room = this.dataset.rooms.find((r) => r.id === roomId);
    if (!room) return null;
    if (patch.occupancyStatus !== undefined) room.occupancyStatus = patch.occupancyStatus;
    if (patch.housekeepingStatus !== undefined) {
      room.housekeepingStatus = patch.housekeepingStatus;
      if (patch.housekeepingStatus === 'INSPECTED') {
        room.lastInspectedAt = new Date().toISOString();
      }
    }
    if (patch.availabilityStatus !== undefined) room.availabilityStatus = patch.availabilityStatus;
    if (patch.guestName !== undefined) room.guestName = patch.guestName || undefined;
    if (patch.vipTier !== undefined) room.vipTier = patch.vipTier;
    if (patch.checkOutDate !== undefined) room.checkOutDate = patch.checkOutDate || undefined;
    if (patch.notes !== undefined) room.notes = patch.notes || undefined;
    return room;
  }

  // Rate Plans & Seasonal Rules
  public getRatePlans(propertyIds?: string[]): RatePlan[] {
    if (!propertyIds) return this.dataset.ratePlans;
    const set = new Set(propertyIds);
    return this.dataset.ratePlans.filter((rp) => set.has(rp.propertyId));
  }

  public findRatePlanById(id: string): RatePlan | undefined {
    return this.dataset.ratePlans.find((rp) => rp.id === id);
  }

  public saveRatePlan(plan: RatePlan): RatePlan {
    const idx = this.dataset.ratePlans.findIndex((rp) => rp.id === plan.id);
    if (idx >= 0) {
      this.dataset.ratePlans[idx] = plan;
    } else {
      this.dataset.ratePlans.unshift(plan);
    }
    return plan;
  }

  public getSeasonalRules(propertyIds?: string[]): SeasonalRule[] {
    if (!propertyIds) return this.dataset.seasonalRules;
    const set = new Set(propertyIds);
    return this.dataset.seasonalRules.filter((sr) => set.has(sr.propertyId));
  }

  public saveSeasonalRule(rule: SeasonalRule): SeasonalRule {
    const idx = this.dataset.seasonalRules.findIndex((sr) => sr.id === rule.id);
    if (idx >= 0) {
      this.dataset.seasonalRules[idx] = rule;
    } else {
      this.dataset.seasonalRules.unshift(rule);
    }
    return rule;
  }

  // Group Allotments & Reservations
  public getGroupAllotments(propertyIds?: string[]): GroupAllotment[] {
    if (!propertyIds) return this.dataset.groupAllotments;
    const set = new Set(propertyIds);
    return this.dataset.groupAllotments.filter((ga) => set.has(ga.propertyId));
  }

  public findAllotmentById(id: string): GroupAllotment | undefined {
    return this.dataset.groupAllotments.find((ga) => ga.id === id);
  }

  public saveGroupAllotment(allotment: GroupAllotment): GroupAllotment {
    const idx = this.dataset.groupAllotments.findIndex((ga) => ga.id === allotment.id);
    if (idx >= 0) {
      this.dataset.groupAllotments[idx] = allotment;
    } else {
      this.dataset.groupAllotments.unshift(allotment);
    }
    return allotment;
  }

  public getReservations(propertyIds?: string[]): Reservation[] {
    if (!propertyIds) return this.dataset.reservations;
    const set = new Set(propertyIds);
    return this.dataset.reservations.filter((res) => set.has(res.propertyId));
  }

  public findReservationById(id: string): Reservation | undefined {
    return this.dataset.reservations.find((r) => r.id === id);
  }

  public resolveGuestId(propertyId: string, name: string, email?: string): string {
    const groupId = this.dataset.properties.find((property) => property.id === propertyId)?.hotelGroupId;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedName = name.trim().normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
    if (!groupId || !normalizedEmail) return randomUUID();
    const properties = new Set(this.dataset.properties.filter((property) => property.hotelGroupId === groupId).map(({ id }) => id));
    const matches = new Set(this.dataset.reservations.filter((reservation) =>
      properties.has(reservation.propertyId) &&
      reservation.guestEmail?.trim().toLowerCase() === normalizedEmail &&
      reservation.guestName.trim().normalize('NFC').toLowerCase().replace(/\s+/g, ' ') === normalizedName
    ).map((reservation) => reservation.guestId));
    return matches.size === 1 ? Array.from(matches)[0] : randomUUID();
  }

  public addReservation(res: Reservation): Reservation {
    this.dataset.reservations.unshift(res);
    return res;
  }

  // Front Desk: GuestDocuments, StayRecords, Folios
  public getGuestDocuments(guestId?: string): GuestDocument[] {
    if (!guestId) return this.dataset.guestDocuments;
    return this.dataset.guestDocuments.filter((d) => d.guestId === guestId);
  }

  public addGuestDocument(doc: GuestDocument): GuestDocument {
    this.dataset.guestDocuments.unshift(doc);
    return doc;
  }

  public getStayRecords(propertyIds?: string[]): StayRecord[] {
    if (!propertyIds) return this.dataset.stayRecords;
    const set = new Set(propertyIds);
    return this.dataset.stayRecords.filter((s) => set.has(s.propertyId));
  }

  public findStayById(id: string): StayRecord | undefined {
    return this.dataset.stayRecords.find((s) => s.id === id);
  }

  public addStayRecord(stay: StayRecord): StayRecord {
    this.dataset.stayRecords.unshift(stay);
    return stay;
  }

  public getFolios(propertyIds?: string[]): Folio[] {
    if (!propertyIds) return this.dataset.folios;
    const set = new Set(propertyIds);
    return this.dataset.folios.filter((f) => set.has(f.propertyId));
  }

  public findFolioById(id: string): Folio | undefined {
    return this.dataset.folios.find((f) => f.id === id);
  }

  public addFolio(folio: Folio): Folio {
    this.dataset.folios.unshift(folio);
    return folio;
  }

  // Housekeeping & Engineering
  public getHousekeepingTasks(propertyIds?: string[]): HousekeepingTask[] {
    if (!propertyIds) return this.dataset.housekeepingTasks;
    const set = new Set(propertyIds);
    return this.dataset.housekeepingTasks.filter((t) => set.has(t.propertyId));
  }

  public findHousekeepingTaskById(id: string): HousekeepingTask | undefined {
    return this.dataset.housekeepingTasks.find((t) => t.id === id);
  }

  public addHousekeepingTask(task: HousekeepingTask): HousekeepingTask {
    this.dataset.housekeepingTasks.unshift(task);
    return task;
  }

  public getRoomAssets(propertyIds?: string[]): RoomAsset[] {
    if (!propertyIds) return this.dataset.roomAssets;
    const set = new Set(propertyIds);
    return this.dataset.roomAssets.filter((a) => set.has(a.propertyId));
  }

  public findRoomAssetById(id: string): RoomAsset | undefined {
    return this.dataset.roomAssets.find((a) => a.id === id);
  }

  public getMaintenanceTickets(propertyIds?: string[]): MaintenanceTicket[] {
    if (!propertyIds) return this.dataset.maintenanceTickets;
    const set = new Set(propertyIds);
    return this.dataset.maintenanceTickets.filter((t) => set.has(t.propertyId));
  }

  public findMaintenanceTicketById(id: string): MaintenanceTicket | undefined {
    return this.dataset.maintenanceTickets.find((t) => t.id === id);
  }

  public addMaintenanceTicket(ticket: MaintenanceTicket): MaintenanceTicket {
    this.dataset.maintenanceTickets.unshift(ticket);
    return ticket;
  }

  public getRoomBlocks(propertyIds?: string[]): RoomBlock[] {
    if (!propertyIds) return this.dataset.roomBlocks;
    const set = new Set(propertyIds);
    return this.dataset.roomBlocks.filter((b) => set.has(b.propertyId));
  }

  public findRoomBlockById(id: string): RoomBlock | undefined {
    return this.dataset.roomBlocks.find((b) => b.id === id);
  }

  public addRoomBlock(block: RoomBlock): RoomBlock {
    this.dataset.roomBlocks.unshift(block);
    return block;
  }

  // Alerts, Metrics, Users, Audit
  public getAlerts(propertyIds?: string[]): OperationalAlert[] {
    if (!propertyIds) return this.dataset.alerts;
    const set = new Set(propertyIds);
    return this.dataset.alerts.filter((a) => set.has(a.propertyId));
  }

  public acknowledgeAlert(alertId: string, actorName: string): OperationalAlert | null {
    const alert = this.dataset.alerts.find((a) => a.id === alertId);
    if (!alert) return null;
    alert.status = 'ACKNOWLEDGED';
    alert.acknowledgedBy = actorName;
    return alert;
  }

  public getDailyMetrics(propertyIds?: string[]): DailyMetricSnapshot[] {
    if (!propertyIds) return this.dataset.dailyMetrics;
    const set = new Set(propertyIds);
    return this.dataset.dailyMetrics.filter((m) => set.has(m.propertyId));
  }

  public getChannelRevenues(propertyIds?: string[]): ChannelRevenueBreakdown[] {
    if (!propertyIds) return this.dataset.channelRevenues;
    const set = new Set(propertyIds);
    return this.dataset.channelRevenues.filter((c) => set.has(c.propertyId));
  }

  public getAuditLogs(): AuditLogEntry[] {
    return this.dataset.auditLogs;
  }

  public appendAuditLog(entry: AuditLogEntry): void {
    this.dataset.auditLogs.unshift(entry);
  }
}

export const hospitalityRepository = new HospitalityRepository();
