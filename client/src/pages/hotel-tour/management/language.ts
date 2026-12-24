export type Lang = 'vi' | 'en';
export type Copy = readonly [string, string];
export const pick = (lang: Lang, copy: Copy) => copy[lang === 'vi' ? 0 : 1];
export const budgetLabels = {
  marketing: ['Tiếp thị','Marketing'], food: ['Ẩm thực & Rooftop','F&B and Rooftop'], staff: ['Nhân sự','Staffing'],
  care: ['Trải nghiệm khách','Guest experience'], crm: ['Khách hàng thân thiết','CRM'], reserve: ['Dự phòng','Contingency'],
} as const;
export const endings: Copy[] = [['Quản trị xuất sắc','Outstanding management'],['Tăng trưởng tích cực','Successful growth'],
  ['Doanh thu chưa chuyển thành lợi nhuận','Revenue without profit'],['Quá tải vận hành','Operational overload'],
  ['Khủng hoảng trải nghiệm khách','Guest experience crisis'],['Chiến dịch chưa đạt','Failed campaign']];
export const incidentLabels: Copy[] = [['Sân thượng quá tải','Rooftop overload'],['Khách lưu trú phản ánh về hồ bơi','Resident pool complaint'],
  ['Hai nhân viên cần nghỉ đột xuất','Two staff requested emergency leave'],['Thiếu nguyên liệu trà chiều','Afternoon tea stock shortage'],
  ['Tiếp thị chuyển đổi thấp','Campaign conversion below plan'],['Khách VIP đến sớm','VIP guest arrives early'],
  ['Điều hòa gặp sự cố','Air conditioning fault'],['Khách thắc mắc hóa đơn','Billing dispute'],
  ['Khách chờ quá lâu','Service wait complaint'],['Lượng khách đoàn tăng','Surge in group bookings']];
