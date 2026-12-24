import { LocaleText } from '../../config/language';
import { useState } from 'react';
import { InventoryWorkspace } from '../../types/business';
import { Form, Input, num, optionsOf, Panel, propertyName, secondaryClass, Select, str, Table, Tabs, useBusinessFormat } from './BusinessControls';
import type { ViewProps } from './BusinessWorkspace';

export function InventoryView({ data, properties, canWrite, busy, act }: ViewProps<InventoryWorkspace>) {
  const { labelOf, when } = useBusinessFormat();
  const [tab, setTab] = useState<'catalog' | 'movements'>('catalog');
  const [property, setProperty] = useState('');
  const [kind, setKind] = useState('RECEIPT');
  const [editing, setEditing] = useState('');
  const propertyId = properties.some(({ id }) => id === property) ? property : properties[0]?.id ?? '';
  const atProperty = data.items.filter((item) => item.propertyId === propertyId);
  const item = atProperty.find((row) => row.sku === editing);
  const movementKinds = properties.length > 1 ? ['RECEIPT', 'ISSUE', 'TRANSFER'] : ['RECEIPT', 'ISSUE'];
  return <>
    <Tabs value={tab} onChange={setTab} items={[['catalog', 'Danh mục & tồn kho'], ['movements', 'Phiếu nhập / xuất / chuyển']]} />
    {tab === 'catalog' ? <>
      <Panel title={`Tồn kho · ${data.items.filter((row) => row.lowStock).length} mặt hàng chạm ngưỡng`}>
        <Table columns={['SKU', 'Vật tư', 'Nhóm', 'Cơ sở', 'Tồn kho', 'Ngưỡng tối thiểu', 'Tình trạng', 'Thao tác']} rows={data.items.map((row) => ({
          id: row.propertyId + '/' + row.sku, alert: row.lowStock,
          cells: [row.sku, row.name, labelOf(row.category), propertyName(properties, row.propertyId), `${row.quantity} ${row.unit}`, row.minStockThreshold,
            row.lowStock ? 'Cần bổ sung' : 'Đủ tồn',
            canWrite ? <button className={secondaryClass} disabled={busy} onClick={() => { setProperty(row.propertyId); setEditing(row.sku); }}><LocaleText vi={"Sửa"} en={"Edit"} /></button> : '—'],
        }))} />
      </Panel>
      {canWrite && propertyId && <Panel title={item ? `Cập nhật ${item.sku}` : 'Thêm vật tư'}>
        <Form key={propertyId + '/' + (item?.sku ?? '')} busy={busy} label={item ? 'Lưu vật tư' : 'Thêm vào danh mục'} onSubmit={(form) => void act('item', {
          propertyId, sku: item?.sku ?? str(form, 'sku'), name: str(form, 'name'), category: str(form, 'category'),
          unit: str(form, 'unit'), minStockThreshold: num(form, 'minStockThreshold'),
        })}>
          <Select name="propertyId" label="Cơ sở" options={properties} value={propertyId} onChange={(id) => { setProperty(id); setEditing(''); }} />
          {!item && <Input name="sku" label="SKU" maxLength={40} />}
          <Input name="name" label="Tên vật tư" defaultValue={item?.name} />
          <Select name="category" label="Nhóm vật tư" options={optionsOf(data.categories)} defaultValue={item?.category} />
          <Input name="unit" label="Đơn vị tính" defaultValue={item?.unit} maxLength={30} />
          <Input name="minStockThreshold" label="Ngưỡng tồn tối thiểu" defaultValue={item?.minStockThreshold ?? 0} type="number" min={0} max={1_000_000_000} />
        </Form>
        {item && <button className={secondaryClass + ' mt-2'} onClick={() => setEditing('')}><LocaleText vi={"Thêm vật tư khác"} en={"Add another item"} /></button>}
      </Panel>}
    </> : <>
      {canWrite && propertyId && <Panel title="Lập phiếu kho">
        <Form busy={busy} submitDisabled={!atProperty.length} label="Ghi sổ phiếu" onSubmit={(form) => void act('movement', {
          propertyId, sku: str(form, 'sku'), kind, destinationId: str(form, 'destinationId'), quantity: num(form, 'quantity'), note: str(form, 'note'),
        })}>
          <Select name="propertyId" label={kind === 'RECEIPT' ? 'Cơ sở nhận' : 'Cơ sở xuất'} options={properties} value={propertyId} onChange={setProperty} />
          <Select name="kind" label="Loại phiếu" options={optionsOf(movementKinds)} value={kind} onChange={setKind} />
          <Select key={propertyId} name="sku" label="Vật tư" placeholder="Chọn SKU" options={atProperty.map((row) => ({ id: row.sku, name: `${row.sku} · ${row.name} (${row.quantity} ${row.unit})` }))} />
          {kind === 'TRANSFER' && <Select name="destinationId" label="Cơ sở nhận" placeholder="Chọn cơ sở" options={properties.filter(({ id }) => id !== propertyId)} />}
          <Input name="quantity" label="Số lượng" type="number" min={1} max={1_000_000_000} />
          <Input name="note" label="Ghi chú phiếu" maxLength={500} required={false} />
        </Form>
        {!atProperty.length && <p className="mt-2 text-sm text-slate-500"><LocaleText vi={"Thêm vật tư vào danh mục trước khi ghi sổ."} en={"Add an item to the catalog before posting a movement."} /></p>}
      </Panel>}
      <Panel title="Lịch sử phiếu kho">
        <Table columns={['Thời gian', 'Loại phiếu', 'SKU', 'Số lượng', 'Cơ sở ghi phiếu', 'Cơ sở nhận chuyển', 'Người lập', 'Ghi chú']} rows={data.movements.map((row) => ({
          id: row.id, cells: [when(row.createdAt), labelOf(row.kind), row.sku, row.quantity, row.externalSource ? 'Cơ sở ngoài phạm vi' : propertyName(properties, row.propertyId),
            row.externalDestination ? 'Cơ sở ngoài phạm vi' : propertyName(properties, row.destinationId), row.actor, row.note || '—'],
        }))} />
      </Panel>
    </>}
  </>;
}

