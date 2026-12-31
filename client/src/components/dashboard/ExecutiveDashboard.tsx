import { Language, locales, term, translate, translatedText, LocaleText } from '../../config/language';
import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  Building2,
  CheckCircle2,
  Coins,
  Crown,
  Filter,
  Info,
  Percent,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  EnrichedRoom,
  ExecutiveDashboardPayload,
  HousekeepingStatus,
  OperationalStatus,
} from '../../types/maisonan';
import { propertyDisplayName } from '../../data/hospitalityMedia';
import { PropertyShowcase } from './PropertyShowcase';
import { formatShortTime, formatVndCompact, formatVndFull } from '../../utils/formatters';

interface ExecutiveDashboardProps {
  data: ExecutiveDashboardPayload;
  language: Language;
  canWriteOperations: boolean;
  onUpdateRoomStatus: (
    roomId: string,
    patch: { occupancyStatus?: OperationalStatus; housekeepingStatus?: HousekeepingStatus }
  ) => Promise<void>;
  onAcknowledgeAlert: (alertId: string) => Promise<void>;
  onSelectProperty: (propertyId: string) => void;
}

const CHANNEL_COLORS = ['#14213D', '#B8860B', '#334155', '#64748B', '#94A3B8'];

const OCCUPANCY_BADGE: Record<OperationalStatus, { label: [string, string]; cls: string }> = {
  OCCUPIED: {
    label: ['Đang có khách', 'Occupied'],
    cls: 'bg-[#14213D]/10 text-[#14213D] border-[#14213D]/20',
  },
  VACANT: {
    label: ['Trống', 'Vacant'],
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  OUT_OF_ORDER: {
    label: ['Bảo trì', 'Out of Order'],
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

const HK_BADGE: Record<HousekeepingStatus, { label: [string, string]; cls: string }> = {
  INSPECTED: { label: ['Đã nghiệm thu', 'Inspected'], cls: 'bg-emerald-50 text-emerald-700' },
  CLEAN: { label: ['Sạch', 'Clean'], cls: 'bg-teal-50 text-teal-700' },
  DIRTY: { label: ['Chờ dọn', 'Dirty'], cls: 'bg-rose-50 text-rose-700' },
  IN_PROGRESS: { label: ['Đang dọn', 'Cleaning'], cls: 'bg-amber-50 text-amber-800' },
};

export function ExecutiveDashboard({
  data,
  language,
  canWriteOperations,
  onUpdateRoomStatus,
  onAcknowledgeAlert,
  onSelectProperty,
}: ExecutiveDashboardProps) {
  const t = translate(language);
  const locale = locales[language].locale;
  const percent = (value: number, signed = false) => new Intl.NumberFormat(locale, {
    style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: signed ? 'always' : 'auto',
  }).format(value / 100);
  const currentDate = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
    .format(new Date(data.businessDate + 'T00:00:00Z'));
  const operations = data.operations;
  const liveCounts = [
    [t('Phòng có khách', 'Occupied rooms'), operations.occupiedRooms],
    [t('Có thể đặt tối nay', 'Available tonight'), operations.availableRooms],
    [t('Khách đăng ký đang ở', 'Registered in-house guests'), operations.inHouseGuests],
    [t('Phòng chờ dọn', 'Dirty rooms'), operations.dirtyRooms],
    [t('Phòng ngừng khai thác', 'Out-of-order rooms'), operations.maintenanceRooms],
    [t('Lượt đến trong ngày', 'Arrivals today'), operations.arrivals],
    [t('Lượt trả trong ngày', 'Departures today'), operations.departures],
    [t('Yêu cầu chưa xử lý', 'Pending requests'), operations.pendingRequests],
  ] as const;
  const [chartTab, setChartTab] = useState<'property' | 'trend'>('property');
  const [occupancyFilter, setOccupancyFilter] = useState<string>('ALL');
  const [roomQuery, setRoomQuery] = useState('');
  const [busyRoomId, setBusyRoomId] = useState<string | null>(null);
  const [busyAlertId, setBusyAlertId] = useState<string | null>(null);

  const { kpis, revenueByProperty, revenueByChannel, dailyTrend, rooms, alerts, roomStatusSummary } =
    data;

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (occupancyFilter !== 'ALL' && r.occupancyStatus !== occupancyFilter) {
        return false;
      }
      if (roomQuery.trim()) {
        const q = roomQuery.toLowerCase();
        const hit =
          r.roomNumber.toLowerCase().includes(q) ||
          (r.guestName ?? '').toLowerCase().includes(q) ||
          r.roomTypeName.toLowerCase().includes(q) ||
          r.propertyCode.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [rooms, occupancyFilter, roomQuery]);

  const handleCycleHousekeeping = async (room: EnrichedRoom) => {
    const nextStatus: HousekeepingStatus =
      room.housekeepingStatus === 'DIRTY' || room.housekeepingStatus === 'IN_PROGRESS'
        ? 'CLEAN'
        : room.housekeepingStatus === 'CLEAN'
        ? 'INSPECTED'
        : 'DIRTY';

    setBusyRoomId(room.id);
    try {
      await onUpdateRoomStatus(room.id, { housekeepingStatus: nextStatus });
    } finally {
      setBusyRoomId(null);
    }
  };

  const handleAck = async (alertId: string) => {
    setBusyAlertId(alertId);
    try {
      await onAcknowledgeAlert(alertId);
    } finally {
      setBusyAlertId(null);
    }
  };

  const kpiCards = [
    {
      id: 'occupancy',
      title: t('Tỷ lệ lấp đầy', 'Occupancy Rate'),
      subtitle: `${kpis.roomsSold.toLocaleString(locale)} / ${kpis.roomsAvailable.toLocaleString(locale)} · ${t('Đêm phòng đã bán / có thể bán', 'Sold / available room-nights')}`,
      value: percent(kpis.occupancyRate),
      delta: percent(kpis.occupancyDelta, true),
      positive: kpis.occupancyDelta >= 0,
      icon: Percent,
    },
    {
      id: 'revenue',
      title: t('Tổng doanh thu', 'Total Revenue'),
      subtitle: `${t('Tỷ trọng đặt trực tiếp', 'Direct share')} ${percent(kpis.directSharePct)} · ${currentDate}`,
      value: formatVndCompact(kpis.totalRevenue, locale) + (language === 'vi' ? ' ₫' : ' VND'),
      delta: percent(kpis.revenueDeltaPct, true),
      positive: kpis.revenueDeltaPct >= 0,
      icon: Coins,
    },
    {
      id: 'adr',
      title: t('Giá phòng bình quân (ADR)', 'Average Daily Rate (ADR)'),
      subtitle: t('Đơn giá phòng bán bình quân', 'Average price of a sold room'),
      value: formatVndFull(kpis.adr, locale),
      delta: percent(kpis.adrDeltaPct, true),
      positive: kpis.adrDeltaPct >= 0,
      icon: BedDouble,
    },
    {
      id: 'revpar',
      title: t('Doanh thu trên mỗi phòng khả dụng (RevPAR)', 'Revenue per Available Room (RevPAR)'),
      subtitle: t('Doanh thu trên mỗi phòng khả dụng', 'Room revenue per available room'),
      value: formatVndFull(kpis.revpar, locale),
      delta: percent(kpis.revparDeltaPct, true),
      positive: kpis.revparDeltaPct >= 0,
      icon: TrendingUp,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#111B33] tracking-tight">
              {t('Tổng quan điều hành', 'Executive Dashboard')}
            </h1>
            <span className="maisonan-badge px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F5EDD6] text-[#8C6505] border border-[#B8860B]/30">
              {t('Vận hành trực tiếp', 'Live Operations')}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            <LocaleText vi={"Tổng quan hiệu suất kinh doanh, phân bổ doanh thu và trạng thái buồng phòng thời gian thực"} en={"Track performance, revenue by channel and room status."} />
          </p>
        </div>
        <div className="text-xs text-slate-500 flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
          <span>{t('Ngày số liệu đã chốt', 'Snapshot business date')}</span>
          <span className="font-bold text-[#14213D] tabular-nums">
            {currentDate}
          </span>
        </div>
      </div>

      <section className="maisonan-surface space-y-2 p-4">
        <h2 className="text-sm font-bold">{t('Vận hành trực tiếp', 'Live operations')}</h2>
        <p className="text-xs text-slate-600">{operations.businessDate} · {operations.timezone} · {
          new Intl.DateTimeFormat(locale, { timeZone: operations.timezone, timeStyle: 'medium' }).format(new Date(operations.lastUpdated))
        }</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {liveCounts.map(([label, value]) => <div key={label} className="rounded-lg bg-maisonan-canvas p-2">
            <dt className="text-xs text-slate-600">{label}</dt><dd className="font-bold tabular-nums">{value.toLocaleString(locale)}</dd>
          </div>)}
        </dl>
      </section>

      <div>
        <h2 className="text-sm font-bold">{t('Kết quả kinh doanh đã chốt', 'Business snapshots')}</h2>
        <p className="text-xs text-slate-600">{currentDate} · {data.history.timezone} ·
          {' '}{data.history.reportedPropertyIds.length}/{data.history.propertyIds.length} {t('cơ sở có số liệu', 'properties reporting')}</p>
      </div>

      {/* 4 Primary KPI Cards */}
      <div data-tour="kpi" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              className="maisonan-surface maisonan-kpi min-w-0 p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {card.title}
                </div>
                <div className="w-8 h-8 rounded-lg bg-[#14213D]/6 flex items-center justify-center text-[#14213D]">
                  <Icon className="w-4 h-4 text-[#B8860B]" />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-2xl font-extrabold text-[#14213D] tabular-nums tracking-tight">
                  {card.value}
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded-full tabular-nums ${
                    card.positive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {card.positive ? (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5" />
                  )}
                  {card.delta}
                </span>
              </div>
              <div className="mt-2 text-[11px] text-slate-500">
                {card.subtitle}
              </div>
            </div>
          );
        })}
      </div>

      <PropertyShowcase language={language} properties={revenueByProperty} onSelectProperty={onSelectProperty} />

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Revenue by Property / 7-Day Trend */}
        <div className="min-w-0 lg:col-span-7 bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#14213D]">
                {chartTab === 'property'
                  ? 'Doanh thu theo Cơ sở (Room / F&B / Ancillary)'
                  : 'Xu hướng Doanh thu & Công suất 7 ngày'}
              </h2>
              <p className="text-xs text-slate-500">
                <LocaleText vi={"Đơn vị: triệu VND · Số liệu tổng hợp theo ngữ cảnh hiện tại"} en={"In millions of VND · Current scope"} />
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
              <button
                onClick={() => setChartTab('property')}
                className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                  chartTab === 'property'
                    ? 'bg-white text-[#14213D] shadow-2xs'
                    : 'text-slate-500 hover:text-[#14213D]'
                }`}
              >
                <LocaleText vi={"Theo cơ sở"} en={"By property"} />
              </button>
              <button
                onClick={() => setChartTab('trend')}
                className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                  chartTab === 'trend'
                    ? 'bg-white text-[#14213D] shadow-2xs'
                    : 'text-slate-500 hover:text-[#14213D]'
                }`}
              >
                <LocaleText vi={"Xu hướng 7 ngày"} en={"7-day trend"} />
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            {chartTab === 'property' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={revenueByProperty.map((p) => ({
                    name: p.propertyCode,
                    fullName: propertyDisplayName(p.propertyCode, p.propertyName),
                    Room: Math.round(p.roomRevenue / 1_000_000),
                    FnB: Math.round(p.fnbRevenue / 1_000_000),
                    Ancillary: Math.round(p.ancillaryRevenue / 1_000_000),
                  }))}
                  margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#475569', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    unit=" tr"
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      `${value.toLocaleString('vi-VN')} triệu ₫`,
                      name === 'FnB' ? 'F&B' : name,
                    ]}
                    labelFormatter={(_label, payload) =>
                      payload?.[0]?.payload?.fullName ?? _label
                    }
                    contentStyle={{
                      borderRadius: '10px',
                      borderColor: '#E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Room" stackId="rev" fill="#14213D" radius={[0, 0, 0, 0]} barSize={44} />
                  <Bar dataKey="FnB" stackId="rev" fill="#B8860B" radius={[0, 0, 0, 0]} barSize={44} />
                  <Bar dataKey="Ancillary" stackId="rev" fill="#94A3B8" radius={[6, 6, 0, 0]} barSize={44} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={dailyTrend.map((d) => ({
                    ...d,
                    revenueMil: Math.round(d.totalRevenue / 1_000_000),
                  }))}
                  margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                >
                  <defs>
                    <linearGradient id="maisonanRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B8860B" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#B8860B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    unit=" tr"
                  />
                  <Tooltip
                    formatter={(value: number) => [
                      `${value.toLocaleString('vi-VN')} triệu ₫`,
                      'Tổng doanh thu',
                    ]}
                    contentStyle={{
                      borderRadius: '10px',
                      borderColor: '#E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenueMil"
                    stroke="#14213D"
                    strokeWidth={2.5}
                    fill="url(#maisonanRevGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Property Quick Metrics Strip */}
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2">
            {revenueByProperty.map((p) => (
              <div
                key={p.propertyId}
                className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#14213D] truncate flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-[#B8860B] shrink-0" />
                    {p.propertyCode}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    <LocaleText vi={"Tỷ lệ lấp đầy "} en={"Occupancy "} />{p.occupancyRate}%
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-bold text-[#1E293B]">
                    {formatVndCompact(p.totalRevenue, locale)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    RevPAR {formatVndCompact(p.revpar, locale)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Revenue by Booking Channel */}
        <div className="min-w-0 lg:col-span-5 bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs flex flex-col">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-[#14213D]">
              <LocaleText vi={"Cơ cấu Doanh thu theo Kênh đặt phòng"} en={"Revenue by booking channel"} />
            </h2>
            <p className="text-xs text-slate-500">
              <LocaleText vi={"Theo dõi tỷ trọng đặt trực tiếp và hoa hồng qua OTA"} en={"Track direct bookings and OTA commission."} />
            </p>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={revenueByChannel}
                  dataKey="revenue"
                  nameKey="channelLabel"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {revenueByChannel.map((entry, idx) => (
                    <Cell
                      key={entry.channel}
                      fill={CHANNEL_COLORS[idx % CHANNEL_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => [formatVndFull(value, locale), t('Doanh thu', 'Revenue')]}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#E2E8F0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 space-y-2 flex-1">
            {revenueByChannel.map((ch, idx) => (
              <div
                key={ch.channel}
                className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-b-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: CHANNEL_COLORS[idx % CHANNEL_COLORS.length],
                    }}
                  />
                  <span className="font-semibold text-[#1E293B] truncate">
                    {ch.channelLabel}
                  </span>
                  {ch.avgCommissionPct > 0 && (
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      ({ch.avgCommissionPct}<LocaleText vi={"% hoa hồng)"} en={"% commission)"} />
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 tabular-nums shrink-0">
                  <span className="font-bold text-[#14213D]">
                    {formatVndCompact(ch.revenue, locale)}
                  </span>
                  <span className="w-11 text-right font-semibold text-[#B8860B]">
                    {ch.sharePct}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Operational Split: Real-time Room Status + Operational Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Real-time Room Status Table */}
        <div className="min-w-0 lg:col-span-7 bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#14213D]">
                <LocaleText vi={"Tình trạng phòng thời gian thực"} en={"Current room status"} />
              </h2>
              <p className="text-xs text-slate-500">
                {t('Đang có khách', 'Occupied')} {roomStatusSummary.occupied} · {t('Trống', 'Vacant')} {roomStatusSummary.vacant} · {t('Đã đặt', 'Reserved')}{' '}
                {roomStatusSummary.reserved}<LocaleText vi={" · Chờ dọn "} en={" · Dirty: "} />{roomStatusSummary.dirty}<LocaleText vi={" · Bảo trì"} en={" · Out of order:"} />{' '}
                {roomStatusSummary.outOfOrder}
              </p>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  aria-label={translatedText('Lọc trạng thái phòng', language)}
                  value={occupancyFilter}
                  onChange={(e) => setOccupancyFilter(e.target.value)}
                  className="bg-transparent text-xs font-medium text-[#1E293B] focus:outline-none"
                >
                  <option value="ALL"><LocaleText vi={"Tất cả ("} en={"All ("} />{rooms.length})</option>
                  <option value="OCCUPIED">{t('Đang có khách', 'Occupied')}</option>
                  <option value="VACANT">{t('Trống', 'Vacant')}</option>
                  <option value="OUT_OF_ORDER">{t('Bảo trì', 'Out of Order')}</option>
                </select>
              </div>
              <input
                type="text"
                value={roomQuery}
                onChange={(e) => setRoomQuery(e.target.value)}
                placeholder={translatedText('Lọc số phòng / khách...', language)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#B8860B] focus:outline-none w-full min-w-0 sm:w-40"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3 font-semibold"><LocaleText vi={"Phòng"} en={"Room"} /></th>
                  <th className="py-2.5 px-3 font-semibold"><LocaleText vi={"Cơ sở / Tòa"} en={"Property / Building"} /></th>
                  <th className="py-2.5 px-3 font-semibold"><LocaleText vi={"Trạng thái"} en={"Status"} /></th>
                  <th className="py-2.5 px-3 font-semibold">{t('Buồng phòng', 'Housekeeping')}</th>
                  <th className="py-2.5 px-3 font-semibold"><LocaleText vi={"Khách / Ghi chú"} en={"Guest / Notes"} /></th>
                  <th className="py-2.5 pl-3 text-right font-semibold"><LocaleText vi={"Giá đêm"} en={"Nightly rate"} /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRooms.map((room) => {
                  const occ = OCCUPANCY_BADGE[room.occupancyStatus];
                  const hk = HK_BADGE[room.housekeepingStatus];
                  return (
                    <tr
                      key={room.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div className="font-bold text-[#14213D] flex items-center gap-1.5 tabular-nums">
                          <span>{room.roomNumber}</span>
                          {(room.vipTier ?? 0) >= 2 && (
                            <Crown className="w-3.5 h-3.5 text-[#B8860B]" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[130px]">
                          {room.roomTypeName}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-semibold text-[#1E293B]">
                          {room.propertyCode}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {room.buildingName} · T{room.floorNumber}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${occ.cls}`}
                        >
                          {room.occupancyStatus === 'VACANT' && (room.housekeepingStatus === 'CLEAN' || room.housekeepingStatus === 'INSPECTED') ? term('VACANT_CLEAN', language) : t(...occ.label)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!canWriteOperations || busyRoomId === room.id}
                          onClick={() => void handleCycleHousekeeping(room)}
                          title={
                            canWriteOperations
                              ? 'Nhấn để chuyển trạng thái buồng phòng'
                              : 'Vai trò hiện tại chỉ có quyền xem'
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold transition-opacity ${
                            hk.cls
                          } ${
                            canWriteOperations
                              ? 'hover:opacity-80 cursor-pointer'
                              : 'cursor-default'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          {t(...hk.label)}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 max-w-[180px]">
                        <div className="font-medium text-[#1E293B] truncate">
                          {room.guestName || '—'}
                        </div>
                        {room.notes && (
                          <div className="text-[11px] text-slate-400 truncate">
                            {room.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap font-semibold text-[#14213D] tabular-nums">
                        {formatVndCompact(room.currentRate, locale)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredRooms.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-400">
                <LocaleText vi={"Không có phòng nào khớp với bộ lọc hiện tại."} en={"No rooms match the current filters."} />
              </div>
            )}
          </div>
        </div>

        {/* Operational Alerts Panel */}
        <div className="min-w-0 lg:col-span-5 bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#14213D]">
                <LocaleText vi={"Cảnh báo vận hành"} en={"Operational alerts"} />
              </h2>
              <p className="text-xs text-slate-500">
                <LocaleText vi={"Ưu tiên xử lý theo mức độ rủi ro và cơ sở"} en={"Prioritize alerts by severity and property."} />
              </p>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 tabular-nums">
              {alerts.filter((a) => a.status === 'OPEN').length}<LocaleText vi={" mở"} en={" open"} />
            </span>
          </div>

          <div className="space-y-3 flex-1">
            {alerts.map((alert) => {
              const isCritical = alert.severity === 'CRITICAL';
              const isWarning = alert.severity === 'WARNING';
              const isAck = alert.status !== 'OPEN';

              return (
                <div
                  key={alert.id}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    isAck
                      ? 'bg-slate-50/70 border-slate-200/70 opacity-75'
                      : isCritical
                      ? 'bg-rose-50/40 border-rose-200'
                      : isWarning
                      ? 'bg-amber-50/40 border-amber-200'
                      : 'bg-sky-50/30 border-sky-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isCritical ? (
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      ) : isWarning ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <Info className="w-4 h-4 text-sky-600 shrink-0" />
                      )}
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {alert.propertyCode} · {term(alert.category, language)}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {formatShortTime(alert.createdAt)}
                    </span>
                  </div>

                  <div className="mt-1.5 text-xs font-bold text-[#1E293B]">
                    {alert.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {alert.description}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isCritical
                          ? 'bg-rose-100 text-rose-700'
                          : isWarning
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-sky-100 text-sky-700'
                      }`}
                    >
                      {term(alert.severity, language)}
                    </span>

                    {isAck ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <LocaleText vi={"Đã xác nhận bởi "} en={"Acknowledged by "} />{alert.acknowledgedBy}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canWriteOperations || busyAlertId === alert.id}
                        onClick={() => void handleAck(alert.id)}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#14213D] text-white hover:bg-[#1E2F54] disabled:opacity-40 transition-colors"
                      >
                        {busyAlertId === alert.id ? t('Đang xử lý...', 'Processing…') : t('Xác nhận xử lý', 'Acknowledge alert')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
