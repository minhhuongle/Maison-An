import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Plus,
  Sparkles,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import { useLocale, LocaleText } from '../../config/language';
import { maisonanApi } from '../../services/api';
import {
  ContextBootstrap,
  HousekeepingEngineeringPayload,
  HousekeepingTask,
  MaintenanceTicket,
  ScopeParams,
} from '../../types/maisonan';
import { formatShortTime } from '../../utils/formatters';

interface HousekeepingEngineeringViewProps {
  context: ContextBootstrap;
  scope: ScopeParams;
  canWrite: boolean;
  onDataMutated: () => Promise<void>;
}

export function HousekeepingEngineeringView({
  context,
  scope,
  canWrite,
  onDataMutated,
}: HousekeepingEngineeringViewProps) {
  const { t: tr, label } = useLocale();
  const [tab, setTab] = useState<'housekeeping' | 'engineering'>('housekeeping');
  const [shiftFilter, setShiftFilter] = useState<string>('ALL');
  const [data, setData] = useState<HousekeepingEngineeringPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showHkModal, setShowHkModal] = useState(false);
  const [hkForm, setHkForm] = useState({
    roomId: '',
    taskType: 'TURNOVER' as HousekeepingTask['taskType'],
    priority: 'HIGH' as HousekeepingTask['priority'],
    shift: 'MORNING' as HousekeepingTask['shift'],
    assignedTo: 'Nguyễn Thị Mai',
    notes: '',
  });

  const [showMtModal, setShowMtModal] = useState(false);
  const [mtForm, setMtForm] = useState({
    propertyId: context.hierarchy.properties[0]?.id ?? '',
    roomId: '',
    assetId: '',
    maintenanceType: 'CORRECTIVE' as MaintenanceTicket['maintenanceType'],
    category: 'HVAC' as MaintenanceTicket['category'],
    title: '',
    description: '',
    severity: 'HIGH' as MaintenanceTicket['severity'],
    assignedTo: 'Nguyễn Văn Thắng',
    requiresRoomBlock: true,
    scheduledDueAt: '2026-12-09',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await maisonanApi.getHousekeepingEngineering(scope);
      setData(res);
      if (res.rooms.length > 0 && !hkForm.roomId) {
        setHkForm((p) => ({ ...p, roomId: res.rooms[0].id }));
      }
      if (res.rooms.length > 0 && !mtForm.propertyId) {
        setMtForm((p) => ({ ...p, propertyId: res.rooms[0].propertyId }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu Buồng phòng & Kỹ thuật.');
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateTask = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.createHousekeepingTask(scope, hkForm);
      setShowHkModal(false);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo nhiệm vụ buồng phòng.');
    } finally {
      setBusy(false);
    }
  };

  const handleProgressTask = async (
    taskId: string,
    nextStatus: HousekeepingTask['status']
  ) => {
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.updateHousekeepingTask(scope, taskId, { status: nextStatus, expectedRevision: data?.tasks.find((task) => task.id === taskId)?.revision ?? 0 });
      await load();
      await onDataMutated();
    } catch (err) {
      await load();
      setError(err instanceof Error ? err.message : 'Không thể cập nhật nhiệm vụ.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssignTask = async (taskId: string, staffName: string) => {
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.updateHousekeepingTask(scope, taskId, { assignedTo: staffName, expectedRevision: data?.tasks.find((task) => task.id === taskId)?.revision ?? 0 });
      await load();
    } catch (err) {
      await load();
      setError(err instanceof Error ? err.message : 'Không thể phân công.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTicket = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.createMaintenanceTicket(scope, {
        ...mtForm,
        roomId: mtForm.roomId || undefined,
        assetId: mtForm.assetId || undefined,
      });
      setShowMtModal(false);
      setMtForm((p) => ({ ...p, title: '', description: '' }));
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo phiếu bảo trì.');
    } finally {
      setBusy(false);
    }
  };

  const handleProgressTicket = async (
    ticketId: string,
    nextStatus: MaintenanceTicket['status']
  ) => {
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.updateMaintenanceTicket(scope, ticketId, { status: nextStatus });
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật phiếu bảo trì.');
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseBlock = async (blockId: string) => {
    setBusy(true);
    setError(null);
    try {
      await maisonanApi.releaseRoomBlock(scope, blockId);
      await load();
      await onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể mở khóa phòng.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-center text-xs text-slate-500"><LocaleText vi={"Đang tải dữ liệu..."} en={"Loading data…"} /></div>;
  }
  if (!data) return null;

  const filteredTasks = data.tasks.filter(
    (t) => shiftFilter === 'ALL' || t.shift === shiftFilter
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#14213D]">
            {tr('Buồng phòng & Kỹ thuật', 'Housekeeping & Engineering')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            <LocaleText vi={"Phân công dọn phòng theo ca, nghiệm thu và theo dõi công việc bảo trì."} en={"Assign cleaning by shift, inspect rooms and manage maintenance and room blocks."} />
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1 text-xs">
            <button
              onClick={() => setTab('housekeeping')}
              className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
                tab === 'housekeeping' ? 'bg-[#14213D] text-white' : 'text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <LocaleText vi={"Buồng phòng ("} en={"Housekeeping ("} />{data.tasks.length})
            </button>
            <button
              onClick={() => setTab('engineering')}
              className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
                tab === 'engineering' ? 'bg-[#14213D] text-white' : 'text-slate-600'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <LocaleText vi={"Bảo trì & Tài sản ("} en={"Maintenance & Assets ("} />{data.tickets.length})
            </button>
          </div>

          {canWrite && (
            <button
              onClick={() =>
                tab === 'housekeeping' ? setShowHkModal(true) : setShowMtModal(true)
              }
              className="px-3.5 py-2 rounded-lg bg-[#B8860B] text-white text-xs font-semibold hover:bg-[#9c7109] inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {tab === 'housekeeping' ? 'Giao nhiệm vụ dọn phòng' : 'Báo hỏng / Bảo trì'}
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

      {/* TAB 1: HOUSEKEEPING DISPATCH & INSPECTION */}
      {tab === 'housekeeping' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-[#14213D]">
              <LocaleText vi={"Phiếu dọn phòng và nghiệm thu"} en={"Cleaning and inspection tasks"} />
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              {['ALL', 'MORNING', 'AFTERNOON', 'NIGHT'].map((sh) => (
                <button
                  key={sh}
                  onClick={() => setShiftFilter(sh)}
                  className={`px-2.5 py-1 rounded-md font-semibold border ${
                    shiftFilter === sh
                      ? 'bg-[#14213D] text-white border-[#14213D]'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {sh === 'ALL' ? tr('Tất cả ca', 'All shifts') : label(sh)}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3"><LocaleText vi={"Phòng"} en={"Room"} /></th>
                  <th className="py-2.5 px-3"><LocaleText vi={"Loại / Ưu tiên"} en={"Type / Priority"} /></th>
                  <th className="py-2.5 px-3"><LocaleText vi={"Ca trực"} en={"Shift"} /></th>
                  <th className="py-2.5 px-3"><LocaleText vi={"Nhân viên phụ trách"} en={"Assigned employee"} /></th>
                  <th className="py-2.5 px-3"><LocaleText vi={"Trạng thái"} en={"Status"} /></th>
                  <th className="py-2.5 pl-3 text-right"><LocaleText vi={"Nghiệp vụ"} en={"Actions"} /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.map((task) => (
                  <tr key={task.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3">
                      <div className="font-extrabold text-[#14213D] tabular-nums">
                        {task.propertyCode} · #{task.roomNumber}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatShortTime(task.scheduledAt)}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#1E293B]">{label(task.taskType)}</div>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          task.priority === 'URGENT' || task.priority === 'HIGH'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {label(task.priority)}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium">{label(task.shift)}</td>
                    <td className="py-3 px-3">
                      {canWrite && task.status !== 'INSPECTED' ? (
                        <select
                          value={task.assignedTo ?? ''}
                          onChange={(e) => void handleAssignTask(task.id, e.target.value)}
                          className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                        >
                          <option value=""><LocaleText vi={"Chưa phân công"} en={"Unassigned"} /></option>
                          <option value="Nguyễn Thị Mai">Nguyễn Thị Mai</option>
                          <option value="Trần Thu Hà">Trần Thu Hà</option>
                          <option value="Lê Văn Hùng">Lê Văn Hùng</option>
                          <option value="Phạm Thị Lan">Phạm Thị Lan</option>
                        </select>
                      ) : (
                        <span>{task.assignedTo ?? '—'}</span>
                      )}
                      {task.inspectedBy && (
                        <div className="text-[10px] text-emerald-700 mt-0.5">
                          <LocaleText vi={"Nghiệm thu: "} en={"Inspected by: "} />{task.inspectedBy}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          task.status === 'INSPECTED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : task.status === 'COMPLETED'
                            ? 'bg-teal-50 text-teal-700'
                            : task.status === 'IN_PROGRESS'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {label(task.status)}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {canWrite && (
                        <div className="inline-flex gap-1.5">
                          {task.status === 'PENDING' && (
                            <button
                              disabled={busy}
                              onClick={() => void handleProgressTask(task.id, 'IN_PROGRESS')}
                              className="px-2.5 py-1 rounded bg-amber-600 text-white font-semibold"
                            >
                              <LocaleText vi={"Bắt đầu dọn"} en={"Start cleaning"} />
                            </button>
                          )}
                          {(task.status === 'PENDING' || task.status === 'IN_PROGRESS') && (
                            <button
                              disabled={busy}
                              onClick={() => void handleProgressTask(task.id, 'COMPLETED')}
                              className="px-2.5 py-1 rounded bg-teal-700 text-white font-semibold"
                            >
                              <LocaleText vi={"Đã dọn sạch"} en={"Mark clean"} />
                            </button>
                          )}
                          {task.status === 'COMPLETED' && (
                            <button
                              disabled={busy}
                              onClick={() => void handleProgressTask(task.id, 'INSPECTED')}
                              className="px-2.5 py-1 rounded bg-[#14213D] text-white font-semibold inline-flex items-center gap-1"
                            >
                              <ClipboardCheck className="w-3 h-3 text-[#F3D078]" />
                              <LocaleText vi={"Nghiệm thu"} en={"Mark inspected"} />
                            </button>
                          )}
                          {task.status === 'INSPECTED' && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /><LocaleText vi={" Đạt chuẩn"} en={" Passed inspection"} />
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MAINTENANCE, ASSETS & ROOM BLOCKS */}
      {tab === 'engineering' && (
        <div className="space-y-5">
          {/* Active Room Blocks */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#14213D] flex items-center gap-2">
              <Lock className="w-4 h-4 text-rose-600" />
              <LocaleText vi={"Phòng đang khóa do bảo trì"} en={"Rooms blocked for maintenance"} />
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {data.roomBlocks
                .filter((b) => b.status === 'ACTIVE')
                .map((blk) => (
                  <div
                    key={blk.id}
                    className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/40 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-[#14213D]">
                        {blk.propertyCode}<LocaleText vi={" · Phòng #"} en={" · Room #"} />{blk.roomNumber} ({blk.blockReason})
                      </div>
                      <div className="text-slate-600 mt-0.5">{blk.notes}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                        {blk.startDate} → {blk.endDate}<LocaleText vi={" · Tạo bởi "} en={" · Created by "} />{blk.createdBy}
                      </div>
                    </div>
                    {canWrite && (
                      <button
                        disabled={busy}
                        onClick={() => void handleReleaseBlock(blk.id)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50 inline-flex items-center gap-1 shrink-0"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <LocaleText vi={"Mở khóa"} en={"Unblock"} />
                      </button>
                    )}
                  </div>
                ))}
              {data.roomBlocks.filter((b) => b.status === 'ACTIVE').length === 0 && (
                <div className="text-xs text-slate-400"><LocaleText vi={"Không có phòng nào đang bị khóa kỹ thuật."} en={"No rooms are blocked for maintenance."} /></div>
              )}
            </div>
          </div>

          {/* Maintenance Tickets */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#14213D]">
              <LocaleText vi={"Phiếu báo hỏng và bảo trì định kỳ"} en={"Repair and preventive maintenance tickets"} />
            </h2>
            <div className="space-y-2.5">
              {data.tickets.map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          t.severity === 'CRITICAL'
                            ? 'bg-rose-100 text-rose-700'
                            : t.severity === 'HIGH'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {t.severity}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#14213D]/8 text-[#14213D]">
                        {t.maintenanceType} · {t.category}
                      </span>
                      <span className="font-bold text-[#14213D]">
                        {t.propertyCode} {t.roomNumber ? `· Phòng #${t.roomNumber}` : ''}
                      </span>
                    </div>
                    <div className="font-bold text-[#1E293B] text-sm">{t.title}</div>
                    {t.description && <div className="text-slate-600">{t.description}</div>}
                    <div className="text-[11px] text-slate-400">
                      <LocaleText vi={"Phụ trách: "} en={"Assigned to: "} />{t.assignedTo || 'Chưa phân công'}<LocaleText vi={" · Hạn: "} en={" · Due: "} />{t.scheduledDueAt || '—'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[#14213D] font-bold text-[11px]">
                      {label(t.status)}
                    </span>
                    {canWrite && t.status !== 'RESOLVED' && (
                      <>
                        {t.status !== 'IN_PROGRESS' && (
                          <button
                            disabled={busy}
                            onClick={() => void handleProgressTicket(t.id, 'IN_PROGRESS')}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-semibold"
                          >
                            <LocaleText vi={"Xử lý"} en={"Start work"} />
                          </button>
                        )}
                        <button
                          disabled={busy}
                          onClick={() => void handleProgressTicket(t.id, 'RESOLVED')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold"
                        >
                          <LocaleText vi={"Hoàn tất & Mở phòng"} en={"Complete and reopen room"} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Room Asset Tracking */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#14213D]">
              <LocaleText vi={"Tài sản và lịch bảo trì"} en={"Assets and maintenance schedules"} />
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3"><LocaleText vi={"Mã tài sản"} en={"Asset ID"} /></th>
                    <th className="py-2 px-3"><LocaleText vi={"Thiết bị"} en={"Equipment"} /></th>
                    <th className="py-2 px-3"><LocaleText vi={"Phòng"} en={"Room"} /></th>
                    <th className="py-2 px-3"><LocaleText vi={"Tình trạng"} en={"Condition"} /></th>
                    <th className="py-2 px-3"><LocaleText vi={"Bảo trì gần nhất"} en={"Last serviced"} /></th>
                    <th className="py-2 pl-3 text-right"><LocaleText vi={"Kỳ bảo trì tới"} en={"Next service"} /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.assets.map((ast) => (
                    <tr key={ast.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#14213D]">
                        {ast.assetCode}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#1E293B]">{ast.name}</div>
                        <div className="text-[11px] text-slate-400">{ast.brandModel}</div>
                      </td>
                      <td className="py-2.5 px-3 font-semibold">
                        {ast.propertyCode} · #{ast.roomNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ast.status === 'OPERATIONAL'
                              ? 'bg-emerald-50 text-emerald-700'
                              : ast.status === 'FAULTY'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {label(ast.status)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">{ast.lastServicedAt}</td>
                      <td className="py-2.5 pl-3 text-right tabular-nums font-semibold text-[#B8860B]">
                        {ast.nextServiceDueAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Housekeeping Task Modal */}
      {showHkModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreateTask}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#14213D]"><LocaleText vi={"Giao nhiệm vụ Buồng phòng"} en={"Assign a housekeeping task"} /></h3>
              <button type="button" onClick={() => setShowHkModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Phòng"} en={"Room"} /></label>
              <select
                required
                value={hkForm.roomId}
                onChange={(e) => setHkForm((p) => ({ ...p, roomId: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              >
                {data.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.roomNumber} · {r.housekeepingStatus} ({r.occupancyStatus})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Loại"} en={"Type"} /></label>
                <select
                  value={hkForm.taskType}
                  onChange={(e) =>
                    setHkForm((p) => ({
                      ...p,
                      taskType: e.target.value as HousekeepingTask['taskType'],
                    }))
                  }
                  className="w-full px-2 py-2 rounded-lg border border-slate-200"
                >
                  <option value="TURNOVER">{label('TURNOVER')}</option>
                  <option value="STAYOVER">{label('STAYOVER')}</option>
                  <option value="DEEP_CLEAN">{label('DEEP_CLEAN')}</option>
                  <option value="INSPECTION">{label('INSPECTION')}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Ca trực"} en={"Shift"} /></label>
                <select
                  value={hkForm.shift}
                  onChange={(e) =>
                    setHkForm((p) => ({
                      ...p,
                      shift: e.target.value as HousekeepingTask['shift'],
                    }))
                  }
                  className="w-full px-2 py-2 rounded-lg border border-slate-200"
                >
                  <option value="MORNING">{label('MORNING')}</option>
                  <option value="AFTERNOON">{label('AFTERNOON')}</option>
                  <option value="NIGHT">{label('NIGHT')}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Ưu tiên"} en={"Priority"} /></label>
                <select
                  value={hkForm.priority}
                  onChange={(e) =>
                    setHkForm((p) => ({
                      ...p,
                      priority: e.target.value as HousekeepingTask['priority'],
                    }))
                  }
                  className="w-full px-2 py-2 rounded-lg border border-slate-200"
                >
                  <option value="NORMAL">{label('NORMAL')}</option>
                  <option value="HIGH">{label('HIGH')}</option>
                  <option value="URGENT">{label('URGENT')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Nhân viên thực hiện"} en={"Assigned employee"} /></label>
              <input
                value={hkForm.assignedTo}
                onChange={(e) => setHkForm((p) => ({ ...p, assignedTo: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Ghi chú"} en={"Notes"} /></label>
              <input
                value={hkForm.notes}
                onChange={(e) => setHkForm((p) => ({ ...p, notes: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowHkModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Hủy"} en={"Cancel"} />
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#14213D] text-white font-semibold"
              >
                <LocaleText vi={"Tạo nhiệm vụ"} en={"Create task"} />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Maintenance Ticket Modal */}
      {showMtModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreateTicket}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-5 space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#14213D]">
                <LocaleText vi={"Tạo Phiếu Báo hỏng / Bảo trì định kỳ"} en={"Create a maintenance ticket"} />
              </h3>
              <button type="button" onClick={() => setShowMtModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Cơ sở"} en={"Property"} /></label>
                <select
                  value={mtForm.propertyId}
                  onChange={(e) =>
                    setMtForm((p) => ({ ...p, propertyId: e.target.value, roomId: '', assetId: '' }))
                  }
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
                <label className="block font-semibold mb-1"><LocaleText vi={"Phòng liên quan"} en={"Related room"} /></label>
                <select
                  value={mtForm.roomId}
                  onChange={(e) => setMtForm((p) => ({ ...p, roomId: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value=""><LocaleText vi={"Khu vực chung"} en={"Common area"} /></option>
                  {data.rooms
                    .filter((r) => r.propertyId === mtForm.propertyId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        <LocaleText vi={"Phòng #"} en={"Room #"} />{r.roomNumber} ({r.occupancyStatus})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Loại bảo trì"} en={"Maintenance type"} /></label>
                <select
                  value={mtForm.maintenanceType}
                  onChange={(e) =>
                    setMtForm((p) => ({
                      ...p,
                      maintenanceType: e.target.value as MaintenanceTicket['maintenanceType'],
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value="CORRECTIVE"><LocaleText vi={"Sửa chữa"} en={"Corrective repair"} /></option>
                  <option value="PREVENTIVE"><LocaleText vi={"Bảo trì định kỳ"} en={"Preventive maintenance"} /></option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Mức độ"} en={"Severity"} /></label>
                <select
                  value={mtForm.severity}
                  onChange={(e) =>
                    setMtForm((p) => ({
                      ...p,
                      severity: e.target.value as MaintenanceTicket['severity'],
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                >
                  <option value="LOW">{label('LOW')}</option>
                  <option value="MEDIUM">{label('MEDIUM')}</option>
                  <option value="HIGH">{label('HIGH')}</option>
                  <option value="CRITICAL">{label('CRITICAL')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Tiêu đề sự cố / công việc"} en={"Issue or task"} /></label>
              <input
                required
                value={mtForm.title}
                onChange={(e) => setMtForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="VD: Rò rỉ đường ống nước nóng phòng tắm"
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1"><LocaleText vi={"Mô tả chi tiết"} en={"Description"} /></label>
              <textarea
                rows={2}
                value={mtForm.description}
                onChange={(e) => setMtForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Kỹ thuật viên"} en={"Technician"} /></label>
                <input
                  value={mtForm.assignedTo}
                  onChange={(e) => setMtForm((p) => ({ ...p, assignedTo: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1"><LocaleText vi={"Hạn hoàn tất"} en={"Due date"} /></label>
                <input
                  type="date"
                  value={mtForm.scheduledDueAt}
                  onChange={(e) => setMtForm((p) => ({ ...p, scheduledDueAt: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>

            {mtForm.roomId && (
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50/60 border border-rose-200 text-rose-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mtForm.requiresRoomBlock}
                  onChange={(e) =>
                    setMtForm((p) => ({ ...p, requiresRoomBlock: e.target.checked }))
                  }
                />
                <span className="font-semibold">
                  <LocaleText vi={"Khóa phòng ngay khi có sự cố nghiêm trọng"} en={"Block the room immediately for a critical issue"} />
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowMtModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200"
              >
                <LocaleText vi={"Hủy"} en={"Cancel"} />
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#14213D] text-white font-semibold"
              >
                <LocaleText vi={"Lưu phiếu bảo trì"} en={"Save maintenance ticket"} />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
