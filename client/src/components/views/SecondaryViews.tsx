import { LocaleText, useLocale } from '../../config/language';
import { navigationFor } from '../../config/navigation';
import { useEffect, useState } from 'react';
import {
  Award,
  BedDouble,
  Building2,
  FileText,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import { hospitalityMedia, propertyDisplayName } from '../../data/hospitalityMedia';
import { HospitalityPhoto } from '../media/HospitalityPhoto';
import { maisonanApi } from '../../services/api';
import {
  ContextBootstrap,
  ExecutiveDashboardPayload,
  ScopeParams,
} from '../../types/maisonan';
import { formatVndFull } from '../../utils/formatters';

interface SecondaryViewProps {
  pageId: string;
  context: ContextBootstrap;
  scope: ScopeParams;
  dashboard: ExecutiveDashboardPayload;
  onChangeScope: (next: Partial<ScopeParams>) => void;
  onNavigate: (pageId: string) => void;
}

export function SecondaryViews({
  pageId,
  context,
  scope,
  dashboard,
  onChangeScope,
  onNavigate,
}: SecondaryViewProps) {
  const { t, language, locale, label } = useLocale();
  const [orgData, setOrgData] = useState<Awaited<
    ReturnType<typeof maisonanApi.getOrganization>
  > | null>(null);
  const [governance, setGovernance] = useState<Awaited<
    ReturnType<typeof maisonanApi.getGovernance>
  > | null>(null);

  useEffect(() => {
    if (pageId === 'groups' || pageId === 'brands' || pageId === 'properties') {
      maisonanApi.getOrganization(scope).then(setOrgData).catch(() => {});
    } else if (pageId === 'roles' || pageId === 'audit') {
      maisonanApi.getGovernance(scope).then(setGovernance).catch(() => {});
    }
  }, [pageId, scope]);

  if (pageId === 'groups' || pageId === 'brands' || pageId === 'properties') {
    const groups = orgData?.groups ?? context.hierarchy.groups;
    const brands = orgData?.brands ?? context.hierarchy.brands;
    const properties = orgData?.properties ?? [];

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#14213D]">
            {pageId === 'properties' ? 'Cơ sở' : pageId === 'brands' ? 'Thương hiệu' : 'Tập đoàn'}
          </h1>
        </div>

        {pageId === 'groups' && <div className="grid grid-cols-1 gap-4">
          {groups.map((g) => (
            <div
              key={g.id}
              className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#14213D] text-[#F3D078] flex items-center justify-center shrink-0">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#B8860B]">
                    {g.code} · {g.baseCurrency}
                  </div>
                  <h2 className="text-base font-bold text-[#14213D]">{g.name}</h2>
                  <p className="text-xs text-slate-500">
                    {g.legalName} · Trụ sở: {g.headquarters}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs tabular-nums">
                <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <div className="font-extrabold text-[#14213D] text-base">
                    {brands.length}
                  </div>
                  <div className="text-slate-500"><LocaleText vi={"Thương hiệu"} en={"Brand"} /></div>
                </div>
                <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <div className="font-extrabold text-[#14213D] text-base">
                    {properties.length}
                  </div>
                  <div className="text-slate-500"><LocaleText vi={"Cơ sở"} en={"Property"} /></div>
                </div>
              </div>
            </div>
          ))}
        </div>}

        {pageId === 'brands' && <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {brands.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B8860B]">
                  <Award className="w-4 h-4" />
                  {b.code}
                </span>
                <button
                  onClick={() => {
                    onChangeScope({ brandId: b.id, propertyId: null });
                    onNavigate('dashboard');
                  }}
                  className="text-xs font-semibold text-[#14213D] hover:text-[#B8860B]"
                >
                  <LocaleText vi={"Xem bảng điều hành thương hiệu →"} en={"View brand dashboard →"} />
                </button>
              </div>
              <h3 className="text-base font-bold text-[#14213D]">{b.name}</h3>
              <div className="text-xs font-medium text-slate-600">{b.positioning}</div>
              <p className="text-xs text-slate-500">{b.description}</p>
            </div>
          ))}
        </div>}

        {pageId === 'properties' && <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {properties.map((p) => {
            const media = hospitalityMedia.properties[p.code];
            return <article key={p.id} className="maisonan-surface maisonan-property-card flex min-w-0 flex-col overflow-hidden transition-shadow">
              <HospitalityPhoto image={media?.image} className="h-40 w-full sm:h-48" eager />
              <div className="flex flex-1 flex-col gap-4 p-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold px-2 py-0.5 rounded bg-[#14213D]/8 text-[#14213D]">
                    {media?.category ?? p.propertyType}
                  </span>
                  <span className="text-[#B8860B] font-semibold">
                    {'★'.repeat(p.starRating)}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#14213D] flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#B8860B]" />
                  {propertyDisplayName(p.code, p.name)}
                </h3>
                <p className="text-xs text-slate-500 mt-1">{p.address}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] bg-slate-50 p-2.5 rounded-lg border border-slate-100 tabular-nums">
                  <div>
                    <div className="font-bold text-[#14213D]">{p.totalRooms}</div>
                    <div className="text-slate-400"><LocaleText vi={"Phòng"} en={"Room"} /></div>
                  </div>
                  <div>
                    <div className="font-bold text-[#14213D]">{p.buildingCount}</div>
                    <div className="text-slate-400"><LocaleText vi={"Tòa/Khu"} en={"Building / Wing"} /></div>
                  </div>
                  <div>
                    <div className="font-bold text-[#14213D]">{p.floorCount}</div>
                    <div className="text-slate-400"><LocaleText vi={"Tầng"} en={"Floor"} /></div>
                  </div>
                </div>
              </div>
              {media && <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-maisonan-line/75 bg-maisonan-canvas/70 p-2">
                <HospitalityPhoto image={media.roomType.image} className="h-11 w-16 shrink-0 rounded-md" />
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-600"><LocaleText vi={"Hạng phòng tiêu biểu"} en={"Featured room types"} /></p>
                  <p className="text-xs font-semibold text-maisonan-navy">{media.roomType.name}</p>
                </div>
              </div>}
              <button
                onClick={() => {
                  onChangeScope({ propertyId: p.id });
                  onNavigate('dashboard');
                }}
                className="mt-auto w-full rounded-lg bg-[#14213D] py-2 text-xs font-semibold text-white"
              >
                <LocaleText vi={"Xem bảng điều hành cơ sở"} en={"View property dashboard"} />
              </button>
              </div>
            </article>;
          })}
          {orgData && !properties.length && <p className="text-sm text-slate-600"><LocaleText vi={"Chưa có cơ sở trong phạm vi này."} en={"No properties in this scope."} /></p>}
        </div>}
      </div>
    );
  }

  if (pageId === 'roles' || pageId === 'audit') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#14213D]">
            {pageId === 'roles'
              ? t('Phân quyền RBAC & Cô lập phạm vi dữ liệu', 'Role-based access and data scope')
              : t('Nhật ký kiểm toán hệ thống', 'System audit log')}
          </h1>
          <p className="text-xs text-slate-500">
            {t('Quyền truy cập dựa trên vai trò và phạm vi tập đoàn, thương hiệu hoặc cơ sở.', 'Access is controlled by role and group, brand or property scope.')}
          </p>
        </div>

        {pageId === 'roles' && governance && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {governance.roles.map((r) => (
              <div
                key={r.code}
                className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D]">
                    <ShieldCheck className="w-4 h-4 text-[#B8860B]" />
                    {label(r.code)}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    Scope: {r.defaultScope}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{r.description}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {r.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 text-slate-600 font-mono"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {governance && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-[#14213D] mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#B8860B]" />
              <LocaleText vi={"Nhật ký thao tác gần nhất"} en={"Recent audit activity"} />
            </h2>
            <div className="space-y-2 text-xs">
              {governance.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-bold text-[#14213D]">{log.actorName}</span>{' '}
                    <span className="text-slate-400">({log.actorRole})</span> →{' '}
                    <span className="font-mono font-semibold text-[#B8860B]">
                      {log.action}
                    </span>{' '}
                    trên <span className="font-medium">{log.resourceType}</span> #{log.resourceId}
                    {log.details && (
                      <div className="text-[11px] text-slate-500 mt-0.5">{log.details}</div>
                    )}
                  </div>
                  <div className="text-slate-400 tabular-nums">{log.createdAt}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Unified Clean Workspace Summary for additional Operations/Business/Insights/Admin modules
  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[#14213D] capitalize">
            {navigationFor(context.activeUser.scopeLevel, context.activeRole.permissions, context.activeUser.roleCode, language).flatMap((group) => group.items).find((item) => item.id === pageId)?.label ?? 'Aurelia Grand Saigon'}
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl">
            {t('Phạm vi hiện tại', 'Current scope')} · {({ GROUP: t('Tập đoàn', 'Group'), BRAND: t('Thương hiệu', 'Brand'), PROPERTY: t('Cơ sở', 'Property') })[context.activeScope.effectiveScopeLevel]}
          </p>
        </div>
        <button
          onClick={() => onNavigate('dashboard')}
          className="px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold hover:bg-[#1E2F54] transition-colors shrink-0 inline-flex items-center gap-2"
        >
          <BedDouble className="w-4 h-4 text-[#F3D078]" />
          <LocaleText vi={"Về tổng quan điều hành"} en={"Back to the Executive Dashboard"} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {dashboard.revenueByProperty.map((prop) => (
          <div
            key={prop.propertyId}
            className="bg-white rounded-xl border border-slate-200 p-4 space-y-2"
          >
            <div className="text-xs font-bold text-[#B8860B]">{prop.brandName}</div>
            <div className="text-sm font-bold text-[#14213D]">{prop.propertyName}</div>
            <div className="text-xs text-slate-600 tabular-nums">
              {t('Tỷ lệ lấp đầy', 'Occupancy')} <strong>{new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(prop.occupancyRate / 100)}</strong> · ADR{' '}
              <strong>{formatVndFull(prop.adr, locale)}</strong>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
