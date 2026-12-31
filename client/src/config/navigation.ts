import { Activity, BarChart3, BedDouble, Building2, CalendarCheck, ClipboardList, Coffee, Compass, ConciergeBell, MessageCircle, FileText, GitBranch, KeyRound,
  LayoutDashboard, LucideIcon, Package, Receipt, ShieldCheck, Users, Wallet, Workflow } from 'lucide-react';
import { UserPersona } from '../types/maisonan';
import { Language, translate } from './language';

const ops = 'operations:read';
const finance = 'finance:read';
interface NavItem { id: string; icon: LucideIcon; labels: [string, string]; permissions: string[] }
interface NavGroup { id: string; labels: [string, string]; items: NavItem[] }
const nav = (id: string, icon: LucideIcon, vi: string, en: string, ...permissions: string[]): NavItem => ({
  id, icon, labels: [vi, en], permissions,
});
const groups: NavGroup[] = [
  { id: 'overview', labels: ['Tổng quan', 'Overview'], items: [nav('dashboard', LayoutDashboard, 'Tổng quan (Dashboard điều hành)', 'Executive Dashboard', 'dashboard:read')] },
  { id: 'organization', labels: ['Tổ chức', 'Organization'], items: [nav('organization', Building2, 'Cấu trúc Tổ chức', 'Organization Structure', 'organization:read')] },
  { id: 'operations', labels: ['Vận hành', 'Operations'], items: [
    nav('reservations', CalendarCheck, 'Đặt phòng (Lẻ & Đoàn)', 'Individual & Group Reservations', ops),
    nav('front-desk', KeyRound, 'Lễ tân (Check-in/out)', 'Front Desk', ops),
    nav('rooms', BedDouble, 'Sơ đồ Phòng & Giá', 'Rooms & Rates', ops),
    nav('housekeeping', ClipboardList, 'Buồng phòng & Kỹ thuật', 'Housekeeping & Engineering', ops),
    nav('services', ConciergeBell, 'Dịch vụ & Sự kiện MICE', 'Services & MICE', ops),
    nav('experiences', Coffee, 'Dịch vụ & Tiện ích', 'Experiences & Amenities', ops),
    nav('touchpoints', ConciergeBell, 'Điểm chạm QR Dịch vụ', 'QR Service Touchpoints', ops),
  ] },
  { id: 'business', labels: ['Kinh doanh', 'Business'], items: [
    nav('guests', Users, 'Khách hàng & Loyalty', 'Guests & Loyalty', ops),
    nav('pulse', MessageCircle, 'Phản hồi & SEO Google', 'Feedback & Google SEO', ops),
    nav('billing', Receipt, 'Hóa đơn & Thanh toán', 'Billing & Payments', ops, finance),
    nav('inventory', Package, 'Quản lý Kho', 'Inventory', ops),
    nav('finance', BarChart3, 'Tài chính & Doanh thu', 'Finance & Revenue', finance),
    nav('workforce', Wallet, 'Nhân sự & Tính lương', 'Workforce & Payroll', 'dashboard:read'),
  ] },
  { id: 'insights', labels: ['Phân tích & Tự động hóa', 'Insights & Automation'], items: [
    nav('reports', Activity, 'Báo cáo & Phân tích', 'Reports & Analytics', finance),
    nav('automation', Workflow, 'Trung tâm Tự động hóa', 'Automation Center', 'intelligence:read'),
    nav('intelligence', Compass, 'Trung tâm Điều phối', 'Intelligence Center', 'intelligence:read'),
  ] },
  { id: 'administration', labels: ['Quản trị', 'Administration'], items: [
    nav('channels', GitBranch, 'Kết nối Kênh bán (OTA)', 'Channel & Integration Hub', 'integrations:read'),
    nav('accounts', ShieldCheck, 'Quản trị Tài khoản', 'Account Administration', 'admin:rbac'),
    nav('audit', FileText, 'Nhật ký Kiểm toán', 'Audit Logs', 'admin:audit'),
  ] },
];

export const organizationLabels = {
  GROUP: 'Cấu trúc Tập đoàn & Cơ sở', BRAND: 'Thương hiệu & Cơ sở', PROPERTY: 'Thông tin Cơ sở',
};

export function navigationFor(scope: UserPersona['scopeLevel'], permissions: string[], role: UserPersona['roleCode'], language: Language = 'vi') {
  const t = translate(language);
  const restricted = permissions.filter(p=>p.startsWith('desk:')).map(p=>p.slice(5));
  return groups.map((group) => ({
    id: group.id, label: t(...group.labels),
    items: group.items.filter((item) => (!restricted.length || restricted.includes(item.id)) && item.permissions.some((permission) => permissions.includes(permission)) &&
      (item.id !== 'accounts' || (scope === 'GROUP' && role === 'GROUP_OWNER')))
      .map((item) => ({ ...item, label: t(...item.labels) })),
  })).filter((group) => group.items.length);
}
