import { baseline, breakEven, summarize, type Campaign } from './engine';
import { pick, type Copy, type Lang } from './language';

type Tool = 'overview' | 'break_even' | 'staff' | 'services' | 'risks' | 'minutes';
type Agent = { id: `SIM-H${number}`; department: Copy; goal: Copy; style: Copy; tool: Tool; keywords: RegExp };
export const agents: Agent[] = [
  { id:'SIM-H0', department:['Lumi · Trợ lý điều hành','Lumi · Executive assistant'], goal:['Tổng hợp và điều phối','Summarize and coordinate'], style:['Súc tích','Concise'], tool:'overview', keywords:/lumi|tổng hợp|summary|phân tích|overview|doanh thu|revenue/i },
  { id:'SIM-H1', department:['Lễ tân & Đặt phòng','Front office and reservations'], goal:['Kiểm soát phòng và lượt đến','Balance arrivals and room stock'], style:['Cụ thể','Practical'], tool:'overview', keywords:/lễ tân|công suất|occupancy|rooms|check.in/i },
  { id:'SIM-H2', department:['Buồng phòng','Housekeeping'], goal:['Bàn giao phòng sạch đúng giờ','Deliver clean rooms on time'], style:['Thận trọng','Careful'], tool:'staff', keywords:/buồng|vệ sinh|housekeep/i },
  { id:'SIM-H3', department:['Ẩm thực','Food & Beverage'], goal:['Tăng doanh thu dịch vụ trong giới hạn bếp','Grow services within kitchen capacity'], style:['Chủ động','Proactive'], tool:'services', keywords:/ẩm thực|trà|bếp|tea|restaurant|kitchen|f&b/i },
  { id:'SIM-H4', department:['Hồ bơi & Rooftop','Recreation and Rooftop'], goal:['Giữ sức chứa cho khách lưu trú','Protect capacity for staying guests'], style:['Chú ý sức chứa','Capacity-aware'], tool:'services', keywords:/pool|hồ bơi|rooftop|cabana/i },
  { id:'SIM-H5', department:['Trải nghiệm khách','Guest experience'], goal:['Cải thiện hài lòng và giữ khách','Improve satisfaction and retention'], style:['Đồng cảm','Empathetic'], tool:'risks', keywords:/khách hàng|hài lòng|loyalty|satisfaction|crm|vip/i },
  { id:'SIM-H6', department:['Tài chính','Finance'], goal:['Bảo vệ lợi nhuận và ngân sách','Protect profit and budget'], style:['Dựa vào số liệu','Evidence-led'], tool:'break_even', keywords:/hòa vốn|hoà vốn|tài chính|finance|break.even|profit|lợi nhuận/i },
  { id:'SIM-H7', department:['An ninh & Kỹ thuật','Security and facilities'], goal:['Giải quyết sự cố trong ca','Resolve incidents within shift'], style:['Điềm tĩnh','Calm'], tool:'risks', keywords:/an ninh|bảo trì|facilit|security|điều hòa/i },
  { id:'SIM-H8', department:['Kinh doanh & Tiếp thị','Sales and marketing'], goal:['Tăng doanh thu kênh bán','Grow channel revenue'], style:['Hướng tăng trưởng','Growth-focused'], tool:'overview', keywords:/sales|marketing|tiếp thị|quảng cáo|giảm giá|discount/i },
  { id:'SIM-H9', department:['Thương hiệu & PR','Brand and PR'], goal:['Giữ định vị khách sạn 5 sao','Protect five-star positioning'], style:['Cân nhắc danh tiếng','Reputation-aware'], tool:'risks', keywords:/thương hiệu|brand|reputation|đánh giá/i },
  { id:'SIM-H10', department:['Nhân sự','Human resources'], goal:['Đáp ứng tải việc và giờ nghỉ','Balance workload and rest'], style:['Chú trọng đội ngũ','People-focused'], tool:'staff', keywords:/nhân sự|staff|workload|nghỉ|lịch ca/i },
  { id:'SIM-H11', department:['Nghiên cứu thị trường','Market research'], goal:['Đối chiếu giả định nhu cầu','Compare demand assumptions'], style:['Chú thích giả định','Explicit assumptions'], tool:'overview', keywords:/thị trường|market|đối thủ|competitor/i },
  { id:'SIM-H12', department:['Thư ký cuộc họp','Meeting secretary'], goal:['Ghi quyết định, chủ việc và hạn','Record decisions, owners and due dates'], style:['Theo cấu trúc','Structured'], tool:'minutes', keywords:/biên bản|thư ký|minutes|follow.up/i },
];
export const speaking = [agents[8], agents[9], agents[6], agents[3], agents[2], agents[10]];
const proposals: Record<string, Copy> = {
  'SIM-H8':['Đề xuất thử giảm 15% giá phòng. Aurelia Summer Escape xin 150 triệu cho quảng cáo, đối tác nội dung, sáng tạo, CRM và trang chiến dịch.',
    'Test a 15% rate cut. Aurelia Summer Escape requests VND 150m for ads, partnerships, production, CRM and the campaign page.'],
  'SIM-H9':['Tôi phản đối giảm giá đại trà. Hãy giới hạn ngày trong tuần hoặc giữ giá và bổ sung quyền lợi.',
    'I oppose a blanket discount. Restrict it to weekdays or keep the rate and add benefits.'],
  'SIM-H6':['Tôi cần tính số đêm cần bán để bù doanh thu trước khi chốt giảm giá.',
    'I need the required room nights before supporting a discount.'],
  'SIM-H3':['Thử trà chiều hoặc Day Pass trong bảy ngày. Ưu tiên sức chứa hồ bơi cho khách lưu trú.',
    'Pilot afternoon tea or day passes for seven days. Protect pool capacity for staying guests.'],
  'SIM-H2':['Khi công suất chạm 75%, buồng phòng cần hỗ trợ bàn giao đúng giờ.',
    'At 75% occupancy, housekeeping needs help to turn rooms on time.'],
  'SIM-H10':['Có thể điều ca, bổ sung thời vụ hoặc kết hợp. Chúng ta cần bảo đảm giờ nghỉ giữa các ca.',
    'We can reallocate shifts, use temporary staffing or combine both. Preserve rest between shifts.'],
};
export function proposal(agent: Agent, lang: Lang) { return pick(lang, proposals[agent.id] ?? agent.goal); }
export function agentFor(question: string, preferred?: string) {
  return agents.find(({ id }) => id === preferred) ?? agents.slice(1).find(({ keywords }) => keywords.test(question)) ?? agents[0];
}
export function numbers(lang: Lang) {
  const locale = lang === 'vi' ? 'vi-VN' : 'en-GB';
  return { money:(n: number) => Math.round(n).toLocaleString(locale) + ' ₫',
    number:(n: number, digits = 1) => n.toLocaleString(locale, { maximumFractionDigits:digits }) };
}
export function answer(state: Campaign, question: string, lang: Lang, preferred?: string) {
  const agent = agentFor(question, preferred);
  const { money, number } = numbers(lang);
  const m = summarize(state), latest = state.days.at(-1), analysis = breakEven();
  let speech: Copy;
  switch (agent.tool) {
    case 'break_even': speech = [
      `ADR sau giảm giá ${money(analysis.discountedAdr)}. Bù doanh thu phòng cần ${number(analysis.occupancy,2)}% công suất, tối thiểu ${analysis.minimumNights} đêm nguyên. Ở 70%, doanh thu phòng là ${money(analysis.roomRevenue)}, hụt ${money(analysis.gap)} trước chi phí.`,
      `Discounted ADR is ${money(analysis.discountedAdr)}. Matching room revenue needs ${number(analysis.occupancy,2)}% occupancy, or ${analysis.minimumNights} whole room nights. At 70%, room revenue is ${money(analysis.roomRevenue)}, a ${money(analysis.gap)} shortfall before costs.`]; break;
    case 'staff': speech = [`Phương án 10, 40 hoặc 60 triệu. Tải việc ${number(latest?.workload ?? 72)}%, ${latest?.availableStaff ?? 48} nhân sự khả dụng.`,
      `Staffing options cost VND 10m, 40m or 60m. Workload is ${number(latest?.workload ?? 72)}% with ${latest?.availableStaff ?? 48} people available.`]; break;
    case 'services': speech = [`Khách Rooftop dự kiến ${latest?.roofGuests ?? 28}, sức chứa ${Math.round(latest?.capacity ?? 38)} và tồn nguyên liệu ${latest?.inventory ?? 89}%.`,
      `Rooftop demand is ${latest?.roofGuests ?? 28} against capacity ${Math.round(latest?.capacity ?? 38)}, with ingredient stock at ${latest?.inventory ?? 89}%.`]; break;
    case 'risks': speech = [`Đang mở ${state.incidents.filter(x => !x.resolved).length} sự cố. Mức hài lòng ${number(m.satisfaction || baseline.satisfaction,2)}/5. Kiểm tra tác động trước khi duyệt.`,
      `There are ${state.incidents.filter(x => !x.resolved).length} open incidents. Satisfaction is ${number(m.satisfaction || baseline.satisfaction,2)}/5. Review impacts before approval.`]; break;
    case 'minutes': speech = [`Đã nghe ${state.reports.length} báo cáo và ghi ${state.notes.length} quyết định được duyệt.`,
      `The minutes include ${state.reports.length} department reports and ${state.notes.length} approved decisions.`]; break;
    default: speech = state.day ? [`Doanh thu lũy kế ${money(m.revenue)}. Công suất ${number(m.occupancy)}%, lợi nhuận ${money(m.profit)}.`,
      `Revenue to date is ${money(m.revenue)}. Occupancy is ${number(m.occupancy)}%, operating profit ${money(m.profit)}.`] :
      ['Doanh thu tháng giảm 16,07% từ 5,6 xuống 4,7 tỷ. Công suất giảm xuống 60%, chi tiêu F&B và Rooftop giảm, mức hài lòng còn 4,3/5.',
        'Monthly revenue fell 16.07% from VND 5.6bn to 4.7bn. Occupancy fell to 60%, F&B and Rooftop softened and satisfaction fell to 4.3/5.'];
  }
  return { agentId: agent.id, speech: pick(lang, speech), tool: agent.tool, requiresManagerApproval: true as const };
}
