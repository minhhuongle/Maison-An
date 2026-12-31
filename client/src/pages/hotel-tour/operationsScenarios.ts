import type { AnimationState } from './animation';
import type { StationId } from './operationsLayout';
import type { Outfit } from './wardrobe';

export type Mode = 'guest' | 'staff' | 'management';
export type StaffRole = 'receptionist' | 'bellboy' | 'housekeeper' | 'bartender' | 'attendant' | 'lifeguard' | 'technician' | 'security' | 'manager';
export const roles: StaffRole[] = ['receptionist','bellboy','housekeeper','bartender','attendant','lifeguard','technician','security'];
export type Decision = { label: string; outcome: string; branch?: StationId };
export type Step = { station: StationId; task: string; dialogue: string; cue: AnimationState; agent?: string; decisions?: Decision[] };
export type Scenario = { id: string; title: string; initial: string; characters: string[]; steps: Step[]; completion: string };
export type OperationsSession = { mode: 'staff' | 'management'; role: StaffRole; scenario: Scenario; index: number; status: 'route' | 'ready' | 'playing' | 'complete';
  uniform: Outfit; outcome?: string; branch?: StationId; elapsed: number };
const step = (station: StationId, task: string, dialogue: string, cue: AnimationState, agent?: string, decisions?: Decision[]): Step =>
  ({ station,task,dialogue,cue,agent,decisions });
const decide = (label: string,outcome: string,branch?: StationId): Decision => ({ label,outcome,branch });
const duty: Record<StaffRole, Step> = {
  receptionist:step('reception-work','Nhận bàn giao quầy','Chào khách, đọc hồ sơ và chuẩn bị cấp thẻ phòng.','USE_COMPUTER','H5'),
  bellboy:step('reception-work','Nhận hành lý','Xác nhận hai kiện hành lý và chuẩn bị xe đẩy.','CARRY_LUGGAGE','H7'),
  housekeeper:step('linen','Kiểm xe buồng phòng','Nhận khăn sạch và danh sách phòng cần làm.','PUSH_CART','H7'),
  bartender:step('bar-work','Mở quầy Sky Bar','Kiểm tra ly, chuẩn bị khay và phục vụ khách đầu ca.','SERVE_GUEST','H7'),
  attendant:step('pool-work','Bổ sung khăn hồ bơi','Đếm khăn, bổ sung tủ và kiểm tra các ghế nghỉ.','SERVE_GUEST','H7'),
  lifeguard:step('pool-work','Nhận ca cứu hộ','Kiểm tra phao, nhìn khắp mặt nước và xác nhận an toàn.','WAVE','H6'),
  technician:step('technical','Kiểm tra thiết bị','Nhận bộ dụng cụ và kiểm tra yêu cầu bảo trì ở phòng 405.','USE_COMPUTER','H7'),
  security:step('clock','Điểm danh an ninh','Kiểm tra lối nhân viên và bàn giao tình trạng ra vào.','TAKE_NOTES','H6'),
  manager:step('executive','Theo dõi đầu ca','Mở báo cáo và xác nhận thực hiện phân công.','USE_COMPUTER','H0'),
};

function briefing(role: StaffRole): Scenario {
  return { id:'SC01', title:'Giao ban đầu ngày', initial:'07:45 · Trước ca sáng. Một đoàn đến lúc 10:30 và hai phòng cần nghiệm thu.',
    characters:['Giám đốc An','Trưởng buồng phòng Mai','Trưởng Lễ tân Huy','Nhân viên ca sáng'], completion:'Đã xác nhận phân công, đến vị trí làm việc và bàn giao ca.', steps:[
      step('clock','Chấm công vào ca','Xác nhận có mặt tại lối nhân viên. Thời điểm này chỉ ghi trong lượt này.','OPEN_DOOR','H4'),
      step('staff-locker','Thay đồng phục','Chọn đồng phục theo bộ phận đã chọn và chuẩn bị vào phòng họp.','CHANGE_CLOTHES'),
      step(role === 'manager' ? 'brief-screen' : 'brief-seat',role === 'manager' ? 'Mở cuộc họp' : 'Tìm ghế trống',
        'Giám đốc An: Mời mọi người ổn định vị trí. Bắt đầu với tình hình khách đến.',role === 'manager' ? 'PRESENT_REPORT' : 'SIT_DOWN','H0'),
      step(role === 'manager' ? 'brief-screen' : 'brief-seat','Nghe báo cáo công suất','H1 dự báo công suất 82%. Huy đề nghị giữ hai phòng sẵn cho lượt đến sớm.','PRESENT_REPORT','H1'),
      step(role === 'manager' ? 'brief-screen' : 'brief-seat','Ghi ý kiến các bộ phận','Mai có hai phòng chờ nghiệm thu. Báo cáo doanh thu minh họa đạt ₫186 triệu. Ghi lại các mốc bàn giao.','TAKE_NOTES','H2'),
      step(role === 'manager' ? 'brief-screen' : 'brief-seat','Xác nhận phương án phân công','H3 đề xuất tăng cường ca sáng. Quản lý cân nhắc nguồn lực trước khi chuyển H7 điều phối.','PRESENT_REPORT','H3',[
        decide('Ưu tiên hai phòng chờ nghiệm thu','Đội buồng phòng nghiệm thu hai phòng trước 10:00; Lễ tân cập nhật thời gian nhận phòng.'),
        decide('Bổ sung nhân viên đón đoàn','Thêm một nhân viên hỗ trợ đoàn đến; đội buồng phòng giữ thứ tự tác nghiệp hiện tại.'),
      ]),duty[role],step('handover','Bàn giao và kết thúc ca','Điền kết quả và chuyển phần việc còn lại cho ca tiếp theo.','TAKE_NOTES','H7'),
    ] };
}
const complaint: Scenario = { id:'SC02',title:'Phản ánh điều hòa',initial:'Phòng 405 · Khách báo điều hòa vừa ngừng hoạt động.',
  characters:['Khách Bảo','Lễ tân Huy','Giám đốc An','Kỹ thuật viên Lâm'], completion:'Khách xác nhận kết quả, quản lý nhận biên bản xử lý.',steps:[
    step('reception-work','Tiếp nhận phản ánh','Bảo: Điều hòa phòng 405 không hoạt động. Tôi muốn biết có thể xử lý trong bao lâu.','TALK','H5'),
    step('executive','Đọc phản ánh trên tablet','Lumi tổng hợp: sự cố điều hòa, khách đang ở phòng, ưu tiên phản hồi trong 15 phút.','USE_COMPUTER','H0'),
    step('executive','Chọn phương án hỗ trợ','Quản lý chọn cách xử lý. Kết quả được ghi trong báo cáo của lượt này.','TAKE_NOTES','H3',[
      decide('Điều phối kỹ thuật','Kỹ thuật kiểm tra bộ điều khiển và khôi phục làm mát. Khách đồng ý ở lại phòng 405.','technical'),
      decide('Đề xuất đổi phòng','Lễ tân chuẩn bị phương án phòng cùng hạng và hỗ trợ chuyển hành lý.','linen'),
      decide('Hỗ trợ tại phòng','Nhân viên mang quạt và nước mát, báo thời gian dự kiến kiểm tra điều hòa.','reception-work'),
    ]),
    step('technical','Bàn giao nhiệm vụ cho nhân viên','H7 chuyển phương án đã duyệt. Nhân viên xác nhận đã chuẩn bị để đến phòng khách.','SERVE_GUEST','H7'),
    step('guest-room','Đến phòng và ghi nhận ý kiến khách','Giải thích phương án đã chọn và ghi nhận khách đồng ý với kết quả xử lý.','CLEAN_ROOM','H5'),
    step('executive','Đóng phản ánh và nhận báo cáo','Lumi hiển thị quyết định, kết quả và phản hồi của khách trong phiên hiện tại.','USE_COMPUTER','H0'),
  ] };

const additional: Scenario[] = [
  { id:'SC03',title:'Khách VIP đến sớm',initial:'Phòng chưa bàn giao, khách đến trước một giờ.',characters:['Lễ tân','Buồng phòng','Khách VIP'],completion:'Khách nhận hướng dẫn và có thời điểm cập nhật.',steps:[step('reception-work','Chào khách VIP','H5 hiển thị yêu cầu yên tĩnh trong hồ sơ hư cấu.','TALK','H5'),step('linen','Chọn lộ trình chờ','Buồng phòng đang nghiệm thu phòng ưu tiên.','TAKE_NOTES','H3',[decide('Mời dùng trà','Khách chờ tại Lounge, cập nhật sau 20 phút.'),decide('Ưu tiên nghiệm thu','Giữ phòng ưu tiên và thông báo thời gian sẵn sàng.')]),step('reception-work','Thông báo mốc tiếp theo','Xác nhận khách đã nhận thông tin từ Lễ tân.','SERVE_GUEST','H7')] },
  { id:'SC04',title:'Đổi phòng cho khách',initial:'Khách muốn phòng cùng hạng yên tĩnh hơn.',characters:['Lễ tân','Bellboy','Khách'],completion:'Phương án đổi phòng đã được khách xác nhận.',steps:[step('reception-work','Kiểm tra lựa chọn','Đối chiếu hai phòng giả lập trên hệ thống.','USE_COMPUTER','H5'),step('executive','Duyệt phương án','Ưu tiên yêu cầu yên tĩnh của khách.','TAKE_NOTES','H3',[decide('Giữ cùng tầng','Khách di chuyển gần, giữ hạng phòng.'),decide('Chọn tầng khác','Khách chọn phòng xa thang máy hơn.')]),step('guest-room','Bàn giao hành lý','Bellboy hỗ trợ và xác nhận khách đã nhận hành lý.','CARRY_LUGGAGE','H7')] },
  { id:'SC05',title:'Khối lượng buồng phòng',initial:'Ba phòng chờ dọn trước lượt khách đến.',characters:['Trưởng buồng phòng','Nhân viên buồng phòng'],completion:'Đã nghiệm thu và trả kết quả.',steps:[step('linen','Chuẩn bị xe và khăn','Xếp khăn sạch, gõ cửa và đối chiếu danh sách ưu tiên.','PUSH_CART','H7'),step('guest-room','Thực hiện tác nghiệp','Thay khăn, dọn giường, bổ sung minibar và kiểm tra phòng.','CLEAN_ROOM','H7'),step('handover','Báo cáo nghiệm thu','Đánh dấu các mục đã hoàn thành trong phiên hiện tại.','TAKE_NOTES','H4')] },
  { id:'SC06',title:'Thiếu khăn hồ bơi',initial:'Tủ khăn chỉ còn hai chiếc trước giờ cao điểm.',characters:['Phục vụ hồ bơi','Kho vải'],completion:'Tủ khăn được bổ sung và bàn giao.',steps:[step('pool-work','Đếm số khăn','Ghi nhận tồn minh họa tại hồ bơi.','TAKE_NOTES','H6'),step('linen','Nhận bổ sung','Chọn số lượng đáp ứng trước giờ cao điểm.','CARRY_LUGGAGE','H3',[decide('Lấy thêm 12 khăn','Bổ sung theo công suất dự kiến.'),decide('Lấy thêm 6 khăn','Theo dõi sau 30 phút và điều phối thêm nếu cần.')]),step('pool-work','Bàn giao khăn sạch','Phục vụ xác nhận đã bổ sung.','SERVE_GUEST','H7')] },
  { id:'SC07',title:'Đặt bàn trà chiều',initial:'Khách muốn bàn cho hai người lúc 15:00.',characters:['Lễ tân','Phục vụ Lounge','Khách'],completion:'Đã xác nhận giờ đến và yêu cầu ẩm thực.',steps:[step('reception-work','Ghi yêu cầu khách','Chọn số khách, giờ đến và ghi nhận dị ứng minh họa.','USE_COMPUTER','H5'),step('tea-work','Xác nhận bàn trà','Nhân viên chuẩn bị bàn và báo lại giờ đến.','SERVE_GUEST','H7',[decide('Bàn trong Lounge','Khách chọn vị trí trong nhà.'),decide('Bàn sân thượng','Khách chọn vị trí thoáng ngoài trời.')])] },
  { id:'SC08',title:'Phản ánh tiếng ồn',initial:'Khách phòng 405 nghe tiếng ồn ngoài hành lang.',characters:['An ninh','Lễ tân','Khách'],completion:'Khách xác nhận tình trạng yên tĩnh.',steps:[step('reception-work','Tiếp nhận phản ánh','Hỏi khách thời điểm và vị trí nghe tiếng ồn.','TALK','H5'),step('guest-room','Kiểm tra hành lang','An ninh kiểm tra và khéo léo nhắc giữ yên tĩnh.','WAVE','H7'),step('handover','Lưu kết quả','Xác nhận đã liên hệ lại với khách.','TAKE_NOTES','H0')] },
  { id:'SC09',title:'Nhân viên vắng ca',initial:'Ca chiều thiếu một nhân viên đã báo nghỉ.',characters:['Nhân sự','Giám đốc','Trưởng bộ phận'],completion:'Đã thông báo lịch hỗ trợ cho bộ phận liên quan.',steps:[step('people','Đối chiếu ca minh họa','So sánh vị trí đang thiếu với danh sách có thể hỗ trợ.','USE_COMPUTER','H4'),step('executive','Duyệt hỗ trợ ca','Xác nhận người hỗ trợ trong phiên hiện tại.','PRESENT_REPORT','H3',[decide('Điều phối nội bộ','Ca có nhân viên hỗ trợ chéo bộ phận.'),decide('Đổi giờ nghỉ','Giữ bộ phận hiện tại và điều chỉnh thứ tự nghỉ.')]),step('handover','Chuyển lịch hỗ trợ','Trưởng bộ phận xác nhận đã nhận phân công.','TAKE_NOTES','H7')] },
  { id:'SC10',title:'Thắc mắc hóa đơn',initial:'Khách chưa nhận ra một dòng phí dịch vụ giả lập.',characters:['Kế toán','Lễ tân','Khách'],completion:'Đã giải thích kết quả đối soát cho khách.',steps:[step('reception-work','Tiếp nhận mục cần đối soát','Giải thích khách sẽ nhận phản hồi sau khi Kế toán kiểm tra.','TALK','H0'),step('accounting','Đối chiếu dòng phí','Xem chứng từ minh họa và phân biệt mục hợp lệ với mục cần chỉnh.','USE_COMPUTER','H6',[decide('Giải thích dòng phí','Chứng từ minh họa khớp dịch vụ khách đã dùng.'),decide('Gửi duyệt điều chỉnh','Đề xuất giả lập được chuyển đến Giám đốc.')]),step('executive','Xác nhận phản hồi cho khách','Ghi kết quả đối soát trong phiên, không phát hành hóa đơn.','TAKE_NOTES','H2')] },
  { id:'SC11',title:'Bàn giao cuối ca',initial:'Một nhiệm vụ còn mở và hai nhiệm vụ đã đóng.',characters:['Nhân viên giao ca','Nhân viên nhận ca'],completion:'Ca tiếp theo xác nhận nhận bàn giao.',steps:[step('handover','Tóm tắt việc còn mở','Ghi vị trí, mức ưu tiên và người phụ trách tiếp theo.','TAKE_NOTES','H7'),step('brief-screen','Xác nhận tiếp nhận','Ca tiếp theo đọc và xác nhận danh sách.','PRESENT_REPORT','H0')] },
  { id:'SC12',title:'Tổng kết cuối ngày',initial:'Kết thúc ngày với dữ liệu doanh thu và chất lượng giả lập.',characters:['Giám đốc','Kế toán','Trưởng bộ phận'],completion:'Quyết định cho ngày mai được ghi trong phiên.',steps:[step('accounting','Tập hợp báo cáo','H2 tổng hợp số liệu minh họa cuối ngày.','USE_COMPUTER','H2'),step('brief-screen','Tổng kết với các bộ phận','Xem mức độ hài lòng, phản ánh và công việc tồn.','PRESENT_REPORT','H6'),step('executive','Chọn ưu tiên ngày mai','Lumi ghi lại quyết định giả lập và kết thúc báo cáo.','TAKE_NOTES','H0',[decide('Ưu tiên giờ cao điểm','Rà soát nhân sự và sức chứa các khu dịch vụ.'),decide('Ưu tiên trải nghiệm khách','Rà soát phản hồi và giao nhiệm vụ cải thiện.')])] },
];
export const operationsOptions = [{id:'SC01',title:'Giao ban đầu ngày'},complaint,...additional];
export function newOperations(mode: 'staff' | 'management', role: StaffRole, id: string): OperationsSession {
  const selected = mode === 'management' ? 'manager' : role;
  const scenario = id === 'SC02' ? complaint : additional.find((row) => row.id === id) ?? briefing(selected);
  return { mode, role:selected, scenario, index:0, status:'route', uniform:selected, elapsed:0 };
}
export const roleLabel: Record<StaffRole,string> = { receptionist:'Lễ tân',bellboy:'Bellboy',housekeeper:'Buồng phòng',bartender:'Bartender',attendant:'Phục vụ hồ bơi',lifeguard:'Cứu hộ hồ bơi',technician:'Kỹ thuật',security:'An ninh',manager:'Giám đốc cơ sở' };
