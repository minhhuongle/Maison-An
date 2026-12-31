import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Coffee,
  CreditCard,
  FileCheck2,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  Receipt,
  RotateCcw,
  X,
} from 'lucide-react';
import { useLocale, LocaleText } from '../../config/language';
import { loyaltyLabel } from '../../data/loyaltyLabels';
import { FrontDeskPulse } from '../business/PulseView';
import { FrontDeskCare } from './FrontDeskCare';
import { maisonanApi } from '../../services/api';
import {
  Folio,
  FolioItem,
  FrontDeskWorkspacePayload,
  GuestDocument,
  InHouseStay,
  PaymentRecord,
  ReservationItem,
  ReservationRoomItem,
  ScopeParams,
} from '../../types/maisonan';
import { formatShortTime, formatVndFull } from '../../utils/formatters';

interface FrontDeskViewProps {
  scope: ScopeParams;
  canWrite: boolean;
  onDataMutated: () => Promise<void>;
  onOpenExperiences: () => void;
}

export function FrontDeskView({
  scope,
  canWrite,
  onDataMutated,
  onOpenExperiences,
}: FrontDeskViewProps) {
  const { t: tr, label } = useLocale();
  const [tab, setTab] = useState<'arrivals' | 'inhouse' | 'departures'>('arrivals');
  const [data, setData] = useState<FrontDeskWorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refundNotice, setRefundNotice] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Check-in Modal
  const [checkInTarget, setCheckInTarget] = useState<{
    reservation: ReservationItem;
    resRoom: ReservationRoomItem;
  } | null>(null);
  const [ciForm, setCiForm] = useState({
    roomId: '',
    documentType: 'CCCD' as GuestDocument['documentType'],
    documentNumber: '',
    issuingCountry: 'Việt Nam',
    expiryDate: '2032-01-01',
    depositAmount: 0,
    depositMethod: 'CARD' as PaymentRecord['method'],
  });

  // Folio & Check-out Modal
  const [activeStay, setActiveStay] = useState<InHouseStay | null>(null);
  const [activeFolio, setActiveFolio] = useState<Folio | null>(null);
  const [chargeForm, setChargeForm] = useState({
    category: 'FNB' as FolioItem['category'],
    description: '',
    quantity: 1,
    unitPrice: 500000,
  });
  const [payForm, setPayForm] = useState({
    amount: 0,
    method: 'CARD' as PaymentRecord['method'],
    referenceNo: '',
  });
  const [refundForm, setRefundForm] = useState({
    amount: 0,
    method: 'CARD' as PaymentRecord['method'],
    reason: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await maisonanApi.getFrontDeskWorkspace(scope);
      setData(res);
      if (activeStay) {
        const refreshed = res.inHouse.find((s) => s.id === activeStay.id);
        if (refreshed) {
          setActiveStay(refreshed);
          setActiveFolio(refreshed.folio ?? null);
          setPayForm((p) => ({
            ...p,
            amount: Math.max(0, refreshed.folio?.balance ?? 0),
          }));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu Lễ tân.');
    } finally {
      setLoading(false);
    }
  }, [scope, activeStay?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCheckIn = (reservation: ReservationItem, resRoom: ReservationRoomItem) => {
    if (!data) return;
    const cleanCandidates = data.readyRooms.filter(
      (r) =>
        r.propertyId === reservation.propertyId &&
        (r.housekeepingStatus === 'CLEAN' || r.housekeepingStatus === 'INSPECTED')
    );
    const preferred =
      cleanCandidates.find((r) => r.id === resRoom.roomId) ||
      cleanCandidates.find((r) => r.roomTypeId === resRoom.roomTypeId) ||
      cleanCandidates[0];

    setCiForm({
      roomId: preferred?.id ?? '',
      documentType: 'CCCD',
      documentNumber: '',
      issuingCountry: 'Việt Nam',
      expiryDate: '2032-01-01',
      depositAmount: 0,
      depositMethod: 'CARD',
    });
    setCheckInTarget({ reservation, resRoom });
    setError(null);
  };

  const handleConfirmCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!checkInTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await maisonanApi.checkInGuest(scope, {
        reservationId: checkInTarget.reservation.id,
        reservationRoomId: checkInTarget.resRoom.id,
        roomId: ciForm.roomId,
        documentType: ciForm.documentType,
        documentNumber: ciForm.documentNumber,
        issuingCountry: ciForm.issuingCountry,
        expiryDate: ciForm.expiryDate,
        depositAmount: Number(ciForm.depositAmount) || 0,
        depositMethod: ciForm.depositMethod,
      });
      setCheckInTarget(null);
      setToast(`Check-in thành công · Khởi tạo ${res.folio.folioNumber}`);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi thực hiện Check-in.');
    } finally {
      setBusy(false);
    }
  };

  const openFolioModal = (stay: InHouseStay) => {
    setActiveStay(stay);
    setActiveFolio(stay.folio ?? null);
    setPayForm({
      amount: Math.max(0, stay.folio?.balance ?? 0),
      method: 'CARD',
      referenceNo: '',
    });
    setRefundForm({ amount: 0, method: 'CARD', reason: '' });
    setError(null);
  };

  const handlePostCharge = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeFolio) return;
    setBusy(true);
    setError(null);
    try {
      const { folio } = await maisonanApi.postFolioCharge(scope, activeFolio.id, {
        ...chargeForm,
        quantity: Number(chargeForm.quantity),
        unitPrice: Number(chargeForm.unitPrice),
      });
      setActiveFolio(folio);
      setPayForm((p) => ({ ...p, amount: Math.max(0, folio.balance) }));
      setChargeForm((c) => ({ ...c, description: '' }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm chi phí.');
    } finally {
      setBusy(false);
    }
  };

  const handlePostPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeFolio) return;
    setBusy(true);
    setError(null);
    try {
      const { folio } = await maisonanApi.postFolioPayment(scope, activeFolio.id, {
        amount: Number(payForm.amount),
        method: payForm.method,
        referenceNo: payForm.referenceNo || undefined,
      });
      setActiveFolio(folio);
      setPayForm((p) => ({ ...p, amount: Math.max(0, folio.balance), referenceNo: '' }));
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ghi nhận thanh toán.');
    } finally {
      setBusy(false);
    }
  };

  const handlePostRefund = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeFolio) return;
    setBusy(true);
    setError(null);
    try {
      setRefundNotice(false);
      const { folio, pendingApproval } = await maisonanApi.postFolioRefund(scope, activeFolio.id, {
        amount: Number(refundForm.amount),
        method: refundForm.method,
        reason: refundForm.reason,
      });
      setActiveFolio(folio);
      setRefundForm({ amount: 0, method: 'CARD', reason: '' });
      setRefundNotice(pendingApproval);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thực hiện hoàn tiền.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOut = async () => {
    if (!activeStay) return;
    setBusy(true);
    setError(null);
    try {
      const result = await maisonanApi.checkOutStay(scope, activeStay.id);
      setActiveStay(null);
      setActiveFolio(null);
      setToast(
        `${tr("Đã trả phòng", "Checked out")} · ${activeStay.roomNumber} · ${result.generatedTask.assignedTo ? tr("Đã giao dọn cho", "Cleaning assigned to") + " " + result.generatedTask.assignedTo : tr("Phiếu dọn phòng đang chờ phân công", "Cleaning task awaiting assignment")}`
      );
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể Check-out.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-center text-xs text-slate-500"><LocaleText vi={"Đang tải quầy lễ tân..."} en={"Loading the front desk…"} /></div>;
  }
  if (!data) return null;

  const stayList = tab === 'inhouse' ? data.inHouse : data.departures;

  return (
    <div className="space-y-5">
      <FrontDeskPulse scope={scope} canWrite={canWrite} />
      <FrontDeskCare scope={scope} />
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-maisonan-line bg-white p-4">
        <div className="flex items-start gap-3">
          <Coffee className="mt-0.5 h-5 w-5 shrink-0 text-[#8A661A]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-[#14213D]"><LocaleText vi="Dịch vụ cho khách trong ngày" en="Day guest experiences" /></h2>
            <p className="mt-1 text-xs text-slate-600"><LocaleText
              vi="Đặt Trà chiều, vé hồ bơi hoặc Cabana. Xem chỗ trống, lịch sử và ghi nhận thanh toán dịch vụ."
              en="Book afternoon tea, pool day passes or cabanas. Check availability, review booking history and record payments." /></p>
          </div>
        </div>
        <button type="button" onClick={onOpenExperiences}
          className="rounded-lg border border-[#B8860B] px-3 py-2 text-xs font-semibold text-[#14213D] hover:bg-[#FAF6F0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A661A]">
          <LocaleText vi="Mở đặt dịch vụ trong ngày" en="Open day experience bookings" />
        </button>
      </section>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#14213D]">
            <LocaleText vi={"Lễ tân"} en={"Front Desk Operations"} />
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            <LocaleText vi={"Tiếp nhận khách, thu phí và bàn giao phòng cho buồng phòng sau khi khách trả phòng."} en={"Register arrivals, collect charges and complete departures with automatic cleaning tasks."} />
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1 text-xs">
          <button
            onClick={() => setTab('arrivals')}
            className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
              tab === 'arrivals' ? 'bg-[#14213D] text-white' : 'text-slate-600'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <LocaleText vi={"Khách đến hôm nay ("} en={"Today's arrivals ("} />{data.arrivals.length})
          </button>
          <button
            onClick={() => setTab('inhouse')}
            className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
              tab === 'inhouse' ? 'bg-[#14213D] text-white' : 'text-slate-600'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <LocaleText vi={"Khách đang lưu trú ("} en={"In-house ("} />{data.inHouse.length})
          </button>
          <button
            onClick={() => setTab('departures')}
            className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
              tab === 'departures' ? 'bg-[#14213D] text-white' : 'text-slate-600'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <LocaleText vi={"Khách trả phòng hôm nay ("} en={"Today's departures ("} />{data.departures.length})
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {toast}
          </span>
          <button onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {refundNotice && <p role="status" className="rounded-lg border border-maisonan-line bg-maisonan-canvas p-3 text-sm text-maisonan-navy">{tr('Yêu cầu hoàn tiền đã được chuyển cho kế toán phê duyệt.', 'The refund has been sent for accounting approval.')}</p>}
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

      {/* TAB 1: ARRIVALS TODAY */}
      {tab === 'arrivals' && (
        <div className="space-y-3">
          {data.arrivals.map((res) => (
            <div
              key={res.id}
              className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[#14213D] tabular-nums">
                      {res.confirmationCode}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-[#14213D]">
                      {res.propertyCode}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F5EDD6] text-[#8C6505]">
                      {loyaltyLabel(res.customerTier ?? 'MEMBER', tr)}
                    </span>
                  </div>
                  <div className="text-xs text-[#1E293B] mt-1">
                    <LocaleText vi={"Khách: "} en={"Guest: "} /><strong>{res.guestName}</strong><LocaleText vi={" · Lưu trú "} en={" · Stay "} />{res.checkInDate} →{' '}
                    {res.checkOutDate} ({res.nights}<LocaleText vi={" đêm)"} en={" nights)"} />
                  </div>
                </div>
                <div className="text-right text-xs tabular-nums">
                  <div className="font-bold text-[#14213D]">{formatVndFull(res.totalAmount)}</div>
                  <div className="text-slate-500"><LocaleText vi={"Đã cọc: "} en={"Deposit: "} />{formatVndFull(res.paidAmount)}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {res.rooms
                  .filter((rm) => rm.status === 'RESERVED')
                  .map((rm) => (
                    <div
                      key={rm.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#14213D]">
                          {rm.roomTypeName}{' '}
                          {rm.roomNumber ? `(#${rm.roomNumber})` : '(Chưa gán phòng)'}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {rm.ratePlanCode} · {formatVndFull(rm.nightlyRateSnapshot)}<LocaleText vi={"/đêm"} en={"/night"} />
                        </div>
                      </div>
                      {canWrite && (
                        <button
                          onClick={() => openCheckIn(res, rm)}
                          className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-semibold hover:bg-[#1E2F54] inline-flex items-center gap-1.5 shrink-0"
                        >
                          <LogIn className="w-3.5 h-3.5 text-[#F3D078]" />
                          <LocaleText vi={"Nhận phòng"} en={"Check in"} />
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          ))}
          {data.arrivals.length === 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-400">
              <LocaleText vi={"Tất cả khách dự kiến đến hôm nay đã nhận phòng."} en={"All expected arrivals have checked in."} />
            </div>
          )}
        </div>
      )}

      {/* TAB 2 & 3: IN-HOUSE & DEPARTURES */}
      {(tab === 'inhouse' || tab === 'departures') && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3"><LocaleText vi={"Phòng / Thẻ khóa"} en={"Room / Key card"} /></th>
                <th className="py-2.5 px-3"><LocaleText vi={"Khách lưu trú"} en={"Staying guest"} /></th>
                <th className="py-2.5 px-3">Folio</th>
                <th className="py-2.5 px-3 text-right"><LocaleText vi={"Tổng chi phí"} en={"Total charges"} /></th>
                <th className="py-2.5 px-3 text-right"><LocaleText vi={"Đã thanh toán"} en={"Paid"} /></th>
                <th className="py-2.5 px-3 text-right"><LocaleText vi={"Còn lại"} en={"Balance"} /></th>
                <th className="py-2.5 pl-3 text-right"><LocaleText vi={"Thao tác"} en={"Actions"} /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stayList.map((stay) => {
                const bal = stay.folio?.balance ?? 0;
                return (
                  <tr key={stay.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3">
                      <div className="font-extrabold text-[#14213D] tabular-nums">
                        {stay.propertyCode} · #{stay.roomNumber}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">{stay.keyCardCode}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#1E293B]">{stay.guestName}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        <LocaleText vi={"Trả phòng "} en={"Check-out: "} />{stay.checkOutDate} · {stay.confirmationCode}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono font-semibold text-[#14213D]">
                        {stay.folio?.folioNumber}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {stay.documents.length > 0
                          ? `${stay.documents[0].documentType}: ${stay.documents[0].documentNumber}`
                          : 'Đã xác minh hồ sơ'}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-medium">
                      {formatVndFull(stay.folio?.totalCharges ?? 0)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-emerald-700 font-medium">
                      {formatVndFull(
                        (stay.folio?.totalPayments ?? 0) - (stay.folio?.totalRefunds ?? 0)
                      )}
                    </td>
                    <td
                      className={`py-3 px-3 text-right tabular-nums font-bold ${
                        bal > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatVndFull(bal)}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        onClick={() => openFolioModal(stay)}
                        className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-semibold hover:bg-[#1E2F54] inline-flex items-center gap-1.5"
                      >
                        <Receipt className="w-3.5 h-3.5 text-[#F3D078]" />
                        <LocaleText vi={"Hồ sơ thanh toán & trả phòng"} en={"Folio & check-out"} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {stayList.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-400">
              <LocaleText vi={"Không có hồ sơ lưu trú nào trong mục này."} en={"There are no stays in this view."} />
            </div>
          )}
        </div>
      )}

      {/* CHECK-IN MODAL */}
      {checkInTarget && data && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleConfirmCheckIn}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-5 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-[#14213D]">
                  <LocaleText vi={"Nhận phòng cho khách · "} en={"Guest check-in · "} />{checkInTarget.reservation.confirmationCode}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {checkInTarget.reservation.guestName} · {checkInTarget.resRoom.roomTypeName}
                </p>
              </div>
              <button type="button" onClick={() => setCheckInTarget(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block font-semibold mb-1">
                <LocaleText vi={"Chọn phòng trống đã dọn hoặc nghiệm thu"} en={"Choose a clean or inspected vacant room"} />
              </label>
              <select
                required
                value={ciForm.roomId}
                onChange={(e) => setCiForm((p) => ({ ...p, roomId: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value=""><LocaleText vi={"-- Chọn phòng bàn giao --"} en={"Choose a room"} /></option>
                {data.readyRooms
                  .filter((r) => r.propertyId === checkInTarget.reservation.propertyId)
                  .map((r) => {
                    const isClean =
                      r.housekeepingStatus === 'CLEAN' || r.housekeepingStatus === 'INSPECTED';
                    return (
                      <option key={r.id} value={r.id} disabled={!isClean}>
                        <LocaleText vi={"Phòng #"} en={"Room #"} />{r.roomNumber} · {r.roomTypeName} · [{r.housekeepingStatus}]
                        {!isClean && ` (${tr('Chưa dọn xong', 'Cleaning not complete')})`}
                      </option>
                    );
                  })}
              </select>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3">
              <div className="font-bold text-[#14213D] flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-[#B8860B]" />
                <LocaleText vi={"Giấy tờ tùy thân"} en={"Identity documents"} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1"><LocaleText vi={"Loại giấy tờ"} en={"Document type"} /></label>
                  <select
                    value={ciForm.documentType}
                    onChange={(e) =>
                      setCiForm((p) => ({
                        ...p,
                        documentType: e.target.value as GuestDocument['documentType'],
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="CCCD"><LocaleText vi={"CCCD / CMND"} en={"Vietnamese ID card"} /></option>
                    <option value="PASSPORT"><LocaleText vi={"Hộ chiếu"} en={"Passport"} /></option>
                    <option value="VISA"><LocaleText vi={"Thị thực"} en={"Visa"} /></option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1"><LocaleText vi={"Số giấy tờ"} en={"Document number"} /></label>
                  <input
                    required
                    value={ciForm.documentNumber}
                    onChange={(e) =>
                      setCiForm((p) => ({ ...p, documentNumber: e.target.value }))
                    }
                    placeholder="VD: 079092001234"
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1"><LocaleText vi={"Quốc gia cấp"} en={"Issuing country"} /></label>
                  <input
                    required
                    value={ciForm.issuingCountry}
                    onChange={(e) =>
                      setCiForm((p) => ({ ...p, issuingCountry: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1"><LocaleText vi={"Ngày hết hạn"} en={"Expiration date"} /></label>
                  <input
                    type="date"
                    value={ciForm.expiryDate}
                    onChange={(e) => setCiForm((p) => ({ ...p, expiryDate: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Thu thêm tiền đặt cọc khi nhận phòng (₫)"} en={"Additional check-in deposit (VND)"} /></label>
                <input
                  type="number"
                  min={0}
                  value={ciForm.depositAmount}
                  onChange={(e) =>
                    setCiForm((p) => ({ ...p, depositAmount: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Phương thức"} en={"Method"} /></label>
                <select
                  value={ciForm.depositMethod}
                  onChange={(e) =>
                    setCiForm((p) => ({
                      ...p,
                      depositMethod: e.target.value as PaymentRecord['method'],
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value="CARD">{label('CARD')}</option>
                  <option value="CASH">{label('CASH')}</option>
                  <option value="BANK_TRANSFER">{label('BANK_TRANSFER')}</option>
                  <option value="QR_PAY">{label('QR_PAY')}</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCheckInTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Hủy"} en={"Cancel"} />
              </button>
              <button
                type="submit"
                disabled={busy || !ciForm.roomId}
                className="px-4 py-2 rounded-lg bg-[#14213D] text-white font-semibold disabled:opacity-40"
              >
                {busy ? tr('Đang xử lý...', 'Processing…') : tr('Xác nhận nhận phòng và tạo hồ sơ thanh toán', 'Confirm check-in and create folio')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FOLIO & CHECK-OUT MODAL */}
      {activeStay && activeFolio && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl p-5 space-y-4 shadow-2xl text-xs my-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#14213D]">
                    {activeFolio.folioNumber}<LocaleText vi={" · Phòng #"} en={" · Room #"} />{activeStay.roomNumber}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F5EDD6] text-[#8C6505]">
                    {label(activeFolio.status)}
                  </span>
                </div>
                <p className="text-slate-500 mt-0.5">
                  <LocaleText vi={"Khách: "} en={"Guest: "} /><strong>{activeStay.guestName}</strong><LocaleText vi={" · Thẻ khóa "} en={" · Key card "} />{activeStay.keyCardCode}
                </p>
              </div>
              <button onClick={() => setActiveStay(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* Balance Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 tabular-nums">
              <div>
                <div className="text-[11px] text-slate-500"><LocaleText vi={"Tổng chi phí"} en={"Total charges"} /></div>
                <div className="text-sm font-bold text-[#14213D]">
                  {formatVndFull(activeFolio.totalCharges)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500"><LocaleText vi={"Đã thu"} en={"Payments received"} /></div>
                <div className="text-sm font-bold text-emerald-700">
                  {formatVndFull(activeFolio.totalPayments)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500"><LocaleText vi={"Đã hoàn"} en={"Refunds"} /></div>
                <div className="text-sm font-bold text-amber-700">
                  {formatVndFull(activeFolio.totalRefunds)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500"><LocaleText vi={"Công nợ còn lại"} en={"Outstanding balance"} /></div>
                <div
                  className={`text-sm font-extrabold ${
                    activeFolio.balance > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {formatVndFull(activeFolio.balance)}
                </div>
              </div>
            </div>

            {/* Charges & Ledgers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="font-bold text-[#14213D]"><LocaleText vi={"Bảng kê chi phí"} en={"Itemized room folio"} /></div>
                <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">
                  {activeFolio.items.map((item) => (
                    <div key={item.id} className="py-1.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium text-[#1E293B]">{item.description}</div>
                        <div className="text-[10px] text-slate-400">
                          {label(item.category)} · {formatShortTime(item.postedAt)}
                        </div>
                      </div>
                      <div className="font-bold tabular-nums text-[#14213D] shrink-0">
                        {formatVndFull(item.amount)}
                      </div>
                    </div>
                  ))}
                </div>

                {canWrite && (
                  <form onSubmit={handlePostCharge} className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="font-semibold text-slate-600"><LocaleText vi={"Ghi thêm dịch vụ phát sinh"} en={"Add an incidental charge"} /></div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        value={chargeForm.category}
                        onChange={(e) =>
                          setChargeForm((p) => ({
                            ...p,
                            category: e.target.value as FolioItem['category'],
                          }))
                        }
                        className="px-2 py-1.5 rounded border border-slate-200"
                      >
                        <option value="FNB">F&B</option>
                        <option value="SPA">Spa</option>
                        <option value="MINIBAR">Minibar</option>
                        <option value="LAUNDRY"><LocaleText vi={"Giặt ủi"} en={"Laundry"} /></option>
                        <option value="TRANSPORT"><LocaleText vi={"Đưa đón"} en={"Transfers"} /></option>
                        <option value="MICE">MICE</option>
                      </select>
                      <input
                        required
                        value={chargeForm.description}
                        onChange={(e) =>
                          setChargeForm((p) => ({ ...p, description: e.target.value }))
                        }
                        placeholder="Tên dịch vụ..."
                        className="col-span-2 px-2 py-1.5 rounded border border-slate-200"
                      />
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={1}
                        value={chargeForm.quantity}
                        onChange={(e) =>
                          setChargeForm((p) => ({ ...p, quantity: Number(e.target.value) }))
                        }
                        className="w-16 px-2 py-1.5 rounded border border-slate-200 tabular-nums"
                      />
                      <input
                        type="number"
                        min={10000}
                        value={chargeForm.unitPrice}
                        onChange={(e) =>
                          setChargeForm((p) => ({ ...p, unitPrice: Number(e.target.value) }))
                        }
                        className="flex-1 px-2 py-1.5 rounded border border-slate-200 tabular-nums"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-2.5 py-1.5 rounded bg-slate-800 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /><LocaleText vi={" Thêm"} en={" Add"} />
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Payments & Refunds Ledger (Immutable, separated) */}
              <div className="border border-slate-200 rounded-xl p-3 space-y-3">
                <div>
                  <div className="font-bold text-[#14213D] mb-1">
                    <LocaleText vi={"Lịch sử thanh toán & hoàn tiền"} en={"Payment & refund history"} />
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {activeFolio.payments.map((p) => (
                      <div
                        key={p.id}
                        className="px-2 py-1 rounded bg-emerald-50/70 flex items-center justify-between text-[11px]"
                      >
                        <span>
                          <strong className="text-emerald-800">{tr('Khoản thu', 'Payment')}</strong> ({label(p.method)}) ·{' '}
                          {p.referenceNo}
                        </span>
                        <span className="font-bold text-emerald-700 tabular-nums">
                          {formatVndFull(p.amount)}
                        </span>
                      </div>
                    ))}
                    {activeFolio.refunds.map((r) => (
                      <div
                        key={r.id}
                        className="px-2 py-1 rounded bg-amber-50 flex items-center justify-between text-[11px]"
                      >
                        <span>
                          <strong className="text-amber-800">{tr('Khoản hoàn', 'Refund')}</strong> ({label(r.method)}) ·{' '}
                          {r.reason}
                        </span>
                        <span className="font-bold text-amber-800 tabular-nums">
                          -{formatVndFull(r.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {canWrite && (
                  <>
                    <form onSubmit={handlePostPayment} className="pt-2 border-t border-slate-100 space-y-1.5">
                      <div className="font-semibold text-emerald-800 flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5" /><LocaleText vi={" Thu tiền"} en={" Record payment"} />
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          required
                          min={1000}
                          value={payForm.amount}
                          onChange={(e) =>
                            setPayForm((p) => ({ ...p, amount: Number(e.target.value) }))
                          }
                          className="flex-1 px-2 py-1.5 rounded border border-slate-200 tabular-nums"
                        />
                        <select
                          value={payForm.method}
                          onChange={(e) =>
                            setPayForm((p) => ({
                              ...p,
                              method: e.target.value as PaymentRecord['method'],
                            }))
                          }
                          className="px-2 py-1.5 rounded border border-slate-200"
                        >
                          <option value="CARD">{label('CARD')}</option>
                          <option value="CASH">{label('CASH')}</option>
                          <option value="BANK_TRANSFER">{label('BANK_TRANSFER')}</option>
                          <option value="QR_PAY">{label('QR_PAY')}</option>
                        </select>
                        <button
                          type="submit"
                          disabled={busy}
                          className="px-3 py-1.5 rounded bg-emerald-700 text-white font-semibold"
                        >
                          <LocaleText vi={"Thu tiền"} en={"Record payment"} />
                        </button>
                      </div>
                    </form>

                    <form onSubmit={handlePostRefund} className="pt-2 border-t border-slate-100 space-y-1.5">
                      <div className="font-semibold text-amber-800 flex items-center gap-1">
                        <RotateCcw className="w-3.5 h-3.5" /><LocaleText vi={" Hoàn tiền"} en={" Refund"} />
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          required
                          min={1000}
                          value={refundForm.amount}
                          onChange={(e) =>
                            setRefundForm((p) => ({ ...p, amount: Number(e.target.value) }))
                          }
                          placeholder="Số tiền"
                          className="w-28 px-2 py-1.5 rounded border border-slate-200 tabular-nums"
                        />
                        <input
                          required
                          value={refundForm.reason}
                          onChange={(e) =>
                            setRefundForm((p) => ({ ...p, reason: e.target.value }))
                          }
                          placeholder="Lý do hoàn tiền..."
                          className="flex-1 px-2 py-1.5 rounded border border-slate-200"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="px-3 py-1.5 rounded bg-amber-600 text-white font-semibold"
                        >
                          <LocaleText vi={"Hoàn"} en={"Refund"} />
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[11px] text-slate-500">
                <LocaleText vi={"Sau khi khách trả phòng,"} en={"At check-out, room #"} />{activeStay.roomNumber}<LocaleText vi={" chuyển sang chờ dọn và có phiếu dọn tự động."} en={" will be marked dirty and get a cleaning task."} />
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveStay(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 font-semibold"
                >
                  <LocaleText vi={"Đóng"} en={"Close"} />
                </button>
                {canWrite && (
                  <button
                    type="button"
                    disabled={busy || activeFolio.balance > 0}
                    onClick={() => void handleCheckOut()}
                    title={
                      activeFolio.balance > 0
                        ? 'Cần thanh toán hết công nợ trước khi Check-out'
                        : 'Hoàn tất Check-out'
                    }
                    className="px-4 py-2 rounded-lg bg-[#14213D] text-white font-semibold hover:bg-[#1E2F54] disabled:opacity-40 inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5 text-[#F3D078]" />
                    <LocaleText vi={"Hoàn tất trả phòng"} en={"Complete check-out"} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
