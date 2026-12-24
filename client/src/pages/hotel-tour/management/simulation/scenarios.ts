export type Copy=readonly [vi:string,en:string];
export type Language='vi'|'en';
export const say=(copy:Copy,lang:Language)=>copy[lang==='vi'?0:1];
export type Facts=Record<string,number>;
export type AgentId=`A${string}`;
export interface Option {
  id:string; name:Copy; owner:AgentId; cost:number; change:number; guard?:[key:string,threshold:number]; reason:Copy;
}
export interface Scenario {
  id:string; name:Copy; issue:Copy; metric:Copy; period:Copy; direction:'up'|'down'; agents:AgentId[];
  value:number; goal:number; budget:number; limit:number; days:number; facts:Facts; options:Option[];
}
const list=(source:string)=>source.split(' ') as AgentId[];
const option=(id:string,vi:string,en:string,owner:AgentId,cost:number,change:number,guard?:Option['guard']):Option=>({
  id,name:[vi,en],owner,cost,change,guard,reason:[
    guard?'Phê duyệt có điều kiện sau khi bộ phận phụ trách xác nhận năng lực.':'Theo dõi tác động tại các mốc và rà soát trước khi mở rộng.',
    guard?'Conditional upon the department verifying capacity.':'Measure the results at each checkpoint before expanding.',
  ],
});
function scenario(id:string,name:Copy,issue:Copy,metric:Copy,direction:Scenario['direction'],agents:string,
  value:number,goal:number,budget:number,facts:Facts,options:Option[],period:Copy=['Kỳ đánh giá 14 ngày','14-day review period']):Scenario {
  return {id,name,issue,metric,period,direction,agents:list(agents),value,goal,budget,facts,options,days:14,limit:24};
}
export const commonAgents=list('A67 A68 A02 A05 A72');
export const scenarios:Scenario[]=[
  scenario('SC01',['Doanh thu hụt 18%','Revenue falls 18%'],['Lượt đặt trực tiếp giảm. Tài chính yêu cầu đối chiếu lãi góp với năng lực bếp và hồ bơi.','Direct bookings fell. Finance asks the team to compare contribution and service capacity.'],
    ['Doanh thu kỳ trước (triệu ₫)','Prior-period revenue (VND m)'],'up','A69 A13 A14 A15 A19 A43 A47 A65 A25 A27 A07 A70 A06',820,1000,70,
    {previousRooms:40, roomRevenue:672, occupancy:61, targetRevenue:1000, traffic:760, conversion:3.1, serviceLoad:14},
    [option('discount','PA1 · Giảm giá phòng','P1 · Room discount','A14',0,0),option('bundle','PA2 · Phòng, trà và hồ bơi','P2 · Room, tea and pool','A47',25,0),
      option('marketing','PA3 · Quảng bá giữ giá','P3 · Advertising, same rate','A19',35,0),option('combined','Kết hợp PA2 + PA3','Combine P2 + P3','A19',60,0),
      option('tea','Gói chỉ gồm trà chiều','Tea-only package','A47',25,0),option('custom','Phương án riêng theo dữ liệu nhập','Custom proposal using entered assumptions','A06',25,0)]),
  scenario('SC02',['VIP thất lạc đồ và phòng chưa sạch','VIP lost item and room cleanliness'],['Khách cần nhận phòng ngay; an ninh cần giữ chuỗi bàn giao khi tìm đồ.','The guest needs a room now; security must preserve the chain of custody.'],
    ['Yêu cầu còn mở','Open guest issues'],'down','A55 A36 A57 A37 A38 A39 A40 A42 A64 A56 A59 A60',6,0,21,
    {items:1,custody:2,checks:6,passed:3,linen:35,linenNeed:48,available:3,requests:6,priority:3,rating:2.8,tier:3,preference:2},
    [option('trace','Điều tra và nghiệm thu lại','Trace and recertify','A42',4,4),option('move','Đổi phòng và phục hồi dịch vụ','Move room and recover service','A36',12,6,['available',1])]),
  scenario('SC03',['Đặt vượt quỹ phòng','Overbooked inventory'],['OTA còn bán trong khi quỹ phòng sẵn sàng thấp hơn số lượt đến.','OTA continues selling while arrivals exceed ready rooms.'],
    ['Hồ sơ chờ phòng','Arrivals awaiting rooms'],'down','A17 A32 A33 A34 A31 A35 A37 A39 A03',9,0,25,
    {arrivals:52,departures:22,ready:43,holds:6,booked:58,available:43,rate:2.1,commission:17,requests:9,conflicts:4,checks:54,passed:43,wait:42},
    [option('recover','Gỡ giữ trùng và ưu tiên dọn','Release duplicate holds and clean first','A32',4,6),option('transfer','Đặt phương án chuyển cơ sở','Arrange relocation','A31',20,9)]),
  scenario('SC04',['Thiếu người dịp lễ','Holiday staffing shortage'],['Lễ tân thiếu ca, điều chuyển có thể tạo khoảng trống nhà hàng.','Front desk is short-staffed; redeployment could leave the restaurant uncovered.'],
    ['Ca còn thiếu','Uncovered shifts'],'down','A25 A27 A28 A03 A30',13,0,44,
    {staff:19,requiredStaff:26,shifts:44,requiredShifts:57,conflicts:4,hours:152,missingHours:3,wage:.09,trainees:5,coaches:2},
    [option('redeploy','Điều chuyển ca đủ kỹ năng','Redeploy qualified staff','A27',12,8),option('seasonal','Tăng ca thời vụ có kèm cặp','Add coached seasonal shifts','A25',34,13)]),
  scenario('SC05',['Kho bếp lệch định mức','Kitchen stock variance'],['Một lô sắp hết hạn và sổ kho lệch cân thực tế.','A batch expires soon and ledger quantities differ from the count.'],
    ['Chênh lệch tồn (kg)','Stock variance (kg)'],'down','A50 A41 A44 A48 A53 A54 A08 A12 A71',17,0,16,
    {opening:140,received:46,issued:104,counted:65,standard:79,unitCost:.085,portions:210,ingredient:33,expiry:1,linen:42,linenNeed:50,ledger:76,transactions:69,baseline:5,observed:17},
    [option('recount','Kiểm kê và cách ly lô','Count and isolate the batch','A50',3,12),option('audit','Đối soát độc lập toàn kỳ','Audit the full period independently','A12',11,17)]),
  scenario('SC06',['Đối thủ giảm giá','Competitor price cut'],['Thị trường hạ giá nhưng giảm đại trà có thể ảnh hưởng định vị 5 sao.','Market prices fell; broad discounting could hurt five-star positioning.'],
    ['Lượt đặt trực tiếp','Direct bookings'],'up','A24 A13 A14 A16 A17 A19 A22 A23',114,147,45,
    {competitor:1.68,rate:2.18,marketRate:1.89,rooms:90,nights:51,roomRevenue:111,commission:18,traffic:740,conversions:39,marketing:17,tier:5,sensitivity:14},
    [option('maintain','Giữ giá và bán gói riêng','Maintain rate and sell tailored packages','A23',22,26),option('fenced','Giảm có điều kiện ngày thường','Fence weekday discounts','A14',32,39)]),
  scenario('SC07',['Khai trương Rooftop Bar','Rooftop Bar launch'],['Đội truyền thông muốn mở lớn. Ca bar và an ninh chỉ chịu được số lượng cụ thể.','Marketing wants a large opening. Bar and security capacity limit attendance.'],
    ['Khách phục vụ an toàn','Guests served safely'],'up','A46 A47 A43 A45 A19 A20 A21 A22 A09 A64',0,120,95,
    {seats:96,booked:24,bar:110,serviceLoad:50,tea:70,outsideTea:18,budget:95,spent:12,traffic:1220,conversions:66,marketing:30,positive:44,negative:8,staff:8,requiredStaff:7},
    [option('pilot','Khai trương giới hạn theo ca','Launch with reservations by shift','A46',36,84),option('full','Mở hai khung có kiểm soát','Open two controlled sessions','A45',73,132,['staff',7])]),
  scenario('SC08',['Khách ngoài phản ánh hồ bơi','Day guest complains about pool'],['Cứu hộ ghi nhận khu vực quá tải, kỹ thuật cần kiểm tra trước khi mở lại.','Lifeguards report crowding; engineering must inspect before reopening.'],
    ['Sự cố còn mở','Outstanding incidents'],'down','A55 A31 A57 A65 A61 A62 A66 A56 A70',7,0,27,
    {requests:7,priority:3,wait:28,pool:45,outsidePool:39,lifeguard:1,affected:4,serviceUnits:9,repairHours:6,therapists:3,treatments:7,rating:2.9,risk:71},
    [option('pause','Tạm dừng và bù dịch vụ','Pause and offer a replacement service','A65',6,5),option('inspect','Kiểm tra kỹ thuật trước khi mở từng khung','Inspect then reopen time slots','A62',18,7)]),
  scenario('SC09',['Khủng hoảng truyền thông','Media crisis'],['Bài đăng lan nhanh nhưng khách sạn chưa đối chiếu sự việc và nguồn tin.','A post is spreading before the underlying claims and sources are verified.'],
    ['Phản hồi tiêu cực chưa xử lý','Unresolved negative feedback'],'down','A58 A20 A23 A21 A57 A56 A70',78,20,35,
    {positive:30,negative:78,neutral:39,requests:18,priority:2,verified:12,rating:2.7,risk:72,channels:3},
    [option('hold','Xác minh và soạn phản hồi nội bộ','Verify and prepare an internal response','A57',9,44),option('draft','Duyệt bản nháp phản hồi kèm chứng cứ','Approve evidence-based reply draft','A21',22,61,['verified',10])]),
  scenario('SC10',['Tiệc cưới 300 khách','Wedding for 300 guests'],['Sảnh đủ ghế nhưng bếp, ca phục vụ và nguồn hàng cần xác nhận đồng thời.','The ballroom fits the guests, but kitchen, staffing and supply must align.'],
    ['Suất có thể cam kết','Confirmed deliverable covers'],'up','A18 A16 A43 A44 A45 A48 A49 A50 A51 A52 A27 A64',198,300,200,
    {group:300,rate:1.25,seats:330,booked:18,portions:286,serviceLoad:270,unitCost:.31,ingredient:99,opening:81,received:35,issued:43,counted:70,stock:70,dailyUse:26,lead:3,quote:57,quoteAlt:64,altLead:1,shifts:21,requiredShifts:28,staff:14,requiredStaff:12},
    [option('resize','Điều chỉnh báo giá cho 260 suất','Revise offer to 260 covers','A18',102,62),option('augment','Bổ sung ca và nhà cung cấp dự phòng','Add shifts and reserve supplier','A49',172,102,['staff',12])]),
  scenario('SC11',['Điện nước tăng bất thường','Utility anomaly'],['Mức tiêu thụ tăng theo phòng có khách, kỹ thuật nghi cụm bơm kém hiệu suất.','Consumption per occupied room is rising, suggesting a failing pump bank.'],
    ['Tiêu thụ trên phòng (kWh)','Consumption per room (kWh)'],'down','A71 A63 A61 A62 A10 A09',36,23,120,
    {energy:2160,nights:60,baseline:23,observed:36,affected:3,serviceUnits:12,repairHours:7,fixed:24,variable:43,budget:120,spent:13},
    [option('repair','Bảo trì bơm và đo lại','Service pumps and measure again','A62',22,9),option('replace','Thay cụm thiết bị theo lộ trình','Replace equipment in stages','A61',91,14)]),
  scenario('SC12',['Tuyển dụng và đào tạo','Recruitment and training'],['Cần thêm nhân lực nhưng chất lượng dịch vụ phụ thuộc người hướng dẫn và giờ công đủ.','Hiring is needed, but service quality depends on coaching and verified time.'],
    ['Nhân viên đủ năng lực','Qualified staff'],'up','A25 A26 A27 A28 A29 A30',26,38,72,
    {staff:26,requiredStaff:38,shifts:56,requiredShifts:67,conflicts:2,hours:244,missingHours:5,wage:.1,trainees:12,coaches:4,kpi:77,targetKpi:91},
    [option('coach','Đào tạo cuốn chiếu','Coach in rotations','A30',26,8),option('hire','Tuyển chọn và kèm cặp theo nhóm','Recruit and coach in teams','A26',61,13)]),
  scenario('SC13',['Mở Resort mới','New resort investment'],['Thị trường tiềm năng nhưng vốn và dòng tiền đòi hỏi CEO xem xét sau khi GM trình.','The market is promising, but capital and liquidity require CEO review after GM submission.'],
    ['Điểm sẵn sàng đầu tư','Investment readiness score'],'up','A04 A24 A15 A16 A07 A09 A11 A25 A49 A51 A66 A70 A01',48,82,450,
    {capital:360,capitalLimit:440,projection:1300,groupTarget:1150,competitor:2.4,rate:2.8,marketRate:2.6,traffic:375,conversion:7,expectedRevenue:440,variable:151,fixed:108,budget:450,spent:60,cash:450,inflow:180,outflow:315,staff:42,requiredStaff:54,quote:62,quoteAlt:77,lead:7,altLead:4,stock:12,dailyUse:7,therapists:4,treatments:15,risk:49},
    [option('phase','Thẩm định một giai đoạn','Validate a phased investment','A01',165,27),option('open','Trình mở toàn bộ khu nghỉ dưỡng','Submit full resort opening','A01',420,38,['capitalLimit',420])]),
  scenario('SC14',['Đánh giá KPI quý','Quarterly KPI review'],['Bộ phận yêu cầu đối soát kỳ trước trước khi điều chỉnh mục tiêu và nhân sự.','Departments request prior-period reconciliation before changing goals and staffing.'],
    ['Điểm KPI tổng hợp','Composite KPI score'],'up','A69 A29 A25 A28 A31 A37 A43 A56 A12',72,88,105,
    {expectedRevenue:817,roomRevenue:602,occupancy:64,staff:35,requiredStaff:39,hours:271,missingHours:8,wage:.11,kpi:72,targetKpi:88,wait:24,rating:3.9,checks:44,passed:39,ledger:702,transactions:695,portions:83,serviceLoad:76},
    [option('verify','Đối soát nguồn và đào tạo trọng điểm','Reconcile sources and coach target teams','A12',31,11),option('improve','Duyệt kế hoạch cải thiện liên bộ phận','Approve cross-department improvement','A29',84,17)],['Quý','Quarter']),
  scenario('SC15',['Tổng kết năm','Annual review'],['Tập đoàn cần chọn cân bằng giữa dự trữ tiền và tăng trưởng cho năm sau.','The group must balance cash reserves and next year growth.'],
    ['Điểm kế hoạch năm tới','Next-year plan score'],'up','A03 A04 A07 A08 A10 A11 A12 A13 A16 A19 A25 A69 A01',66,87,460,
    {capital:220,capitalLimit:460,projection:1830,groupTarget:1700,expectedRevenue:1830,variable:490,fixed:610,cash:580,inflow:640,outflow:810,budget:460,spent:90,ledger:1820,transactions:1818,traffic:1250,staff:52,requiredStaff:58,occupancy:68,risk:32},
    [option('reserves','Ưu tiên dự trữ và bán trực tiếp','Prioritize reserves and direct sales','A07',128,15),option('growth','Duyệt tăng trưởng có trần vốn','Approve growth with a capital cap','A01',310,24)],['Năm','Year']),
];
export const getScenario=(id:string)=>scenarios.find(item=>item.id===id);
export const scenarioAgents=(item:Scenario)=>[...new Set([...commonAgents,...item.agents])];

// Shared synthetic property baseline. Each case overrides its own opening facts.
const property:Facts={
  capital:140,capitalLimit:500,projection:1050,groupTarget:1000,requests:8,conflicts:2,marketRate:1.9,rate:2,
  budget:100,spent:18,expectedRevenue:420,variable:115,fixed:90,cash:225,inflow:120,outflow:180,
  ledger:248,transactions:246,rooms:40,nights:24,roomRevenue:48,traffic:620,conversion:5,conversions:31,commission:16,
  group:65,verified:18,channels:3,positive:65,negative:14,neutral:22,marketing:12,tier:2,competitor:1.82,sensitivity:12,
  staff:22,requiredStaff:26,shifts:40,requiredShifts:47,hours:156,missingHours:2,wage:.09,kpi:76,targetKpi:89,trainees:6,coaches:2,
  wait:25,arrivals:37,departures:22,ready:34,holds:2,booked:18,available:9,priority:2,checks:42,passed:37,linen:65,linenNeed:78,
  opening:96,received:36,issued:56,counted:72,items:2,custody:2,portions:60,serviceLoad:53,ingredient:27,seats:58,bar:42,
  tea:60,outsideTea:20,unitCost:.036,stock:69,dailyUse:21,lead:3,quote:7,quoteAlt:8,altLead:1,expiry:2,standard:45,
  rating:4.25,preference:2,affected:3,serviceUnits:12,repairHours:4,energy:672,pool:40,outsidePool:16,lifeguard:1,
  therapists:4,treatments:9,occupancy:60,risk:37,baseline:10,observed:13,
};
// A free session uses only the shared property fixture, never the case overrides.
export const openingFacts=():Facts=>({...property});
export function scenarioFacts(item:Scenario):Facts {
  return {...property,...item.facts,budget:item.budget,actual:item.value,target:item.goal,people:item.agents.length};
}
