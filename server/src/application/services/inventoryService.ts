import { randomUUID } from 'node:crypto';
import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repository } from '../../dataAccess/repositories/hospitalityRepository';
import { ResolvedScope } from '../../domain/services/rbacPolicy';
import { assertPropertyInScope, assertWritePermission, NotFoundError, ValidationError } from './operationsService';
import { BusinessInput, choice, field, integer, optionalField } from './businessValidation';

const categories = ['AMENITIES', 'FNB', 'HOUSEKEEPING'] as const;
interface InventoryItem {
  propertyId: string;
  sku: string;
  name: string;
  category: typeof categories[number];
  quantity: number;
  minStockThreshold: number;
  unit: string;
}
interface StockMovement {
  id: string;
  propertyId: string;
  destinationId?: string;
  sku: string;
  kind: 'RECEIPT' | 'ISSUE' | 'TRANSFER';
  quantity: number;
  note: string;
  actor: string;
  createdAt: string;
}

class InventoryService {
  private get items() { return workspaceAttribute<InventoryItem[]>('inventoryService/items', () => repository.getProperties().flatMap(({ id }) => [
    { propertyId: id, sku: 'AM-001', name: 'Bộ đồ dùng phòng', category: 'AMENITIES', quantity: 48, minStockThreshold: 50, unit: 'bộ' },
    { propertyId: id, sku: 'FB-001', name: 'Nước khoáng', category: 'FNB', quantity: 240, minStockThreshold: 60, unit: 'chai' },
    { propertyId: id, sku: 'HK-001', name: 'Khăn tắm cotton', category: 'HOUSEKEEPING', quantity: 100, minStockThreshold: 25, unit: 'chiếc' },
  ])); }
  private get movements() { return workspaceAttribute<StockMovement[]>('inventoryService/movements', () => []); }

  public workspace(scope: ResolvedScope) {
    const allowed = new Set(scope.allowedPropertyIds);
    const items = this.items.filter((item) => allowed.has(item.propertyId))
      .map((item) => ({ ...item, lowStock: item.quantity <= item.minStockThreshold }));
    const movements = this.movements
      .filter((movement) => allowed.has(movement.propertyId) || allowed.has(movement.destinationId ?? ''))
      .map(({ propertyId, destinationId, ...movement }) => ({
        ...movement,
        propertyId: allowed.has(propertyId) ? propertyId : undefined,
        destinationId: destinationId && allowed.has(destinationId) ? destinationId : undefined,
        externalSource: !allowed.has(propertyId),
        externalDestination: Boolean(destinationId && !allowed.has(destinationId)),
      }));
    return { items, movements, categories };
  }

  public saveItem(scope: ResolvedScope, input: BusinessInput) {
    const propertyId = this.writableProperty(scope, input);
    const sku = field(input, 'sku', 40).toUpperCase();
    const name = field(input, 'name', 150);
    const category = choice(input, 'category', categories);
    const unit = field(input, 'unit', 30);
    const minStockThreshold = integer(input, 'minStockThreshold', 0);
    const existing = this.items.find((item) => item.propertyId === propertyId && item.sku === sku);
    if (existing && existing.quantity > 0 && existing.unit !== unit) {
      throw new ValidationError('Cần đưa tồn kho về 0 trước khi đổi đơn vị tính.');
    }
    const item = { propertyId, sku, name, category, unit, minStockThreshold, quantity: existing?.quantity ?? 0 };
    if (existing) Object.assign(existing, item);
    else this.items.push(item);
    return item;
  }

  public recordMovement(scope: ResolvedScope, input: BusinessInput) {
    const propertyId = this.writableProperty(scope, input);
    const sku = field(input, 'sku', 40).toUpperCase();
    const kind = choice(input, 'kind', ['RECEIPT', 'ISSUE', 'TRANSFER'] as const);
    const quantity = integer(input, 'quantity');
    const note = optionalField(input, 'note');
    const item = this.items.find((row) => row.propertyId === propertyId && row.sku === sku);
    if (!item) throw new NotFoundError('SKU chưa có trong danh mục cơ sở.');
    if (kind !== 'RECEIPT' && item.quantity < quantity) throw new ValidationError('Tồn kho không đủ.');
    const destinationId = kind === 'TRANSFER' ? field(input, 'destinationId', 100) : undefined;
    let destination: InventoryItem | undefined;
    if (destinationId) {
      assertPropertyInScope(scope, destinationId);
      if (propertyId === destinationId) throw new ValidationError('Kho nhận phải thuộc cơ sở khác.');
      destination = this.items.find((row) => row.propertyId === destinationId && row.sku === sku);
      if (destination && (destination.unit !== item.unit || destination.category !== item.category)) {
        throw new ValidationError('Đơn vị tính hoặc nhóm của SKU tại kho nhận không khớp.');
      }
    }
    const resultingStock = kind === 'RECEIPT' ? item.quantity + quantity : item.quantity - quantity;
    if (resultingStock > 1_000_000_000 || (destination?.quantity ?? 0) + quantity > 1_000_000_000) {
      throw new ValidationError('Số dư kho vượt giới hạn.');
    }
    const movement = { id: randomUUID(), propertyId, destinationId, sku, kind, quantity, note, actor: scope.user.fullName, createdAt: new Date().toISOString() };
    item.quantity = resultingStock;
    if (destination) destination.quantity += quantity;
    else if (destinationId) this.items.push({ ...item, propertyId: destinationId, quantity });
    this.movements.unshift(movement);
    return movement;
  }

  private writableProperty(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền cập nhật kho.');
    const propertyId = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, propertyId);
    return propertyId;
  }
}
export const inventoryService = new InventoryService();

