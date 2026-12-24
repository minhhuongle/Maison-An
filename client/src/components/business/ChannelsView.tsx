import { LocaleText, useLocale } from '../../config/language';
import { useState } from 'react';
import { ChannelsWorkspace } from '../../types/business';
import { buttonClass, Panel, propertyName, secondaryClass, Select, Table, Tabs, useBusinessFormat } from './BusinessControls';
import type { ViewProps } from './BusinessWorkspace';

export function ChannelsView({ data, properties, canWrite, busy, act }: ViewProps<ChannelsWorkspace>) {
  const { t } = useLocale();
  const { labelOf, money, when } = useBusinessFormat();
  const [tab, setTab] = useState<'connections' | 'snapshot' | 'logs'>('connections');
  const [propertyId, setPropertyId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const allProperties = [{ id: '', name: t('Tất cả cơ sở', 'All Properties') }, ...properties];
  const inProperty = (id: string) => !propertyId || propertyId === id;
  const snapshot = data.snapshots.find((row) => row.propertyId === propertyId) ?? data.snapshots[0];
  const day = snapshot?.days.find((row) => row.date === selectedDate) ?? snapshot?.days[0];
  return <>
    <Tabs value={tab} onChange={setTab} items={[['connections', 'Kết nối'], ['snapshot', 'Quỹ phòng & giá'], ['logs', 'Nhật ký đồng bộ']]} />
    <Panel title="Phạm vi kết nối">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select name="propertyId" label="Cơ sở" options={tab === 'snapshot' ? properties : allProperties} value={tab === 'snapshot' ? snapshot?.propertyId ?? '' : propertyId} onChange={setPropertyId} required={false} />
        {tab === 'snapshot' && day && <Select name="businessDate" label="Ngày lưu trú" options={snapshot.days.map(({ date }) => ({ id: date, name: date }))} value={day.date} onChange={setSelectedDate} />}
      </div>
    </Panel>
    {tab === 'connections' && <Panel title="Kênh, cổng thanh toán & thiết bị">
      <Table columns={['Cơ sở', 'Kết nối', 'Trạng thái', 'Đồng bộ thành công gần nhất', 'Thao tác']} rows={data.connections.filter((row) => inProperty(row.propertyId)).map((row) => ({
        id: row.propertyId + '/' + row.code, alert: row.status === 'FAILED', cells: [
          propertyName(properties, row.propertyId), <div><strong>{row.name}</strong><p className="text-xs">{labelOf(row.kind)}</p></div>,
          <div>{labelOf(row.status)}{row.configured && row.kind === 'OTA' && <p className="text-xs"><LocaleText vi={"Tự động "} en={"Automatic "} />{row.enabled ? t('đang bật', 'On') : t('đang tắt', 'Off')}</p>}</div>,
          when(row.lastSyncedAt), canWrite ? <div className="flex flex-wrap gap-1">
            <button className={buttonClass} disabled={busy || row.status === 'SYNCING'} onClick={() => void act('sync', { propertyId: row.propertyId, provider: row.code })}>{row.kind === 'OTA' && row.configured ? t('Đồng bộ ngay', 'Sync now') : t('Kiểm tra kết nối', 'Check connection')}</button>
            {row.configured && row.kind === 'OTA' && <button className={secondaryClass} disabled={busy} onClick={() => void act('toggle', { propertyId: row.propertyId, provider: row.code, enabled: !row.enabled })}>{row.enabled ? t('Tắt đồng bộ tự động', 'Disable autosync') : t('Bật đồng bộ tự động', 'Enable autosync')}</button>}
          </div> : '—',
        ],
      }))} />
    </Panel>}
    {tab === 'snapshot' && <Panel title="Quỹ phòng và giá gửi kênh">
      <Table columns={['Hạng phòng', 'Phòng có thể bán', 'Gói giá', 'Giá / đêm']} rows={day?.roomTypes.map((row) => ({
        id: row.roomType, cells: [row.roomType, row.available, row.ratePlan, money(row.rate, snapshot?.currency)],
      })) ?? []} />
    </Panel>}
    {tab === 'logs' && <Panel title="ChannelSyncLogs">
      <Table columns={['Thời gian', 'Cơ sở', 'Kết nối', 'Tác vụ', 'Trạng thái', 'Chi tiết']} rows={data.logs.filter((row) => inProperty(row.propertyId)).map((row) => ({
        id: row.id, alert: row.status === 'FAILED', cells: [when(row.createdAt), propertyName(properties, row.propertyId),
          data.connections.find((connection) => connection.code === row.provider)?.name ?? row.provider,
          `${labelOf(row.operation)} · ${labelOf(row.trigger)}`, labelOf(row.status), row.message],
      }))} />
    </Panel>}
  </>;
}

