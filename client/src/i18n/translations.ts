import { administrationTranslations } from './administrationTranslations';
import { billingTranslations } from './billingTranslations';
import { experienceOpsTranslations } from './experienceOpsTranslations';
import { experienceTranslations } from './experienceTranslations';
import { businessTranslations } from './businessTranslations';
import { locales, Language } from './locales';
import { payrollTranslations } from './payrollTranslations';
import { propertyTranslations } from './propertyTranslations';
import { shellTranslations } from './shellTranslations';
import { statusTranslations } from './statusTranslations';
import { stayTranslations } from './stayTranslations';

const codes = Object.keys(locales) as Language[];
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
export const translations = Object.fromEntries(codes.map((language) => [language, new Map<string, string>()])) as Record<Language, Map<string, string>>;

const sourceCatalogs = [shellTranslations, stayTranslations, propertyTranslations, statusTranslations, businessTranslations, payrollTranslations, administrationTranslations, experienceTranslations, experienceOpsTranslations, billingTranslations];
for (const catalog of sourceCatalogs) {
  for (const line of catalog.split('\n')) {
    const [en, fr, ja, ko, zh] = line.split('|');
    const key = normalize(en);
    for (const [language, value] of Object.entries({ en, fr, ja, ko, zh })) {
      if (value) translations[language as Language].set(key, value);
    }
  }
}

// Pair messages from older views carry their own Vietnamese source copy.
const aliases: Record<string, string> = {
  "Tên hiển thị": "Display name",
  "Tên pháp nhân": "Legal name",
  "Trụ sở": "Headquarters",
  "Ngày": "Date",
  "Đã đặt": "On the books",
  "Công suất": "Occupancy",
  "Doanh thu": "Revenue",
  "Định biên": "Staffing",
  "Tác nhân & Nhật ký": "Agents & logs",
  "Dự báo & Đề xuất": "Forecasts & recommendations",
  "Phát hiện rủi ro": "Risk detection",
  "Độ chính xác dự báo công suất": "Occupancy forecast accuracy",
  "Độ chính xác": "Accuracy",
  "Sai số trung bình": "Mean error",
  "Mẫu kiểm định": "Validation samples",
  "Dữ liệu gần nhất": "Latest data",
  "Tác nhân": "Agent",
  "API nội bộ": "Internal API",
  "Chế độ": "Mode",
  "Kết quả": "Result",
  "Người dùng": "User",
  "Thời lượng": "Duration",
  "Thời điểm": "Timestamp",
  "Sự kiện": "Event",
  "Người duyệt": "Reviewer",
  "Tham chiếu": "Reference",
  "Ghi chú": "Notes",
  "Cơ sở dự báo": "Forecast property",
  "Đề xuất hành động": "Recommendations",
  "Tín hiệu cần Finance/Auditor kiểm tra": "Signals for finance or audit review",
  "Tín hiệu": "Signal",
  "Ghi nhận": "Record",
  "Kiểm tra": "Review",
  "Chờ kiểm tra": "Awaiting review",
  "Hoàn tiền": "Refund",
  "Chênh lệch giá": "Rate discrepancy",
  "Hủy OTA": "OTA cancellation",
  "Lưu kết quả kiểm tra": "Record review",
  "Đọc": "Read",
  "Soạn nháp": "Draft",
  "Ghi sau phê duyệt": "Write after approval",
  "Có lỗi": "Failed",
  "Sẵn sàng": "Ready",
  "Thành công": "Success",
  "Đã phê duyệt": "Approved",
  "Đã thực thi": "Executed",
  "Đã từ chối": "Rejected",
  "Thực thi lỗi": "Execution failed",
  "Phê duyệt đề xuất": "Proposal approved",
  "Từ chối đề xuất": "Proposal rejected",
  "Áp dụng đề xuất": "Proposal applied",
  "Thực thi gặp lỗi": "Execution failed",
  "Kiểm tra tín hiệu": "Risk reviewed",
  "Chỉnh sửa phân quyền": "Edit permissions",
  "Phê duyệt đăng ký": "Approve registration",
  "Từ chối đăng ký": "Reject registration",
  "Đá / Khóa tài khoản": "Suspend account",
  "Xóa tài khoản": "Delete account",
  "Mở khóa tài khoản": "Reactivate account",
  "Xác nhận từ chối": "Confirm rejection",
  "Xác nhận khóa": "Confirm suspension",
  "Xác nhận xóa": "Confirm deletion",
  "Xác nhận mở khóa": "Confirm reactivation",
  "Chức danh": "Job title",
  "Họ và tên": "Full name",
  "Email": "Email",
  "Mật khẩu": "Password",
  "Bộ phận": "Department",
  "Tài khoản": "Account",
  "Vai trò & phạm vi": "Roles & scope",
  "Trạng thái": "Status",
  "Thao tác": "Actions",
  "Tất cả": "All",
  "Đề nghị": "Requested",
  "Xóa": "Delete",
  "Chỉnh sửa": "Edit",
  "Mở khóa": "Reactivate",
  "Tài khoản có thể đăng nhập lại với phân quyền đã lưu.": "The account can sign in again with its saved permissions.",
  "Yêu cầu đăng ký sẽ bị từ chối và tài khoản sẽ được lưu ở trạng thái đã khóa.": "The registration will be rejected and the account kept suspended.",
  "Tài khoản sẽ bị khóa, mọi phiên hiện tại bị thu hồi và hồ sơ kiểm toán được lưu.": "This will suspend the account, revoke current sessions and retain the audit record.",
  "Tài khoản đang bị khóa. Vui lòng liên hệ Quản trị viên.": "Your account is suspended.",
  "Mã khởi tạo hệ thống không hợp lệ.": "The setup code is invalid.",
  "Hệ thống cần được khởi tạo lần đầu.": "You need to set up the system first.",
  "Hệ thống đã được khởi tạo. Hãy gửi yêu cầu đăng ký.": "The system is already set up. Please submit a registration request.",
  "Chọn vai trò, cơ sở và bộ phận hợp lệ.": "Select a valid role, property and department.",
  "Mã đăng ký nội bộ không hợp lệ.": "The enrollment code is invalid.",
  "Cơ sở không còn nhận đăng ký.": "This property no longer accepts registrations.",
  "Đang xử lý…": "Processing…",
  "Ghi chú bắt buộc": "Required note",
  "Ghi chú phê duyệt": "Approval note",
  "Mã phê duyệt cá nhân": "Personal approval code",
  "Xác nhận phê duyệt đề xuất": "Confirm proposal approval",
  "Xác nhận từ chối đề xuất": "Confirm proposal rejection",
  "Phê duyệt phiếu đề xuất": "Approve request",
  "Phê duyệt và thực thi": "Approve and execute",
  'Phiên đăng nhập đã kết thúc.': 'Your session has ended.',
  'Vui lòng đăng nhập.': 'Please sign in.',
  'Email hoặc mật khẩu không hợp lệ.': 'Invalid email or password.',
  'Email này đã có tài khoản.': 'This email address is already registered.',
  'Tài khoản của bạn đang chờ Quản trị viên phê duyệt phân quyền': 'Your account is awaiting administrator approval.',
  'Tài khoản đã bị khóa.': 'Your account is suspended.',
  'Mật khẩu xác nhận chưa khớp.': 'Password confirmation does not match.',
  'Mật khẩu vượt quá 72 byte.': 'Password must be 72 bytes or less.',
  'Không thể kết nối dịch vụ xác thực.': 'Unable to connect to the authentication service.',
  'Kiểm tra họ tên, email và mật khẩu từ 10 ký tự, tối đa 72 byte.': 'Check your full name and email. The password must be at least 10 characters and no more than 72 bytes.',
  'Vui lòng thử lại sau 15 phút.': 'Please try again in 15 minutes.',
  'Ngôn ngữ không được hỗ trợ.': 'This language is not supported.',
  'Lễ tân': 'Front Desk',
  'Buồng phòng': 'Housekeeping',
  'Nhân viên dịch vụ': 'Service staff',
  'Quản lý': 'Management',
  'Phòng': 'Room',
  'Đang tải': 'Loading',
  'Đang tải tài khoản': 'Loading accounts…',
  'Lọc tài khoản theo trạng thái': 'Filter accounts by status',
  'Đang tải tổ chức': 'Loading organization…',
  'Lọc trạng thái phòng': 'Filter room status',
  'Lọc số phòng / khách...': 'Find a room or guest…',
  'Đóng': 'Close',
  'Làm mới': 'Refresh',
  'Hủy': 'Cancel',
  'Phê duyệt': 'Approve',
  'Từ chối': 'Reject',
  'Lưu thay đổi': 'Save changes',
  'Đang hoạt động': 'Active',
  'Chờ phê duyệt': 'Pending approval',
  'Đã khóa': 'Suspended',
  'Bảng điều hành': 'Dashboard',
  'ToolExecutions': 'Tool executions',
  'AuditLogs': 'Audit Logs',
  'ChannelSyncLogs': 'Channel Sync History',
  'Khách sạn đô thị': 'City hotel',
  'Khu nghỉ dưỡng': 'Resort',
  'Khách sạn boutique': 'Boutique hotel',
};

const vietnameseLabels: Record<string, string> = {
  'Front Office': 'Lễ tân', 'Housekeeping': 'Buồng phòng', 'Food & Beverage': 'Ẩm thực',
  'Engineering': 'Kỹ thuật', 'Management': 'Quản lý', 'Administration and Finance': 'Hành chính và tài chính',
  ToolExecutions: 'Nhật ký thực thi', AuditLogs: 'Nhật ký kiểm toán', ChannelSyncLogs: 'Nhật ký đồng bộ kênh',
};
for (const [source, vietnamese] of Object.entries(vietnameseLabels)) translations.vi.set(normalize(source), vietnamese);

export function translatedText(value: string, language: Language): string {
  if (!value.trim()) return value;
  const possibleKey = value.trim();
  const key = normalize(Object.prototype.hasOwnProperty.call(aliases, possibleKey) ? aliases[possibleKey] : possibleKey);
  const message = translations[language].get(key);
  if (!message) return language === 'vi' ? value : translations.en.get(key) ?? value;
  return value.slice(0, value.indexOf(possibleKey)) + message + value.slice(value.indexOf(possibleKey) + possibleKey.length);
}

export function translate(language: Language) {
  return (vi: string, en: string) => language === 'vi' ? vi : language === 'en' ? en : translatedText(en, language);
}

const roleAndWorkflowLabels: Record<string, [string, string]> = {
  GROUP_OWNER: ['Chủ tập đoàn', 'Group Owner'], BRAND_MANAGER: ['Quản lý thương hiệu', 'Brand Manager'],
  PROPERTY_GM: ['Tổng quản lý cơ sở', 'Property General Manager'], DEPARTMENT_MANAGER: ['Trưởng bộ phận', 'Department Head'],
  DEPT_MANAGER: ['Trưởng bộ phận', 'Department Head'], FINANCE_AUDITOR: ['Kiểm toán tài chính', 'Finance Auditor'],
  STAFF: ['Nhân viên nghiệp vụ', 'Frontline Staff'],
  RECEIPT: ['Nhập kho', 'Receipt'], ISSUE: ['Xuất kho', 'Issue'], STOCK_TRANSFER: ['Chuyển kho', 'Stock transfer'],
  AUTO: ['Tự động', 'Automatic'], MANUAL: ['Thủ công', 'Manual'],
  OTA: ['Phân phối phòng', 'Room distribution'], PAYMENT: ['Thanh toán', 'Payment'], POS: ['Điểm bán hàng', 'Point of sale'], DEVICE: ['Thiết bị', 'Device'],
  AVAILABILITY_RATES: ['Quỹ phòng và giá', 'Availability & rates'], HEALTH_CHECK: ['Kiểm tra kết nối', 'Connection check'],
  TRANSPORT: ['Đưa đón', 'Transfer'], TAX: ['Thuế', 'Tax'],
};

export function termsTranslation(code: string, language: Language) {
  const pair = Object.prototype.hasOwnProperty.call(roleAndWorkflowLabels, code) ? roleAndWorkflowLabels[code] : undefined;
  return pair ? translate(language)(...pair) : undefined;
}

