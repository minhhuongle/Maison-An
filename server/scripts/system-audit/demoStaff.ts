import { IDS } from '../../src/dataAccess/seed/hospitalitySeed';

export const demoStaff = [
  { id: 'demo-staff-001', email: 'minh.tran@luxora.vn', fullName: 'Trần Nhật Minh',
    title: 'Chief Executive Officer / Group Owner', roleCode: 'GROUP_OWNER', scopeLevel: 'GROUP' },
  { id: 'demo-staff-002', email: 'linh.nguyen@luxora.vn', fullName: 'Nguyễn Phương Linh',
    title: 'VP of Aurelia Grand Brand', roleCode: 'BRAND_MANAGER', scopeLevel: 'BRAND', brandId: IDS.BRAND_GRAND },
  { id: 'demo-staff-003', email: 'hai.le@luxora.vn', fullName: 'Lê Quang Hải',
    title: 'General Manager — Saigon', roleCode: 'PROPERTY_GM', scopeLevel: 'PROPERTY', propertyId: IDS.PROP_SAIGON },
  { id: 'demo-staff-006', email: 'anh.pham@luxora.vn', fullName: 'Phạm Ngọc Anh',
    title: 'Executive Housekeeper — Phú Quốc', roleCode: 'DEPARTMENT_MANAGER', scopeLevel: 'PROPERTY', propertyId: IDS.PROP_PHUQUOC, department: 'Housekeeping' },
  { id: 'demo-staff-029', email: 'dat.vo@luxora.vn', fullName: 'Võ Thành Đạt',
    title: 'Front Desk Officer — Hanoi', roleCode: 'STAFF', scopeLevel: 'PROPERTY', propertyId: IDS.PROP_HANOI, department: 'Front Office' },
  { id: 'demo-staff-008', email: 'chau.dang@luxora.vn', fullName: 'Đặng Bảo Châu',
    title: 'Finance & Auditor', roleCode: 'FINANCE_AUDITOR', scopeLevel: 'GROUP' },
] as const;

export const legacyDemoEmail = (id: string) => 'audit-staff-' + id.split('-').at(-1) + '@example.com';
export const demoStaffById = new Map<string, typeof demoStaff[number]>(demoStaff.map((account) => [account.id, account]));

