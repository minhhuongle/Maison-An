import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  Lock,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { roomImage } from '../../data/hospitalityMedia';
import { HospitalityPhoto } from '../media/HospitalityPhoto';
import { useLocale, LocaleText } from '../../config/language';
import { loyaltyLabel } from '../../data/loyaltyLabels';
import { maisonanApi } from '../../services/api';
import {
  BookingChannel,
  ContextBootstrap,
  PaymentRecord,
  ReservationsWorkspacePayload,
  ScopeParams,
} from '../../types/maisonan';
import { formatVndFull } from '../../utils/formatters';

interface ReservationsViewProps {
  context: ContextBootstrap;
  scope: ScopeParams;
  canWrite: boolean;
  onDataMutated: () => Promise<void>;
}

export function ReservationsView({
  context,
  scope,
  canWrite,
  onDataMutated,
}: ReservationsViewProps) {
  const { t: tr, label } = useLocale();
  const [tab, setTab] = useState<'list' | 'allotments'>('list');
  const [data, setData] = useState<ReservationsWorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Modals
  const [showCreateRes, setShowCreateRes] = useState(false);
  const [showCreateAllot, setShowCreateAllot] = useState(false);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [modifyTarget, setModifyTarget] = useState<{
    id: string;
    code: string;
    checkInDate: string;
    checkOutDate: string;
  } | null>(null);

  // Create multi-room reservation state
  const [resForm, setResForm] = useState({
    propertyId: context.hierarchy.properties[0]?.id ?? '',
    reservationType: 'INDIVIDUAL' as 'INDIVIDUAL' | 'GROUP',
    allotmentId: '',
    guestName: '',
    guestPhone: '',
    guestEmail: '',
    preferredPaymentMethod: '' as '' | PaymentRecord['method'],
    billingBuyer: { name: '', taxId: '', address: '', email: '' },
    bookingChannel: 'DIRECT_WEB' as BookingChannel,
    checkInDate: '2026-12-08',
    checkOutDate: '2026-12-10',
    paidAmount: 0,
    specialRequests: '',
    rooms: [{ roomTypeId: '', ratePlanId: '', roomId: '' }],
  });

  // Create allotment state
  const [allotForm, setAllotForm] = useState({
    propertyId: context.hierarchy.properties[0]?.id ?? '',
    roomTypeId: '',
    groupCode: '',
    groupName: '',
    organization: '',
    allocatedRooms: 10,
    contractedRate: 5200000,
    startDate: '2026-12-10',
    endDate: '2026-12-14',
    cutoffDate: '2026-12-09',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await maisonanApi.getReservationsWorkspace(scope);
      setData(res);
      const defaultPropId =
        scope.propertyId ||
        res.roomTypes[0]?.propertyId ||
        context.hierarchy.properties[0]?.id ||
        '';
      const firstRt = res.roomTypes.find((rt) => rt.propertyId === defaultPropId);
      const firstRp = res.ratePlans.find(
        (rp) => rp.propertyId === defaultPropId && rp.roomTypeId === firstRt?.id
      );

      setResForm((prev) => ({
        ...prev,
        propertyId: defaultPropId,
        rooms:
          prev.rooms[0]?.roomTypeId
            ? prev.rooms
            : [{ roomTypeId: firstRt?.id ?? '', ratePlanId: firstRp?.id ?? '', roomId: '' }],
      }));
      setAllotForm((prev) => ({
        ...prev,
        propertyId: defaultPropId,
        roomTypeId: prev.roomTypeId || firstRt?.id || '',
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu đặt phòng.');
    } finally {
      setLoading(false);
    }
  }, [scope, context.hierarchy.properties]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateReservation = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.createReservation(scope, {
        ...resForm,
        allotmentId: resForm.allotmentId || undefined,
        preferredPaymentMethod: resForm.preferredPaymentMethod || undefined,
        paidAmount: Number(resForm.paidAmount) || 0,
        rooms: resForm.rooms.map((r) => ({
          roomTypeId: r.roomTypeId,
          ratePlanId: r.ratePlanId || undefined,
          roomId: r.roomId || undefined,
        })),
      });
      setShowCreateRes(false);
      setResForm((p) => ({ ...p, guestName: '', guestPhone: '', guestEmail: '', preferredPaymentMethod: '',
        billingBuyer: { name: '', taxId: '', address: '', email: '' }, paidAmount: 0 }));
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo đặt phòng.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTargetId) return;
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.updateReservationAction(scope, cancelTargetId, {
        action: 'CANCEL',
        reason: cancelReason,
      });
      setCancelTargetId(null);
      setCancelReason('');
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể hủy đặt phòng.');
    } finally {
      setBusy(false);
    }
  };

  const handleNoShow = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.updateReservationAction(scope, id, { action: 'NO_SHOW' });
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đánh dấu No-show.');
    } finally {
      setBusy(false);
    }
  };

  const handleModifyDates = async (e: FormEvent) => {
    e.preventDefault();
    if (!modifyTarget) return;
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.updateReservationAction(scope, modifyTarget.id, {
        action: 'MODIFY_DATES',
        checkInDate: modifyTarget.checkInDate,
        checkOutDate: modifyTarget.checkOutDate,
      });
      setModifyTarget(null);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đổi ngày.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAllotment = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.createGroupAllotment(scope, {
        ...allotForm,
        allocatedRooms: Number(allotForm.allocatedRooms),
        contractedRate: Number(allotForm.contractedRate),
      });
      setShowCreateAllot(false);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo Group Allotment.');
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseAllotment = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.releaseGroupAllotment(scope, id);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể giải phóng allotment.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-center text-xs text-slate-500"><LocaleText vi={"Đang tải danh sách đặt phòng..."} en={"Loading reservations…"} /></div>;
  }
  if (!data) return null;

  const propRoomTypes = data.roomTypes.filter((rt) => rt.propertyId === resForm.propertyId);
  const propRatePlans = data.ratePlans.filter((rp) => rp.propertyId === resForm.propertyId);
  const propAllotments = data.allotments.filter(
    (a) => a.propertyId === resForm.propertyId && a.status === 'ACTIVE'
  );
  const propAvailableRooms = data.availableRooms.filter(
    (rm) => rm.propertyId === resForm.propertyId
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#14213D]" aria-label={tr('Đặt phòng lẻ và đoàn', 'Individual and group reservations')}>
            <LocaleText vi={"Đặt phòng lẻ và đoàn"} en={"Individual & Group Reservations"} />
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            <LocaleText vi={"Một mã đặt chỗ có thể gồm nhiều phòng. Đơn giá được lưu tại thời điểm đặt."} en={"Book multiple rooms, retain the price agreed at booking and manage group room blocks."} />
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1 text-xs">
            <button
              onClick={() => setTab('list')}
              className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
                tab === 'list' ? 'bg-[#14213D] text-white' : 'text-slate-600'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <LocaleText vi={"Đặt phòng ("} en={"Reservations ("} />{data.reservations.length})
            </button>
            <button
              onClick={() => setTab('allotments')}
              className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
                tab === 'allotments' ? 'bg-[#14213D] text-white' : 'text-slate-600'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <LocaleText vi={"Quỹ phòng cho đoàn ("} en={"Group allotments ("} />{data.allotments.length})
            </button>
          </div>

          {canWrite && (
            <button
              onClick={() =>
                tab === 'list' ? setShowCreateRes(true) : setShowCreateAllot(true)
              }
              className="px-3.5 py-2 rounded-lg bg-[#B8860B] text-white text-xs font-semibold hover:bg-[#9c7109] inline-flex items-center gap-1.5 shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              {tab === 'list' ? tr('Tạo đặt phòng mới', 'Create a reservation') : tr('Tạo quỹ phòng đoàn', 'Create a group allotment')}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button onClick={() => setError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: RESERVATIONS LIST WITH MULTI-ROOM SNAPSHOTS */}
      {tab === 'list' && (
        <div className="space-y-3">
          {data.reservations.map((res) => (
            <div
              key={res.id}
              className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#14213D] tabular-nums">
                      {res.confirmationCode}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-[#14213D]">
                      {res.propertyCode} · {label(res.reservationType)}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        res.status === 'CONFIRMED'
                          ? 'bg-amber-50 text-[#8C6505] border border-amber-200'
                          : res.status === 'CHECKED_IN'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : res.status === 'CANCELLED' || res.status === 'NO_SHOW'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {label(res.status)}
                    </span>
                    <span className="text-[11px] text-slate-500">{res.bookingChannel}</span>
                  </div>
                  <div className="text-xs text-[#1E293B]">
                    <LocaleText vi={"Khách hàng: "} en={"Guest: "} /><strong>{res.guestName}</strong>{' '}
                    <span className="text-[#B8860B] font-semibold">({loyaltyLabel(res.customerTier ?? 'MEMBER', tr)})</span> ·{' '}
                    <span className="tabular-nums">
                      {res.checkInDate} → {res.checkOutDate} ({res.nights}<LocaleText vi={" đêm)"} en={" nights)"} />
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    <LocaleText vi={"Chính sách: "} en={"Policy: "} />{res.cancellationPolicy}
                    {res.cancellationReason ? ` · ${tr('Lý do', 'Reason')} · ${res.cancellationReason}` : ''}
                  </div>
                </div>

                <div className="text-right space-y-1.5">
                  <div className="text-sm font-extrabold text-[#14213D] tabular-nums">
                    {formatVndFull(res.totalAmount)}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    <LocaleText vi={"Đã cọc: "} en={"Deposit: "} />{formatVndFull(res.paidAmount)}
                  </div>

                  {canWrite && res.status === 'CONFIRMED' && (
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <button
                        onClick={() =>
                          setModifyTarget({
                            id: res.id,
                            code: res.confirmationCode,
                            checkInDate: res.checkInDate,
                            checkOutDate: res.checkOutDate,
                          })
                        }
                        className="px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                      >
                        <CalendarClock className="w-3 h-3" />
                        <LocaleText vi={"Đổi ngày"} en={"Change dates"} />
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => void handleNoShow(res.id)}
                        className="px-2 py-1 rounded border border-amber-200 text-[11px] font-semibold text-amber-800 hover:bg-amber-50"
                      >
                        <LocaleText vi={"Ghi nhận khách không đến"} en={"Mark no-show"} />
                      </button>
                      <button
                        onClick={() => setCancelTargetId(res.id)}
                        className="px-2 py-1 rounded border border-rose-200 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <LocaleText vi={"Hủy phòng"} en={"Cancel booking"} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Multi-room Snapshot Breakdown */}
              <div className="bg-slate-50 rounded-lg border border-slate-100 p-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <LocaleText vi={"Chi tiết "} en={"Details "} />{res.rooms.length}<LocaleText vi={" phòng và đơn giá đã chốt"} en={" rooms & booked rates"} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {res.rooms.map((rm) => (
                    <div
                      key={rm.id}
                      className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 rounded-lg border border-maisonan-line bg-white p-2 text-xs lg:grid-cols-[auto_minmax(0,1fr)_auto]"
                    >
                      <HospitalityPhoto image={roomImage(rm.roomTypeId, rm.roomTypeName)} className="h-12 w-[4.25rem] rounded-md sm:h-14 sm:w-20" />
                      <div className="min-w-0">
                        <div className="font-bold text-[#14213D]">
                          {rm.roomTypeName}{' '}
                          {rm.roomNumber ? (
                            <span className="text-[#B8860B]">#{rm.roomNumber}</span>
                          ) : (
                            <span className="text-slate-400 font-normal"><LocaleText vi={"(Chưa gán số phòng)"} en={"(Room not assigned)"} /></span>
                          )}
                        </div>
                        <div className="flex min-w-0 items-start gap-1 text-[11px] text-slate-600">
                          <Lock className="h-3 w-3 shrink-0 text-maisonan-gold" />
                          {rm.ratePlanCode}<LocaleText vi={" · Khóa giá lúc "} en={" · Rate captured at "} />{rm.rateSnapshotAt.slice(0, 10)}
                        </div>
                      </div>
                      <div className="col-start-2 text-left tabular-nums lg:col-auto lg:text-right">
                        <div className="font-bold text-[#14213D]">
                          {formatVndFull(rm.nightlyRateSnapshot)}<LocaleText vi={"/đêm"} en={"/night"} />
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500">{label(rm.status)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: GROUP ALLOTMENTS */}
      {tab === 'allotments' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.allotments.map((allot) => {
            const remaining =
              allot.remainingRooms ??
              Math.max(0, allot.allocatedRooms - allot.pickedUpRooms - allot.releasedRooms);
            const pct = Math.round((allot.pickedUpRooms / allot.allocatedRooms) * 100);
            return (
              <div
                key={allot.id}
                className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F5EDD6] text-[#8C6505]">
                      {allot.groupCode} · {allot.propertyCode}
                    </span>
                    <h3 className="text-sm font-bold text-[#14213D] mt-1">{allot.groupName}</h3>
                    <div className="text-slate-500">
                      <LocaleText vi={"Đơn vị: "} en={"Organization: "} />{allot.organization} · {allot.roomTypeName}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      allot.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {label(allot.status)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-2.5 rounded-lg border border-slate-100 tabular-nums">
                  <div>
                    <div className="font-extrabold text-[#14213D] text-sm">
                      {allot.allocatedRooms}
                    </div>
                    <div className="text-slate-400"><LocaleText vi={"Giữ quỹ"} en={"Held rooms"} /></div>
                  </div>
                  <div>
                    <div className="font-extrabold text-[#B8860B] text-sm">
                      {allot.pickedUpRooms}
                    </div>
                    <div className="text-slate-400"><LocaleText vi={"Đã nhận ("} en={"Picked up ("} />{pct}%)</div>
                  </div>
                  <div>
                    <div className="font-extrabold text-emerald-700 text-sm">{remaining}</div>
                    <div className="text-slate-400"><LocaleText vi={"Còn lại"} en={"Balance"} /></div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-slate-600 tabular-nums">
                  <span>
                    <LocaleText vi={"Giá hợp đồng: "} en={"Contracted rate: "} /><strong className="text-[#14213D]">{formatVndFull(allot.contractedRate)}</strong>
                  </span>
                  <span><LocaleText vi={"Hạn giữ phòng "} en={"Release deadline: "} />{allot.cutoffDate}</span>
                </div>

                {canWrite && allot.status === 'ACTIVE' && remaining > 0 && (
                  <button
                    disabled={busy}
                    onClick={() => void handleReleaseAllotment(allot.id)}
                    className="w-full py-2 rounded-lg border border-slate-200 hover:border-[#14213D] text-[#14213D] font-semibold"
                  >
                    <LocaleText vi={"Giải phóng "} en={"Release "} />{remaining}<LocaleText vi={" phòng chưa nhận về quỹ mở"} en={" unclaimed rooms back to availability"} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Multi-room Reservation Modal */}
      {showCreateRes && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <form
            onSubmit={handleCreateReservation}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl p-5 space-y-4 shadow-2xl text-xs my-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#14213D]">
                <LocaleText vi={"Tạo đặt phòng mới"} en={"Create a reservation"} />
              </h3>
              <button type="button" onClick={() => setShowCreateRes(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Cơ sở"} en={"Property"} /></label>
                <select
                  value={resForm.propertyId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const firstRt = data.roomTypes.find((rt) => rt.propertyId === pid);
                    const firstRp = data.ratePlans.find(
                      (rp) => rp.propertyId === pid && rp.roomTypeId === firstRt?.id
                    );
                    setResForm((p) => ({
                      ...p,
                      propertyId: pid,
                      allotmentId: '',
                      rooms: [{ roomTypeId: firstRt?.id ?? '', ratePlanId: firstRp?.id ?? '', roomId: '' }],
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
                <label className="block font-semibold mb-1"><LocaleText vi={"Loại đặt phòng"} en={"Booking type"} /></label>
                <select
                  value={resForm.reservationType}
                  onChange={(e) =>
                    setResForm((p) => ({
                      ...p,
                      reservationType: e.target.value as 'INDIVIDUAL' | 'GROUP',
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value="INDIVIDUAL"><LocaleText vi={"Khách lẻ"} en={"Individual"} /></option>
                  <option value="GROUP"><LocaleText vi={"Khách đoàn"} en={"Group"} /></option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Kênh đặt phòng"} en={"Booking channel"} /></label>
                <select
                  value={resForm.bookingChannel}
                  onChange={(e) =>
                    setResForm((p) => ({ ...p, bookingChannel: e.target.value as BookingChannel }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value="DIRECT_WEB">{label('DIRECT_WEB')}</option>
                  <option value="CORPORATE_MICE">{label('CORPORATE_MICE')}</option>
                  <option value="BOOKING_COM">{label('BOOKING_COM')}</option>
                  <option value="AGODA">{label('AGODA')}</option>
                  <option value="EXPEDIA">{label('EXPEDIA')}</option>
                  <option value="GDS_TA">{label('GDS_TA')}</option>
                </select>
              </div>
            </div>

            {propAllotments.length > 0 && (
              <div>
                <label className="block font-semibold mb-1">
                  <LocaleText vi={"Chọn quỹ phòng đoàn (tùy chọn)"} en={"Use a group allotment (optional)"} />
                </label>
                <select
                  value={resForm.allotmentId}
                  onChange={(e) => setResForm((p) => ({ ...p, allotmentId: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value=""><LocaleText vi={"Không dùng quỹ phòng đoàn"} en={"No group allotment"} /></option>
                  {propAllotments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.groupCode} · {a.groupName}<LocaleText vi={" (Còn "} en={" (Available "} />{a.remainingRooms}<LocaleText vi={" phòng @"} en={" rooms at"} />{' '}
                      {formatVndFull(a.contractedRate)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Tên khách / Trưởng đoàn"} en={"Guest / Group leader"} /></label>
                <input
                  required
                  value={resForm.guestName}
                  onChange={(e) => setResForm((p) => ({ ...p, guestName: e.target.value }))}
                  placeholder="VD: Nguyễn Thanh Tùng"
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Ngày nhận phòng"} en={"Check-in date"} /></label>
                <input
                  type="date"
                  required
                  value={resForm.checkInDate}
                  onChange={(e) => setResForm((p) => ({ ...p, checkInDate: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Ngày trả phòng"} en={"Check-out date"} /></label>
                <input
                  type="date"
                  required
                  value={resForm.checkOutDate}
                  onChange={(e) => setResForm((p) => ({ ...p, checkOutDate: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>

            {/* Multi-Room Rows */}
            <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#14213D]">
                  <LocaleText vi={"Danh sách phòng trong đặt chỗ ("} en={"Rooms in booking ("} />{resForm.rooms.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setResForm((p) => ({
                      ...p,
                      rooms: [
                        ...p.rooms,
                        {
                          roomTypeId: propRoomTypes[0]?.id ?? '',
                          ratePlanId: propRatePlans[0]?.id ?? '',
                          roomId: '',
                        },
                      ],
                    }))
                  }
                  className="text-[#B8860B] font-bold hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /><LocaleText vi={" Thêm phòng"} en={" Add a room"} />
                </button>
              </div>

              {resForm.rooms.map((rm, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={rm.roomTypeId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setResForm((p) => ({
                        ...p,
                        rooms: p.rooms.map((item, i) =>
                          i === idx ? { ...item, roomTypeId: val } : item
                        ),
                      }));
                    }}
                    className="col-span-4 px-2 py-1.5 rounded border border-slate-200 bg-white"
                  >
                    {propRoomTypes.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rm.ratePlanId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setResForm((p) => ({
                        ...p,
                        rooms: p.rooms.map((item, i) =>
                          i === idx ? { ...item, ratePlanId: val } : item
                        ),
                      }));
                    }}
                    className="col-span-4 px-2 py-1.5 rounded border border-slate-200 bg-white"
                  >
                    <option value=""><LocaleText vi={"Giá mặc định theo hạng"} en={"Default rate by room type"} /></option>
                    {propRatePlans.map((rp) => (
                      <option key={rp.id} value={rp.id}>
                        {rp.code} ({formatVndFull(rp.weekdayRate)})
                      </option>
                    ))}
                  </select>
                  <select
                    value={rm.roomId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setResForm((p) => ({
                        ...p,
                        rooms: p.rooms.map((item, i) =>
                          i === idx ? { ...item, roomId: val } : item
                        ),
                      }));
                    }}
                    className="col-span-3 px-2 py-1.5 rounded border border-slate-200 bg-white"
                  >
                    <option value=""><LocaleText vi={"Gán khi nhận phòng"} en={"Assign at check-in"} /></option>
                    {propAvailableRooms
                      .filter((ar) => ar.roomTypeId === rm.roomTypeId)
                      .map((ar) => (
                        <option key={ar.id} value={ar.id}>
                          #{ar.roomNumber} ({ar.housekeepingStatus})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={resForm.rooms.length === 1}
                    onClick={() =>
                      setResForm((p) => ({
                        ...p,
                        rooms: p.rooms.filter((_, i) => i !== idx),
                      }))
                    }
                    className="col-span-1 text-rose-500 disabled:opacity-30 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 grid gap-1 font-semibold sm:col-span-1">{tr('Phương thức thanh toán đăng ký', 'Registered payment method')}
                <select className="w-full rounded-lg border border-slate-200 px-2.5 py-2" value={resForm.preferredPaymentMethod}
                  onChange={(event) => setResForm((previous) => ({ ...previous, preferredPaymentMethod: event.target.value as typeof previous.preferredPaymentMethod }))}>
                  <option value="">{tr('Chưa đăng ký', 'Not registered')}</option>
                  {(['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAY'] as const).map((method) => <option key={method} value={method}>
                    {method === 'QR_PAY' ? tr('Chuyển khoản VietQR', 'VietQR transfer') : label(method)}</option>)}
                </select>
              </label>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Đặt cọc trước (₫)"} en={"Advance deposit (VND)"} /></label>
                <input
                  type="number"
                  min={0}
                  value={resForm.paidAmount}
                  onChange={(e) =>
                    setResForm((p) => ({ ...p, paidAmount: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Yêu cầu đặc biệt"} en={"Special requests"} /></label>
                <input
                  value={resForm.specialRequests}
                  onChange={(e) => setResForm((p) => ({ ...p, specialRequests: e.target.value }))}
                  placeholder="Đón sân bay, giường phụ..."
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <details className="rounded-lg border border-maisonan-line px-3 py-2">
              <summary className="cursor-pointer font-semibold">{tr('Thông tin xuất hóa đơn', 'Invoice profile')}</summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {([
                  ['name', tr('Họ tên / Tên công ty', 'Full name / company name'), 180], ['taxId', tr('Mã số thuế', 'Tax ID'), 40],
                  ['address', tr('Địa chỉ', 'Address'), 300], ['email', tr('Email nhận hóa đơn', 'Invoice email'), 150],
                ] as const).map(([key, title, maxLength]) => <label key={key} className="grid gap-1">
                  {title}<input className="rounded-lg border border-slate-200 px-2.5 py-2" type={key === 'email' ? 'email' : 'text'}
                    value={resForm.billingBuyer[key]} maxLength={maxLength}
                    onChange={(event) => setResForm((previous) => ({ ...previous, billingBuyer: { ...previous.billingBuyer, [key]: event.target.value } }))} />
                </label>)}
              </div>
            </details>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateRes(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Hủy"} en={"Cancel"} />
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#14213D] text-white font-semibold"
              >
                {busy ? tr('Đang tạo...', 'Creating…') : tr('Xác nhận đặt phòng và chốt giá', 'Confirm booking and lock the rate')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Group Allotment Modal */}
      {showCreateAllot && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreateAllotment}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-5 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#14213D]"><LocaleText vi={"Tạo quỹ phòng đoàn"} en={"Create a group allotment"} /></h3>
              <button type="button" onClick={() => setShowCreateAllot(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Cơ sở"} en={"Property"} /></label>
                <select
                  value={allotForm.propertyId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const firstRt = data.roomTypes.find((rt) => rt.propertyId === pid);
                    setAllotForm((p) => ({ ...p, propertyId: pid, roomTypeId: firstRt?.id ?? '' }));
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
                  value={allotForm.roomTypeId}
                  onChange={(e) => setAllotForm((p) => ({ ...p, roomTypeId: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  {data.roomTypes
                    .filter((rt) => rt.propertyId === allotForm.propertyId)
                    .map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Mã đoàn"} en={"Group code"} /></label>
                <input
                  required
                  value={allotForm.groupCode}
                  onChange={(e) => setAllotForm((p) => ({ ...p, groupCode: e.target.value }))}
                  placeholder="VD: GRP-MICE-09"
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Đơn vị / Công ty lữ hành"} en={"Organization / Travel agency"} /></label>
                <input
                  required
                  value={allotForm.organization}
                  onChange={(e) => setAllotForm((p) => ({ ...p, organization: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Tên đoàn / Sự kiện"} en={"Group / Event name"} /></label>
              <input
                required
                value={allotForm.groupName}
                onChange={(e) => setAllotForm((p) => ({ ...p, groupName: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Số phòng giữ"} en={"Number of rooms held"} /></label>
                <input
                  type="number"
                  required
                  min={1}
                  value={allotForm.allocatedRooms}
                  onChange={(e) =>
                    setAllotForm((p) => ({ ...p, allocatedRooms: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Giá hợp đồng (₫)"} en={"Contracted rate (VND)"} /></label>
                <input
                  type="number"
                  required
                  min={500000}
                  value={allotForm.contractedRate}
                  onChange={(e) =>
                    setAllotForm((p) => ({ ...p, contractedRate: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Hạn giữ phòng"} en={"Release deadline"} /></label>
                <input
                  type="date"
                  required
                  value={allotForm.cutoffDate}
                  onChange={(e) => setAllotForm((p) => ({ ...p, cutoffDate: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Từ ngày"} en={"From date"} /></label>
                <input
                  type="date"
                  required
                  value={allotForm.startDate}
                  onChange={(e) => setAllotForm((p) => ({ ...p, startDate: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Đến ngày"} en={"To date"} /></label>
                <input
                  type="date"
                  required
                  value={allotForm.endDate}
                  onChange={(e) => setAllotForm((p) => ({ ...p, endDate: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateAllot(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Hủy"} en={"Cancel"} />
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#14213D] text-white font-semibold"
              >
                <LocaleText vi={"Lưu quỹ phòng đoàn"} en={"Save allotment"} />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Modal */}
      {cancelTargetId && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCancelSubmit}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-[#14213D]"><LocaleText vi={"Xác nhận Hủy đặt phòng"} en={"Confirm booking cancellation"} /></h3>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Nhập lý do hủy để ghi nhật ký kiểm toán..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTargetId(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Đóng"} en={"Close"} />
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
              >
                <LocaleText vi={"Xác nhận hủy"} en={"Confirm cancellation"} />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modify Dates Modal */}
      {modifyTarget && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleModifyDates}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-[#14213D]">
              <LocaleText vi={"Đổi lịch lưu trú · "} en={"Reschedule stay · "} />{modifyTarget.code}
            </h3>
            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Ngày nhận phòng mới"} en={"New check-in date"} /></label>
              <input
                type="date"
                required
                value={modifyTarget.checkInDate}
                onChange={(e) =>
                  setModifyTarget((m) => (m ? { ...m, checkInDate: e.target.value } : null))
                }
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Ngày trả phòng mới"} en={"New check-out date"} /></label>
              <input
                type="date"
                required
                value={modifyTarget.checkOutDate}
                onChange={(e) =>
                  setModifyTarget((m) => (m ? { ...m, checkOutDate: e.target.value } : null))
                }
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModifyTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Đóng"} en={"Close"} />
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-1.5 rounded-lg bg-[#14213D] text-white font-semibold"
              >
                <LocaleText vi={"Cập nhật lịch"} en={"Update dates"} />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
