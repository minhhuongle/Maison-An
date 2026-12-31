import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  Building2,
  CalendarRange,
  CheckCircle2,
  Layers,
  Lock,
  Plus,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { roomImage, propertyDisplayName } from '../../data/hospitalityMedia';
import { HospitalityPhoto } from '../media/HospitalityPhoto';
import { useLocale, LocaleText } from '../../config/language';
import { maisonanApi } from '../../services/api';
import {
  AvailabilityStatus,
  ContextBootstrap,
  HousekeepingStatus,
  OperationalStatus,
  RackRoomItem,
  RatePlan,
  RoomsRatesPayload,
  ScopeParams,
  SeasonalRule,
} from '../../types/maisonan';
import { formatVndFull } from '../../utils/formatters';

interface RoomsAndRatesViewProps {
  context: ContextBootstrap;
  scope: ScopeParams;
  canWrite: boolean;
  onDataMutated: () => Promise<void>;
}

const OP_STYLES: Record<OperationalStatus, string> = {
  VACANT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OCCUPIED: 'bg-[#14213D] text-white border-[#14213D]',
  OUT_OF_ORDER: 'bg-rose-50 text-rose-700 border-rose-200',
};

const HK_STYLES: Record<HousekeepingStatus, string> = {
  INSPECTED: 'bg-emerald-100/80 text-emerald-800',
  CLEAN: 'bg-teal-50 text-teal-700',
  DIRTY: 'bg-rose-100/80 text-rose-700',
  IN_PROGRESS: 'bg-amber-100/80 text-amber-800',
};

const AVAIL_STYLES: Record<AvailabilityStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Open', cls: 'bg-slate-100 text-slate-700' },
  BLOCKED: { label: 'Blocked', cls: 'bg-rose-100 text-rose-700' },
  GROUP_ALLOTMENT: { label: 'Group Allotment', cls: 'bg-[#F5EDD6] text-[#8C6505]' },
};

export function RoomsAndRatesView({
  context,
  scope,
  canWrite,
  onDataMutated,
}: RoomsAndRatesViewProps) {
  const { t: tr, label } = useLocale();
  const [tab, setTab] = useState<'rack' | 'rates'>('rack');
  const [data, setData] = useState<RoomsRatesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<RackRoomItem | null>(null);
  const [saving, setSaving] = useState(false);

  // Room edit form state
  const [editOp, setEditOp] = useState<OperationalStatus>('VACANT');
  const [editHk, setEditHk] = useState<HousekeepingStatus>('CLEAN');
  const [editAvail, setEditAvail] = useState<AvailabilityStatus>('OPEN');
  const [editNotes, setEditNotes] = useState('');

  // Rate Plan form modal
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planForm, setPlanForm] = useState({
    propertyId: context.hierarchy.properties[0]?.id ?? '',
    roomTypeId: '',
    code: '',
    name: '',
    rateCategory: 'BAR' as RatePlan['rateCategory'],
    weekdayRate: 5800000,
    weekendRate: 6800000,
    peakRate: 8500000,
    packageInclusions: '',
    cancellationPolicy: 'Miễn phí hủy trước 24h',
  });

  // Seasonal Rule form modal
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    propertyId: context.hierarchy.properties[0]?.id ?? '',
    ratePlanId: '',
    name: '',
    seasonType: 'PEAK_SEASON' as SeasonalRule['seasonType'],
    startDate: '2026-12-20',
    endDate: '2027-01-05',
    multiplierPct: 125,
    overrideRate: '',
    priority: 1,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await maisonanApi.getRoomsAndRates(scope);
      setData(res);
      if (res.roomTypes.length > 0 && !planForm.roomTypeId) {
        setPlanForm((prev) => ({
          ...prev,
          propertyId: res.roomTypes[0].propertyId,
          roomTypeId: res.roomTypes[0].id,
        }));
      }
      if (res.ratePlans.length > 0 && !ruleForm.ratePlanId) {
        setRuleForm((prev) => ({
          ...prev,
          propertyId: res.ratePlans[0].propertyId,
          ratePlanId: res.ratePlans[0].id,
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phòng & giá.');
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);

  const openRoomModal = (room: RackRoomItem) => {
    setSelectedRoom(room);
    setEditOp(room.occupancyStatus);
    setEditHk(room.housekeepingStatus);
    setEditAvail(room.availabilityStatus);
    setEditNotes(room.notes ?? '');
    setError(null);
  };

  const handleSaveRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    setSaving(true);
    setError(null);
    try {
      await maisonanApi.updateRoomStatus(scope, selectedRoom.id, {
        occupancyStatus: editOp,
        housekeepingStatus: editHk,
        availabilityStatus: editAvail,
        notes: editNotes,
      });
      setSelectedRoom(null);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái phòng.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await maisonanApi.saveRatePlan(scope, {
        ...planForm,
        weekdayRate: Number(planForm.weekdayRate),
        weekendRate: Number(planForm.weekendRate),
        peakRate: Number(planForm.peakRate),
      });
      setShowPlanModal(false);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu Rate Plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRule = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await maisonanApi.saveSeasonalRule(scope, {
        ...ruleForm,
        multiplierPct: Number(ruleForm.multiplierPct),
        overrideRate: ruleForm.overrideRate ? Number(ruleForm.overrideRate) : undefined,
        priority: Number(ruleForm.priority),
      });
      setShowRuleModal(false);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu quy tắc mùa.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-center text-xs text-slate-500"><LocaleText vi={"Đang tải sơ đồ phòng..."} en={"Loading room rack…"} /></div>;
  }
  if (!data) return null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#14213D]">
            <LocaleText vi={"Sơ đồ Phòng & Giá"} en={"Rooms & Rates"} />
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            <LocaleText vi={"Xem tình trạng sử dụng, buồng phòng, tình trạng mở bán và giá theo mùa."} en={"View room availability, occupancy and cleaning status, and manage seasonal rates."} />
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1 text-xs">
          <button
            onClick={() => setTab('rack')}
            className={`px-3.5 py-1.5 rounded-md font-semibold flex items-center gap-1.5 transition-colors ${
              tab === 'rack'
                ? 'bg-[#14213D] text-white'
                : 'text-slate-600 hover:text-[#14213D]'
            }`}
          >
            <BedDouble className="w-3.5 h-3.5" />
            <LocaleText vi={"Sơ đồ phòng"} en={"Room rack"} />
          </button>
          <button
            onClick={() => setTab('rates')}
            className={`px-3.5 py-1.5 rounded-md font-semibold flex items-center gap-1.5 transition-colors ${
              tab === 'rates'
                ? 'bg-[#14213D] text-white'
                : 'text-slate-600 hover:text-[#14213D]'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <LocaleText vi={"Bảng giá và quy tắc theo mùa"} en={"Rate plans & seasonal pricing"} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: ROOM RACK */}
      {tab === 'rack' && (
        <div className="space-y-6">
          {/* Legend */}
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center gap-4 text-[11px]">
            <span className="font-bold text-[#14213D] uppercase tracking-wider">
              <LocaleText vi={"Trạng thái phòng"} en={"Room status"} />
            </span>
            <span className="text-slate-500">
              1. <strong><LocaleText vi={"Sử dụng phòng"} en={"Occupancy"} /></strong><LocaleText vi={" (Trống / Đang có khách / Bảo trì)"} en={" (Vacant / Occupied / Out of order)"} />
            </span>
            <span className="text-slate-500">
              2. <strong><LocaleText vi={"Buồng phòng"} en={"Housekeeping"} /></strong><LocaleText vi={" (Sạch / Chờ dọn / Đã nghiệm thu / Đang dọn)"} en={" (Clean / Dirty / Inspected / In progress)"} />
            </span>
            <span className="text-slate-500">
              3. <strong><LocaleText vi={"Mở bán"} en={"Availability"} /></strong><LocaleText vi={" (Đang mở / Đã khóa / Giữ cho đoàn)"} en={" (Open / Blocked / Group allotment)"} />
            </span>
          </div>

          {data.rack.map((prop) => (
            <div
              key={prop.id}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-[#B8860B]" />
                  <div>
                    <h2 className="text-base font-bold text-[#14213D]">{propertyDisplayName(prop.code, prop.name)}</h2>
                    <div className="text-xs text-slate-500">
                      {prop.code} · {prop.city}<LocaleText vi={" · Quy mô "} en={" · Capacity "} />{prop.totalRooms}<LocaleText vi={" phòng"} en={" rooms"} />
                    </div>
                  </div>
                </div>
              </div>

              {prop.buildings.map((bld) => (
                <div key={bld.id} className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Layers className="w-3.5 h-3.5 text-[#B8860B]" />
                    <span>{bld.name}</span>
                  </div>

                  <div className="space-y-3 pl-2 border-l-2 border-slate-100">
                    {bld.floors.map((flr) => (
                      <div key={flr.id} className="space-y-2">
                        <div className="text-xs font-semibold text-[#14213D]">
                          {flr.name} {flr.wing ? `(${flr.wing})` : ''}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                          {flr.rooms.map((room) => {
                            const avail = AVAIL_STYLES[room.availabilityStatus];
                            return (
                              <button
                                key={room.id}
                                type="button"
                                onClick={() => openRoomModal(room)}
                                className="maisonan-surface min-w-0 space-y-2.5 p-3 text-left transition-colors hover:border-maisonan-gold"
                              >
                                <HospitalityPhoto image={roomImage(room.roomTypeId, room.roomTypeName, room.roomCategory)}
                                  className="aspect-[16/9] w-full rounded-lg" />
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="text-sm font-extrabold text-[#14213D] tabular-nums flex items-center gap-1.5">
                                      <span>#{room.roomNumber}</span>
                                      {room.activeBlock && (
                                        <Lock className="w-3.5 h-3.5 text-rose-600" />
                                      )}
                                    </div>
                                    <div className="text-[11px] text-slate-600">
                                      {room.roomTypeName}
                                    </div>
                                  </div>
                                  <span className="text-[11px] font-bold text-[#14213D] tabular-nums">
                                    {(room.currentRate / 1_000_000).toFixed(1)}tr
                                  </span>
                                </div>

                                {/* 3 Separated Status Badges */}
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="text-slate-400">{tr('Trạng thái sử dụng', 'Occupancy')}</span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full font-bold border ${
                                        OP_STYLES[room.occupancyStatus]
                                      }`}
                                    >
                                      {label(room.occupancyStatus)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="text-slate-400">{tr('Buồng phòng', 'Housekeeping')}</span>
                                    <span
                                      className={`maisonan-badge px-2 py-0.5 rounded font-semibold ${
                                        HK_STYLES[room.housekeepingStatus]
                                      }`}
                                    >
                                      {label(room.housekeepingStatus)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="text-slate-400">{tr('Tình trạng mở bán', 'Availability')}</span>
                                    <span className={`maisonan-badge px-2 py-0.5 rounded font-semibold ${avail.cls}`}>
                                      {label(room.availabilityStatus)}
                                    </span>
                                  </div>
                                </div>

                                {(room.guestName || room.notes) && (
                                  <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-600 truncate">
                                    {room.guestName ? `Khách: ${room.guestName}` : room.notes}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: RATE PLANS & SEASONAL RULES */}
      {tab === 'rates' && (
        <div className="space-y-6">
          {/* Rate Plans Table */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#14213D]">
                  <LocaleText vi={"Bảng giá và gói dịch vụ"} en={"Rate plans & packages"} />
                </h2>
                <p className="text-xs text-slate-500">
                  <LocaleText vi={"Phân tách giá ngày thường, cuối tuần, mùa cao điểm và chính sách hủy phòng"} en={"Set weekday, weekend and peak rates, and cancellation policies."} />
                </p>
              </div>
              {canWrite && (
                <button
                  onClick={() => setShowPlanModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white text-xs font-semibold hover:bg-[#1E2F54] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <LocaleText vi={"Thêm bảng giá"} en={"Add rate plan"} />
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3"><LocaleText vi={"Mã / Tên gói"} en={"Code / Plan name"} /></th>
                    <th className="py-2.5 px-3"><LocaleText vi={"Cơ sở · Hạng phòng"} en={"Property · Room type"} /></th>
                    <th className="py-2.5 px-3 text-right"><LocaleText vi={"Ngày thường"} en={"Weekdays"} /></th>
                    <th className="py-2.5 px-3 text-right"><LocaleText vi={"Cuối tuần"} en={"Weekends"} /></th>
                    <th className="py-2.5 px-3 text-right"><LocaleText vi={"Cao điểm"} en={"Peak dates"} /></th>
                    <th className="py-2.5 pl-3"><LocaleText vi={"Gói dịch vụ & Hủy phòng"} en={"Inclusions & cancellation"} /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.ratePlans.map((rp) => (
                    <tr key={rp.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-[#14213D]">{rp.code}</div>
                        <div className="text-slate-600">{rp.name}</div>
                        <span className="inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F5EDD6] text-[#8C6505]">
                          {rp.rateCategory}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#1E293B]">{rp.propertyName}</div>
                        <div className="text-slate-500">{rp.roomTypeName}</div>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold tabular-nums">
                        {formatVndFull(rp.weekdayRate)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[#B8860B] tabular-nums">
                        {formatVndFull(rp.weekendRate)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-rose-700 tabular-nums">
                        {formatVndFull(rp.peakRate)}
                      </td>
                      <td className="py-3 pl-3 max-w-[260px]">
                        <div className="text-[#1E293B]">{rp.packageInclusions || '—'}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {rp.cancellationPolicy}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Seasonal Rules */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#14213D] flex items-center gap-2">
                  <CalendarRange className="w-4 h-4 text-[#B8860B]" />
                  <LocaleText vi={"Quy tắc điều chỉnh giá theo mùa"} en={"Seasonal pricing rules"} />
                </h2>
                <p className="text-xs text-slate-500">
                  <LocaleText vi={"Tự động áp dụng khi khách đặt phòng trong khung ngày cao điểm hoặc lễ hội"} en={"Applies automatically to bookings for the selected dates."} />
                </p>
              </div>
              {canWrite && (
                <button
                  onClick={() => setShowRuleModal(true)}
                  className="px-3 py-1.5 rounded-lg border border-[#14213D] text-[#14213D] text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <LocaleText vi={"Thêm quy tắc theo mùa"} en={"Add seasonal rule"} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.seasonalRules.map((sr) => (
                <div
                  key={sr.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#14213D] text-white">
                      {sr.seasonType}
                    </span>
                    <span className="font-bold text-[#B8860B] tabular-nums">
                      <LocaleText vi={"Hệ số "} en={"Multiplier "} />{sr.multiplierPct}%
                    </span>
                  </div>
                  <div className="font-bold text-[#14213D] text-sm">{sr.name}</div>
                  <div className="text-slate-600">
                    {sr.propertyName} · {sr.ratePlanName}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    <LocaleText vi={"Hiệu lực: "} en={"Effective: "} />{sr.startDate} → {sr.endDate}<LocaleText vi={" (Ưu tiên #"} en={" (Priority #"} />{sr.priority})
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Room Status Edit Modal */}
      {selectedRoom && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveRoom}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#14213D]">
                  <LocaleText vi={"Cập nhật 3 trạng thái · Phòng #"} en={"Update status · Room #"} />{selectedRoom.roomNumber}
                </h3>
                <p className="text-xs text-slate-500">{selectedRoom.roomTypeName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  <LocaleText vi={"1. Tình trạng sử dụng"} en={"1. Occupancy"} />
                </label>
                <select
                  value={editOp}
                  onChange={(e) => setEditOp(e.target.value as OperationalStatus)}
                  disabled={!canWrite}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="VACANT">{label('VACANT')}</option>
                  <option value="OCCUPIED">{tr('Đang có khách (chỉ qua nhận phòng)', 'Occupied (via check-in)')}</option>
                  <option value="OUT_OF_ORDER">{label('OUT_OF_ORDER')}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  <LocaleText vi={"2. Tình trạng buồng phòng"} en={"2. Housekeeping"} />
                </label>
                <select
                  value={editHk}
                  onChange={(e) => setEditHk(e.target.value as HousekeepingStatus)}
                  disabled={!canWrite}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="CLEAN">{label('CLEAN')}</option>
                  <option value="DIRTY">{label('DIRTY')}</option>
                  <option value="INSPECTED">{label('INSPECTED')}</option>
                  <option value="IN_PROGRESS">{label('IN_PROGRESS')}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  <LocaleText vi={"3. Tình trạng mở bán"} en={"3. Availability"} />
                </label>
                <select
                  value={editAvail}
                  onChange={(e) => setEditAvail(e.target.value as AvailabilityStatus)}
                  disabled={!canWrite}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="OPEN">{label('OPEN')}</option>
                  <option value="BLOCKED">{label('BLOCKED')}</option>
                  <option value="GROUP_ALLOTMENT">{label('GROUP_ALLOTMENT')}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1"><LocaleText vi={"Ghi chú"} en={"Notes"} /></label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  disabled={!canWrite}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
              >
                <LocaleText vi={"Đóng"} en={"Close"} />
              </button>
              {canWrite && (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold hover:bg-[#1E2F54] inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {saving ? tr('Đang lưu...', 'Saving…') : tr('Lưu thay đổi', 'Save changes')}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* New Rate Plan Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSavePlan}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-5 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#14213D]"><LocaleText vi={"Tạo bảng giá hoặc gói dịch vụ"} en={"New rate plan or package"} /></h3>
              <button type="button" onClick={() => setShowPlanModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Cơ sở"} en={"Property"} /></label>
                <select
                  value={planForm.propertyId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const firstRt = data.roomTypes.find((rt) => rt.propertyId === pid);
                    setPlanForm((p) => ({
                      ...p,
                      propertyId: pid,
                      roomTypeId: firstRt?.id ?? '',
                    }));
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  {context.hierarchy.properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Hạng phòng"} en={"Room type"} /></label>
                <select
                  value={planForm.roomTypeId}
                  onChange={(e) => setPlanForm((p) => ({ ...p, roomTypeId: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  {data.roomTypes
                    .filter((rt) => rt.propertyId === planForm.propertyId)
                    .map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Mã bảng giá"} en={"Rate plan code"} /></label>
                <input
                  required
                  value={planForm.code}
                  onChange={(e) => setPlanForm((p) => ({ ...p, code: e.target.value }))}
                  placeholder="VD: LUX-WINTER-26"
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Loại giá"} en={"Rate type"} /></label>
                <select
                  value={planForm.rateCategory}
                  onChange={(e) =>
                    setPlanForm((p) => ({
                      ...p,
                      rateCategory: e.target.value as RatePlan['rateCategory'],
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value="BAR">{label('BAR')}</option>
                  <option value="WEEKEND">{label('WEEKEND')}</option>
                  <option value="SEASONAL">{label('SEASONAL')}</option>
                  <option value="PACKAGE">{label('PACKAGE')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Tên bảng giá"} en={"Rate plan name"} /></label>
              <input
                required
                value={planForm.name}
                onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="VD: Winter Heritage Retreat Package"
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Ngày thường (₫)"} en={"Weekday rate (VND)"} /></label>
                <input
                  type="number"
                  required
                  min={100000}
                  value={planForm.weekdayRate}
                  onChange={(e) =>
                    setPlanForm((p) => ({ ...p, weekdayRate: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Cuối tuần (₫)"} en={"Weekend rate (VND)"} /></label>
                <input
                  type="number"
                  required
                  min={100000}
                  value={planForm.weekendRate}
                  onChange={(e) =>
                    setPlanForm((p) => ({ ...p, weekendRate: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Cao điểm (₫)"} en={"Peak rate (VND)"} /></label>
                <input
                  type="number"
                  required
                  min={100000}
                  value={planForm.peakRate}
                  onChange={(e) =>
                    setPlanForm((p) => ({ ...p, peakRate: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Dịch vụ đi kèm"} en={"Package inclusions"} /></label>
              <input
                value={planForm.packageInclusions}
                onChange={(e) =>
                  setPlanForm((p) => ({ ...p, packageInclusions: e.target.value }))
                }
                placeholder="VD: Ăn sáng, Spa 60p, Đưa đón sân bay"
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Chính sách hủy phòng"} en={"Cancellation policy"} /></label>
              <input
                required
                value={planForm.cancellationPolicy}
                onChange={(e) =>
                  setPlanForm((p) => ({ ...p, cancellationPolicy: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Hủy"} en={"Cancel"} />
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#14213D] text-white font-semibold"
              >
                {saving ? tr('Đang lưu...', 'Saving…') : tr('Lưu Rate Plan', 'Save rate plan')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Seasonal Rule Modal */}
      {showRuleModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveRule}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#14213D] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#B8860B]" />
                <LocaleText vi={"Thêm quy tắc giá theo mùa"} en={"Add seasonal pricing rule"} />
              </h3>
              <button type="button" onClick={() => setShowRuleModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Áp dụng cho bảng giá"} en={"Rate plan"} /></label>
              <select
                value={ruleForm.ratePlanId}
                onChange={(e) => {
                  const rp = data.ratePlans.find((item) => item.id === e.target.value);
                  setRuleForm((prev) => ({
                    ...prev,
                    ratePlanId: e.target.value,
                    propertyId: rp?.propertyId ?? prev.propertyId,
                  }));
                }}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              >
                {data.ratePlans.map((rp) => (
                  <option key={rp.id} value={rp.id}>
                    {rp.code} · {rp.name} ({rp.propertyName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Tên quy tắc"} en={"Rule name"} /></label>
              <input
                required
                value={ruleForm.name}
                onChange={(e) => setRuleForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="VD: Tết Nguyên Đán 2027"
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Loại mùa"} en={"Season type"} /></label>
                <select
                  value={ruleForm.seasonType}
                  onChange={(e) =>
                    setRuleForm((p) => ({
                      ...p,
                      seasonType: e.target.value as SeasonalRule['seasonType'],
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value="PEAK_SEASON">{label('PEAK_SEASON')}</option>
                  <option value="HOLIDAY">{label('HOLIDAY')}</option>
                  <option value="WEEKEND">{label('WEEKEND')}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Hệ số (%)"} en={"Multiplier (%)"} /></label>
                <input
                  type="number"
                  required
                  min={50}
                  max={300}
                  value={ruleForm.multiplierPct}
                  onChange={(e) =>
                    setRuleForm((p) => ({ ...p, multiplierPct: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Từ ngày"} en={"From date"} /></label>
                <input
                  type="date"
                  required
                  value={ruleForm.startDate}
                  onChange={(e) => setRuleForm((p) => ({ ...p, startDate: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Đến ngày"} en={"To date"} /></label>
                <input
                  type="date"
                  required
                  value={ruleForm.endDate}
                  onChange={(e) => setRuleForm((p) => ({ ...p, endDate: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRuleModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Hủy"} en={"Cancel"} />
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#14213D] text-white font-semibold"
              >
                {saving ? tr('Đang lưu...', 'Saving…') : tr('Lưu quy tắc', 'Save rule')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
