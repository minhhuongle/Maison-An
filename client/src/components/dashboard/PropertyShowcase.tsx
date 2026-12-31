import { Language, locales, translate } from '../../config/language';
import { ArrowUpRight } from 'lucide-react';
import { hospitalityMedia, propertyDisplayName } from '../../data/hospitalityMedia';
import { PropertyRevenuePoint } from '../../types/maisonan';
import { formatVndFull } from '../../utils/formatters';
import { HospitalityPhoto } from '../media/HospitalityPhoto';

export function PropertyShowcase({ properties, onSelectProperty, language }: {
  properties: PropertyRevenuePoint[];
  language: Language;
  onSelectProperty: (propertyId: string) => void;
}) {
  const t = translate(language);
  if (!properties.length) return null;

  return <section aria-labelledby="property-showcase-title" className="space-y-3">
    <h2 id="property-showcase-title" className="text-base font-extrabold text-[#111B33]">{t('Hiệu suất theo cơ sở', 'Property performance')}</h2>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {properties.map((property) => {
        const media = hospitalityMedia.properties[property.propertyCode];
        const name = propertyDisplayName(property.propertyCode, property.propertyName);
        const occupancy = Math.min(100, Math.max(0, property.occupancyRate));
        return <article key={property.propertyId} className="maisonan-surface maisonan-property-card min-w-0 overflow-hidden transition-shadow">
          <div className="relative isolate">
            <HospitalityPhoto image={media?.image} className="h-40 w-full sm:h-44" eager />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#111B33]/95 via-[#111B33]/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-4 pb-3">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-maisonan-champagne">{media?.category ?? property.brandName}</span>
                <h3 className="text-base font-extrabold leading-tight text-white">{name}</h3>
              </div>
              <button type="button" onClick={() => onSelectProperty(property.propertyId)} aria-label={`${t('Xem tổng quan', 'View dashboard')} ${name}`}
                title={`${t('Xem tổng quan', 'View dashboard')} ${name}`}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/50 bg-white/15 text-white hover:bg-white hover:text-[#111B33]">
                <ArrowUpRight size={15} />
              </button>
            </div>
          </div>
          <div className="space-y-3 p-4">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
                <span className="font-medium text-slate-600">{t('Tỷ lệ lấp đầy', 'Occupancy')}</span>
                <strong className="tabular-nums text-[#111B33]">{new Intl.NumberFormat(locales[language].locale, { style: 'percent', maximumFractionDigits: 1 }).format(property.occupancyRate / 100)}</strong>
              </div>
              <div role="progressbar" aria-label={`${t('Tỷ lệ lấp đầy', 'Occupancy')} ${name}`} aria-valuenow={occupancy} aria-valuemin={0} aria-valuemax={100}
                className="h-1.5 overflow-hidden rounded-full bg-[#f2e9d7]">
                <div className="h-full rounded-full bg-gradient-to-r from-[#996515] via-[#C19632] to-[#D4AF37]" style={{ width: `${occupancy}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-maisonan-line/70 pt-2.5 text-xs">
              <span className="font-medium text-slate-600">{t('Doanh thu ngày', 'Daily revenue')}</span>
              <strong className="text-sm tabular-nums text-[#111B33]">{formatVndFull(property.totalRevenue, locales[language].locale)}</strong>
            </div>
          </div>
        </article>;
      })}
    </div>
  </section>;
}

