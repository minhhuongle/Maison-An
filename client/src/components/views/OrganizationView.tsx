import { LocaleText, useLocale } from '../../config/language';
import { FormEvent, useEffect, useState } from 'react';
import { Building2, Landmark, Loader2, Pencil } from 'lucide-react';
import { hospitalityMedia, propertyDisplayName } from '../../data/hospitalityMedia';
import { organizationLabels } from '../../config/navigation';
import { AuthenticatedUser } from '../../services/auth';
import { maisonanApi } from '../../services/api';
import { HospitalityPhoto } from '../media/HospitalityPhoto';

type Dataset = Awaited<ReturnType<typeof maisonanApi.getOrganization>>;
const propertyType = { CITY_HOTEL: 'Khách sạn đô thị', RESORT: 'Khu nghỉ dưỡng', BOUTIQUE: 'Khách sạn boutique' };

const roomColor: Record<string, string> = {
  VACANT: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  OCCUPIED: 'border-amber-200 bg-amber-50 text-amber-900',
  OUT_OF_ORDER: 'border-rose-200 bg-rose-50 text-rose-800',
};
const textInput = 'w-full rounded-lg border border-maisonan-line p-2 text-sm';

export function OrganizationView({ user, showDashboard }: { user: AuthenticatedUser; showDashboard: (propertyId: string) => void }) {
  const { t, label, text } = useLocale();
  const title = t(organizationLabels[user.scopeLevel], { GROUP: 'Group & Properties', BRAND: 'Brand & Properties', PROPERTY: 'Property Information' }[user.scopeLevel]);
  const [data, setData] = useState<Dataset>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    maisonanApi.getOrganization({}).then((result) => { if (active) setData(result); }).catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);
  const group = data?.groups[0];
  const property = data?.properties[0];
  const mapRoomType = new Map(data?.roomTypes.map((room) => [room.id, room.name]));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setError('');
    setSaving(true);
    try {
      const updated = await maisonanApi.updateGroup({
        name: String(values.get('name')), legalName: String(values.get('legalName')), headquarters: String(values.get('headquarters')),
      });
      setData((current) => current && ({ ...current, groups: [updated] }));
      setEditing(false);
    } catch (err) { setError((err as Error).message); }
    finally { setSaving(false); }
  }

  return <div className="space-y-5">
    <h1 className="text-2xl font-extrabold text-[#111B33]">{title}</h1>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{text(error)}</p>}
    {!data && !error && <Loader2 className="animate-spin text-maisonan-gold" aria-label={text('Đang tải tổ chức')} />}
    {group && user.scopeLevel === 'GROUP' && <section className="maisonan-surface space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Landmark className="shrink-0 text-maisonan-gold" /><div>
          <h2 className="font-bold text-[#111B33]">{group.name}</h2><p className="text-sm text-slate-600">{group.legalName}</p>
          <p className="text-xs text-slate-600">{group.headquarters} · {group.baseCurrency}</p>
        </div></div>
        {user.permissions.includes('organization:write') && !editing && <button type="button" onClick={() => setEditing(true)}
          className="flex items-center gap-2 rounded-lg border border-maisonan-line px-3 py-2 text-xs font-semibold"><Pencil size={14} /><LocaleText vi={" Chỉnh sửa"} en={" Edit"} /></button>}
      </div>
      {editing && <form onSubmit={(event) => void save(event)} className="grid gap-3 sm:grid-cols-3">
        {([['name', 'Tên hiển thị'], ['legalName', 'Tên pháp nhân'], ['headquarters', 'Trụ sở']] as const).map(([key, label]) => <label key={key} className="grid gap-1 text-xs font-semibold">{text(label)}
          <input name={key} defaultValue={group[key]} required maxLength={180} className={textInput} /></label>)}
        <div className="flex gap-2 sm:col-span-3">
          <button disabled={saving} className="maisonan-primary rounded-lg bg-[#111B33] px-3 py-2 text-sm font-semibold text-white"><LocaleText vi={"Lưu thay đổi"} en={"Save changes"} /></button>
          <button type="button" disabled={saving} onClick={() => setEditing(false)} className="rounded-lg border border-maisonan-line px-3 py-2 text-sm"><LocaleText vi={"Hủy"} en={"Cancel"} /></button>
        </div>
      </form>}
    </section>}
    {!!data?.brands.length && user.scopeLevel !== 'PROPERTY' && <section className="space-y-2">
      <h2 className="font-bold text-[#111B33]"><LocaleText vi={"Thương hiệu"} en={"Brand"} /></h2>
      <div className="grid gap-3 md:grid-cols-2">{data.brands.map((brand) => <article key={brand.id} className="maisonan-surface p-4">
        <h3 className="font-bold text-[#111B33]">{brand.name}</h3>
        <p className="mt-1 text-xs font-semibold text-[#805d15]">{brand.positioning}</p><p className="mt-1 text-sm text-slate-600">{brand.description}</p>
      </article>)}</div>
    </section>}
    {data && <section className="space-y-3">
      {user.scopeLevel !== 'PROPERTY' && <h2 className="font-bold text-[#111B33]"><LocaleText vi={"Khách sạn & Resort"} en={"Hotels & resorts"} /></h2>}
      {!data.properties.length && <p className="text-sm text-slate-600"><LocaleText vi={"Chưa có cơ sở được phân công."} en={"No property is assigned."} /></p>}
      <div className={user.scopeLevel === 'PROPERTY' ? '' : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3'}>
        {data.properties.map((item) => <article key={item.id} className={`maisonan-surface overflow-hidden ${user.scopeLevel === 'PROPERTY' ? 'grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}`}>
          <HospitalityPhoto image={hospitalityMedia.properties[item.code]?.image} eager className="h-48 w-full md:min-h-48" />
          <div className="space-y-2 p-4">
            <p className="text-xs font-semibold text-[#805d15]">{text(propertyType[item.propertyType])} · {item.starRating}<LocaleText vi={" sao"} en={" stars"} /></p>
            <h3 className="font-bold text-[#111B33]">{propertyDisplayName(item.code, item.name)}</h3>
            <p className="text-sm text-slate-600">{item.address}</p>
            <dl className="grid grid-cols-3 gap-1 rounded-lg bg-maisonan-canvas p-2 text-xs">
              <div><dt><LocaleText vi={"Phòng cấu hình / khai báo"} en={"Configured / declared rooms"} /></dt><dd className="font-bold">{item.trackedRoomsCount} / {item.totalRooms}</dd></div>
              <div><dt><LocaleText vi={"Tòa / khu"} en={"Building / Wing"} /></dt><dd className="font-bold">{item.buildingCount}</dd></div>
              <div><dt><LocaleText vi={"Tầng"} en={"Floor"} /></dt><dd className="font-bold">{item.floorCount}</dd></div>
            </dl>
            {data.inventory.find((row) => row.propertyId === item.id)?.requiresReconciliation &&
              <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-950">
                <LocaleText vi="Quỹ phòng khai báo cần đối soát. Hệ thống chỉ bán phòng đã cấu hình." en="Declared capacity needs reconciliation. Only configured rooms can be booked." />
              </p>}
            {user.scopeLevel === 'PROPERTY' ? <p className="text-xs text-slate-600"><LocaleText vi={"Nhận phòng "} en={"Check-in "} />{item.checkInTime}<LocaleText vi={" · Trả phòng "} en={" · Check-out "} />{item.checkOutTime} · {item.currency}</p>
              : user.permissions.includes('dashboard:read') && <button type="button" className="rounded-lg border border-maisonan-line px-3 py-2 text-xs font-semibold text-[#111B33]" onClick={() => showDashboard(item.id)}><LocaleText vi={"Xem bảng điều hành"} en={"View dashboard"} /></button>}
          </div>
        </article>)}
      </div>
    </section>}
    {data && property && user.scopeLevel === 'PROPERTY' && <section className="space-y-3">
      <h2 className="flex items-center gap-2 font-bold text-[#111B33]"><Building2 size={18} className="text-maisonan-gold" /><LocaleText vi={" Tòa nhà, tầng và sơ đồ phòng"} en={" Buildings, floors and room layouts"} /></h2>
      <ul className="flex flex-wrap gap-2 text-xs">{Object.keys(roomColor).map((key) =>
        <li key={key} className={`rounded-full border px-2 py-1 ${roomColor[key]}`}>{label(key)}</li>)}</ul>
      {data.buildings.filter((building) => building.propertyId === property.id).map((building) => <article key={building.id} className="maisonan-surface space-y-3 p-4">
        <h3 className="font-bold text-[#111B33]">{building.name} <span className="text-xs font-medium text-slate-600">· {building.totalFloors}<LocaleText vi={" tầng"} en={" floors"} /></span></h3>
        {data.floors.filter((floor) => floor.buildingId === building.id).map((floor) => <div key={floor.id} className="rounded-lg border border-maisonan-line p-3">
          <h4 className="mb-2 text-xs font-semibold">{floor.name}{floor.wing && ` · ${floor.wing}`}</h4>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{data.rooms.filter((room) => room.floorId === floor.id).map((room) =>
            <div key={room.id} className={`min-w-0 rounded-lg border p-2 text-xs ${roomColor[room.occupancyStatus] ?? 'border-maisonan-line'}`}>
              <strong className="block">#{room.roomNumber}</strong><span className="block">{mapRoomType.get(room.roomTypeId)}</span>
              <span className="block">{label(room.occupancyStatus)}</span>
            </div>)}</div>
        </div>)}
      </article>)}
    </section>}
  </div>;
}

