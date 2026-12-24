import { breakEvenNights, capacity, forecast, previousPeriod, round, type RevenueInputs } from './revenue';
import { type AgentId, type Copy, type Facts, type Scenario } from './scenarios';
import type {Change} from './operations';

type Decision='approve'|'reject'|'revise'|'submit';
export interface Context {
  scenario:Scenario; revenue:RevenueInputs; choice?:string; decisions:number; reports:number; open:number;
  result:number; day:number; eventType:string; decision?:Decision; criterion:'contribution'|'revenue'|'csat';
}
export interface Assessment { value:number; flag?:boolean; supplement?:Copy; }
type Evaluate=(data:Facts,context:Context)=>number|Assessment;
type Entry = readonly [name:Copy, action:Copy, required:string, unit:Copy, evaluate:Evaluate, recipient:AgentId, model?:true];
const status=(value:number,flag:boolean,supplement?:Copy):Assessment=>({value,flag,supplement});
const val=(value:number,vi:string,en:string):Assessment=>({value,supplement:[vi,en]});
const max=(n:number)=>Math.max(0,n);
const ratio=(n:number,d:number)=>d>0?n/d:0;

const rows:Entry[]=[
  [['CEO tập đoàn','Group CEO'],['Xét vốn đầu tư','Review investment capital'],'capital capitalLimit projection groupTarget cash',['triệu ₫','VND m'],f=>status(f.capitalLimit-f.capital,f.capital>f.capitalLimit||f.projection<f.groupTarget||f.cash<f.capital,
    ['Đối chiếu vốn xin cấp, thanh khoản và mục tiêu tập đoàn. Phải có hồ sơ GM trình.','Check requested capital, liquidity and group targets. A GM submission is required.']),'A02'],
  [['Tổng quản lý','General Manager'],['Ghi quyết định của GM','Record the GM decision'],'actual target',['quyết định','decisions'],(_,c)=>val(c.decisions,'Ghi lại lựa chọn của người chơi và giữ yêu cầu chờ duyệt.','Record the player’s choice and preserve the approval gate.'),'A05'],
  [['Phó tổng quản lý','Deputy General Manager'],['Gỡ xung đột nguồn lực','Resolve resource conflicts'],'conflicts staff requiredStaff',['xung đột','conflicts'],f=>status(f.conflicts+max(f.requiredStaff-f.staff),f.staff<f.requiredStaff),'A27'],
  [['Chiến lược','Strategy'],['So sánh thị trường và mục tiêu','Compare market and targets'],'projection groupTarget marketRate rate',['%','%'],f=>status(ratio(f.projection-f.groupTarget,f.groupTarget)*100,f.rate>f.marketRate*1.25),'A06',true],
  [['Thư ký','Meeting Secretary'],['Ghi biên bản và việc tồn','Record minutes and open actions'],'actual',['báo cáo đã ghi','reports recorded'],(_,c)=>val(c.reports,'Lưu ý kiến trái chiều, quyết định, hạn và người nhận từng việc.','Record dissent, decisions, deadlines and each task owner.'),'A72'],
  [['Cố vấn quyết định','Decision Advisor'],['Xếp phương án theo mục tiêu','Rank options against objectives'],'actual target budget',['triệu ₫ lãi góp','VND m contribution'],(f,c)=>{
    if(c.scenario.id!=='SC01') return val(f.target-f.actual,'Ưu tiên phương án đạt ngưỡng, trong ngân sách và ít rủi ro.','Prefer options reaching the target within budget and with lower risk.');
    const rank=(['discount','bundle','marketing','combined','tea'] as const)
      .filter(id=>!['bundle','combined'].includes(id)||capacity(c.revenue).limit>0)
      .map(id=>({name:c.scenario.options.find(p=>p.id===id)!.name,estimate:forecast(id,c.revenue)}))
      .filter(row=>row.estimate.spend<=f.budget).sort((a,b)=>b.estimate[c.criterion]-a.estimate[c.criterion]);
    return val(rank[0].estimate[c.criterion],'Xếp theo tiêu chí GM, trong ngân sách. '+rank.map(p=>p.name[0]).join(' → '),
      'Ranked by the GM priority within budget. '+rank.map(p=>p.name[1]).join(' → '));
  },'A02',true],
  [['CFO','Chief Financial Officer'],['Phản biện biên và điểm hòa vốn','Challenge margin and break-even'],'expectedRevenue fixed variable budget',['triệu ₫','VND m'],(f,c)=>c.scenario.id==='SC01'?
    val(forecast('discount',c.revenue).contribution,'Điểm hòa vốn cần '+(breakEvenNights(c.revenue)??'giá cao hơn biến phí')+' đêm bán. So sánh với lãi góp cơ sở.','Break-even needs '+(breakEvenNights(c.revenue)??'a rate above variable cost')+' occupied nights. Compare baseline contribution.'):
    status(f.expectedRevenue-f.variable-f.fixed,f.expectedRevenue<f.variable+f.fixed),'A02',true],
  [['Kế toán','Accountant'],['Đối chiếu giao dịch với sổ','Reconcile transactions to the ledger'],'ledger transactions',['triệu ₫ chênh','VND m variance'],f=>status(f.transactions-f.ledger,Math.abs(f.transactions-f.ledger)>.01),'A12'],
  [['Ngân sách','Budget Controller'],['Tính hạn mức còn lại','Calculate remaining allocation'],'budget spent',['triệu ₫','VND m'],f=>status(f.budget-f.spent,f.spent>f.budget),'A07'],
  [['Kiểm soát chi phí','Cost Controller'],['Tách định phí và biến phí','Separate fixed and variable costs'],'fixed variable',['% biến phí','% variable'],f=>ratio(f.variable,f.variable+f.fixed)*100,'A07'],
  [['Dòng tiền','Cash Flow Analyst'],['Kiểm tra thiếu hụt tiền','Measure cash shortfall'],'cash inflow outflow',['triệu ₫','VND m'],f=>status(f.cash+f.inflow-f.outflow,f.cash+f.inflow<f.outflow),'A01'],
  [['Kiểm toán nội bộ','Internal Auditor'],['Truy vết chênh lệch độc lập','Independently trace discrepancies'],'ledger transactions checks passed',['mục cần kiểm','items to verify'],f=>status(f.checks-f.passed+Number(f.ledger!==f.transactions),f.ledger!==f.transactions),'A05'],
  [['Revenue Manager','Revenue Manager'],['Phân tích công suất, ADR và RevPAR','Analyze occupancy, ADR and RevPAR'],'rooms nights roomRevenue occupancy',['% công suất','% occupancy'],(f,c)=>{
    const result=c.scenario.id==='SC01'?forecast('baseline',c.revenue):{occupancy:f.occupancy,adr:ratio(f.roomRevenue,f.nights),revpar:ratio(f.roomRevenue,f.rooms)};
    return val(c.scenario.id==='SC01'?previousPeriod.occupancy:result.occupancy,'Kỳ tới ADR '+round(result.adr)+' triệu ₫, RevPAR '+round(result.revpar)+' triệu ₫ từ doanh thu phòng.','Next-period ADR '+round(result.adr)+' and RevPAR '+round(result.revpar)+' VND m count room revenue only.');
  },'A14',true],
  [['Định giá','Pricing Analyst'],['Đề xuất giá có điều kiện','Propose a conditional rate'],'rate marketRate sensitivity',['triệu ₫/đêm','VND m/night'],(f,c)=>c.scenario.id==='SC01'?c.revenue.rate*(1-c.revenue.discount):Math.max(f.marketRate,f.rate*(1-f.sensitivity/100)),'A07',true],
  [['Dự báo nhu cầu','Demand Forecaster'],['Ước lượng lượt mua','Estimate demand under assumptions'],'traffic conversion',['lượt mua','bookings'],(f,c)=>c.scenario.id==='SC01'?val(forecast('discount',c.revenue).nights,'Mỗi lượt ở một đêm. Số ngày giảm giá là '+c.revenue.discountDays+'.','One night per stay. Discounted days total '+c.revenue.discountDays+'.'):Math.floor(f.traffic*f.conversion/100),'A13'],
  [['Sales Manager','Sales Manager'],['Phân bổ mục tiêu kênh bán','Allocate sales channel targets'],'expectedRevenue commission traffic',['triệu ₫ kênh trực tiếp','VND m direct-channel target'],f=>f.expectedRevenue*(1-f.commission/100)*Math.min(.8,f.traffic/1200),'A19',true],
  [['OTA','OTA Coordinator'],['Đối chiếu quota và hoa hồng','Reconcile channel quotas and commissions'],'available holds booked commission',['suất khả dụng','available allocations'],f=>status(max(f.available-f.holds-f.booked),f.holds+f.booked>f.available),'A32'],
  [['Khách đoàn','Group Sales'],['Báo giá và điều kiện đoàn','Quote and set group terms'],'group rate seats',['triệu ₫ báo giá','VND m quote'],f=>status(f.group*f.rate,f.group>f.seats),'A45'],
  [['Marketing Director','Marketing Director'],['Thiết kế chiến dịch theo phân khúc','Design a segmented campaign'],'traffic conversions marketing',['lượt bán tăng','incremental bookings'],(f,c)=>c.scenario.id==='SC01'?val(c.revenue.marketingRooms*14,'So gói trải nghiệm với giữ giá và quảng bá. Trừ khách trùng trước khi gộp.','Compare experience bundles with advertising at the same rate. Deduplicate before combining.') : Math.round(f.traffic*f.conversions/1000),'A22',true],
  [['Mạng xã hội','Social Media Analyst'],['Tổng hợp phản ứng theo kênh','Summarize sandbox channel reactions'],'positive negative channels',['điểm phản ứng/kênh','sentiment points/channel'],f=>status(ratio(f.positive-f.negative,f.channels),f.negative>f.positive),'A21'],
  [['Nội dung','Content Writer'],['Soạn bản nháp truyền thông','Draft communications'],'verified negative positive',['nguồn đã xác minh','verified references'],(f,c)=>val(f.verified,c.scenario.id==='SC09'?'Bản nháp: chúng tôi đã ghi nhận phản ánh và đang đối chiếu từng sự việc. Sẽ cập nhật kết quả sau khi xác minh.':'Bản nháp: mở khung trải nghiệm giới hạn theo lịch đã xác nhận. Quý khách có thể đề nghị đổi lịch nếu kín chỗ.',
    c.scenario.id==='SC09'?'Draft: we have received the concerns and are checking each report. We will share findings once verified.':'Draft: limited experience slots open on the confirmed schedule. Guests can request an alternative time.'),'A23',true],
  [['Phân tích chiến dịch','Campaign Analyst'],['Tính chuyển đổi và chi phí thu hút','Calculate conversion and acquisition cost'],'traffic conversions marketing',['% chuyển đổi','% conversion'],f=>val(ratio(f.conversions,f.traffic)*100,'Chi phí thu hút '+round(ratio(f.marketing,f.conversions))+' triệu ₫/lượt.','Acquisition cost '+round(ratio(f.marketing,f.conversions))+' VND m/booking.'),'A19'],
  [['Thương hiệu','Brand Manager'],['Bảo vệ định vị 5 sao','Protect five-star positioning'],'rate marketRate negative positive',['điểm rủi ro','risk points'],f=>status(max(f.negative-f.positive)+max(f.marketRate-f.rate)*10,f.negative>f.positive),'A06',true],
  [['Phân tích đối thủ','Competitor Analyst'],['So giá trong cùng điều kiện','Compare like-for-like rates'],'competitor rate',['% chênh giá','% rate gap'],f=>ratio(f.rate-f.competitor,f.competitor)*100,'A14'],
  [['HR Director','HR Director'],['Cân bằng ca và ngân sách','Balance staffing and cost'],'staff requiredStaff hours wage',['nhân sự thiếu','staff shortage'],f=>status(max(f.requiredStaff-f.staff),f.requiredStaff>f.staff),'A27',true],
  [['Tuyển dụng','Recruiter'],['Ưu tiên vị trí còn thiếu','Prioritize vacancies'],'staff requiredStaff trainees',['vị trí cần tuyển','vacancies'],f=>max(f.requiredStaff-f.staff),'A30'],
  [['Phân ca','Shift Coordinator'],['Kiểm tra trùng ca và điều chuyển','Check overlaps and reassign shifts'],'conflicts shifts requiredShifts',['ca thiếu hoặc trùng','missing or overlapping shifts'],(f,c)=>c.scenario.id==='SC01'?status(c.revenue.shifts,c.revenue.shifts<c.revenue.bundles,
    ['Phải giữ đủ ca nhà hàng trước khi điều thêm người cho gói đôi.','Verify restaurant coverage before reassigning people to the package.']):status(max(f.requiredShifts-f.shifts)+f.conflicts,f.conflicts>0),'A25'],
  [['Tiền lương','Payroll Analyst'],['Ước tính chi phí và báo thiếu công','Estimate roster cost and flag missing hours'],'hours missingHours wage',['triệu ₫ ước tính','VND m estimate'],
    f=>status(f.hours*f.wage,f.missingHours>0,['Thiếu công cần đối soát, chưa khấu trừ.','Missing time requires reconciliation; no deduction was applied.']),'A25'],
  [['Hiệu suất','Performance Analyst'],['Đối chiếu KPI theo kỳ','Reconcile period KPIs'],'kpi targetKpi',['điểm chênh','point gap'],f=>f.kpi-f.targetKpi,'A30'],
  [['Đào tạo','Training Coordinator'],['Lập lịch kèm và đánh giá','Schedule coaching and assessment'],'trainees coaches',['đợt kèm','coaching batches'],f=>status(Math.ceil(ratio(f.trainees,f.coaches*2)),f.coaches===0),'A25'],
  [['Trưởng lễ tân','Front Office Lead'],['Điều phối hàng chờ và khách ngoài','Manage queues and day guests'],'arrivals ready requests wait',['khách cần điều phối','arrivals to coordinate'],f=>status(max(f.arrivals-f.ready)+f.requests,f.wait>25),'A34',true],
  [['Đặt phòng','Reservations'],['Đối chiếu hồ sơ giữ phòng','Reconcile reservation holds'],'booked arrivals holds',['hồ sơ cần rà','records to review'],f=>status(Math.abs(f.booked-f.arrivals)+f.holds,f.holds>0),'A33'],
  [['Nhận trả phòng','Arrival and Departure Desk'],['Xác nhận lịch đến và đi','Confirm arrival and departure schedule'],'arrivals departures ready',['lượt đến chưa sẵn sàng','arrivals not yet ready'],f=>max(f.arrivals-f.ready-f.departures),'A34'],
  [['Phân phòng','Room Assignment'],['Ghép phòng sẵn sàng','Assign ready rooms without overlaps'],'ready arrivals holds',['phòng phân được','assignable rooms'],f=>status(Math.min(max(f.ready-f.holds),f.arrivals),f.ready-f.holds<f.arrivals),'A31'],
  [['Concierge','Concierge'],['Gợi ý dịch vụ hoặc lịch thay thế','Find service or schedule alternatives'],'requests seats booked therapists',['lịch có thể gợi ý','available alternates'],f=>Math.min(f.requests,max(f.seats-f.booked)+f.therapists),'A31',true],
  [['VIP','VIP Coordinator'],['Điều phối yêu cầu VIP','Coordinate VIP requests'],'priority available requests',['yêu cầu chuyển cấp','requests to escalate'],f=>status(max(Math.min(f.priority,f.requests)-f.available),f.priority>f.available),'A56',true],
  [['Trưởng buồng','Executive Housekeeper'],['Ưu tiên phòng cần giải phóng','Prioritize room release'],'arrivals ready checks passed',['phòng ưu tiên','priority rooms'],f=>Math.max(max(f.arrivals-f.ready),f.checks-f.passed),'A38'],
  [['Điều phối dọn phòng','Cleaning Dispatcher'],['Giao việc theo vị trí và ca','Assign housekeeping by location and shift'],'checks passed staff',['phòng mỗi người','rooms per attendant'],f=>Math.ceil(ratio(max(f.checks-f.passed),f.staff)),'A39'],
  [['Nghiệm thu phòng','Room Inspector'],['Kiểm tra điều kiện bàn giao','Verify room handover criteria'],'checks passed',['% đạt','% passed'],f=>status(ratio(f.passed,f.checks)*100,f.passed<f.checks),'A34'],
  [['Giặt là','Laundry Coordinator'],['Cân đối đồ vải sạch','Balance clean linen supply'],'linen linenNeed',['bộ còn thiếu','linen sets short'],f=>status(max(f.linenNeed-f.linen),f.linenNeed>f.linen),'A37'],
  [['Minibar','Minibar Controller'],['Đối chiếu tiêu dùng và tồn','Reconcile consumption and stock'],'opening received issued counted',['đơn vị chênh','units variance'],f=>f.counted-(f.opening+f.received-f.issued),'A50'],
  [['Đồ thất lạc','Lost and Found'],['Truy vết chuỗi bàn giao','Trace chain of custody'],'items custody',['mục chưa đủ chứng cứ','items lacking custody evidence'],f=>status(max(f.items*3-f.custody),f.custody<f.items*3),'A64'],
  [['Giám đốc F&B','Food & Beverage Director'],['Xác nhận năng lực phục vụ','Verify service capacity'],'portions serviceLoad',['suất còn','spare covers'],(f,c)=>c.scenario.id==='SC01'?c.revenue.tea:max(f.portions-f.serviceLoad),'A47',true],
  [['Bếp trưởng','Executive Chef'],['Lập định lượng cho bếp','Calculate ingredient prep requirements'],'portions ingredient serviceLoad',['kg cần chuẩn bị','kg to prepare'],f=>ratio(f.ingredient,f.portions)*f.serviceLoad,'A49'],
  [['Quản lý nhà hàng','Restaurant Manager'],['Phân bàn theo khung giờ','Allocate tables by sitting'],'seats booked group',['chỗ khả dụng','free seats'],f=>status(max(f.seats-f.booked),f.group>f.seats-f.booked),'A43'],
  [['Rooftop Bar','Rooftop Bar Lead'],['Điều phối chỗ và đồ uống','Allocate bar covers and drinks'],'bar seats booked',['khách theo khung','covers per sitting'],f=>Math.min(f.bar,max(f.seats-f.booked)),'A45'],
  [['Trà chiều','Afternoon Tea Lead'],['Giữ suất và tính gói đôi','Reserve covers and calculate two-person bundles'],'tea outsideTea',['gói đôi','two-guest bundles'],(f,c)=>{
    if(c.scenario.id!=='SC01')return Math.floor(max(f.tea-f.outsideTea)/2);
    const r=c.revenue,limit=capacity(r,c.choice==='tea'),sold=Math.min(limit.limit,r.bundles);
    return val(limit.tea,'Đã giữ '+r.outsideTea+'/'+r.tea+' suất cho khách ngoài. Theo các giới hạn còn lại, bán được '+sold+' gói/ngày.',
      'Day guests hold '+r.outsideTea+'/'+r.tea+' covers. Combined limits allow '+sold+' packages per day.');
  },'A65'],
  [['Giá vốn món','Menu Cost Analyst'],['Tính chi phí khẩu phần','Calculate portion costs'],'ingredient unitCost portions',['triệu ₫/suất','VND m/portion'],f=>ratio(f.ingredient*f.unitCost,f.portions),'A43'],
  [['Thu mua','Purchasing'],['Lập đề nghị mua theo độ thiếu','Raise a purchase suggestion for shortages'],'stock dailyUse lead',['đơn vị cần mua','units to purchase'],f=>Math.ceil(max(f.dailyUse*(f.lead+1)-f.stock)),'A51'],
  [['Kiểm soát kho','Stock Controller'],['Đối soát nhập xuất tồn','Reconcile stock movements'],'opening received issued counted',['đơn vị chênh','units variance'],f=>status(f.counted-f.opening-f.received+f.issued,f.counted!==f.opening+f.received-f.issued),'A12'],
  [['Nhà cung cấp','Supplier Analyst'],['So chi phí và thời gian giao','Compare supplier price and lead time'],'quote quoteAlt lead altLead',['triệu ₫ chênh điều chỉnh','VND m adjusted quote gap'],f=>(f.quote+f.lead*.5)-(f.quoteAlt+f.altLead*.5),'A49'],
  [['Dự báo tồn kho','Stock Forecaster'],['Xác định điểm bổ sung','Calculate reorder point'],'stock dailyUse lead',['đơn vị tại điểm đặt','units at reorder point'],f=>status(f.dailyUse*(f.lead+1),f.stock<f.dailyUse*(f.lead+1)),'A49'],
  [['Hạn sử dụng','Shelf Life Monitor'],['Cảnh báo lô sắp hết hạn','Flag near-expiry lots'],'expiry lead',['ngày còn lại','days remaining'],f=>status(f.expiry,f.expiry<=f.lead),'A44'],
  [['Lãng phí','Waste Analyst'],['Tính hao hụt so với định mức','Calculate waste against standard'],'issued standard',['đơn vị vượt','excess units'],f=>max(f.issued-f.standard),'A48'],
  [['Mimi','Mimi'],['Tiếp nhận yêu cầu khách','Intake guest requests'],'requests priority',['yêu cầu ưu tiên','priority requests'],f=>val(Math.min(f.priority,f.requests),'Ghi nhận yêu cầu và chuyển đến bộ phận khiếu nại theo mức ưu tiên.','Acknowledge the request and route it to complaints by priority.'),'A57',true],
  [['Quan hệ khách hàng','Guest Relations'],['Đo hài lòng sau phục hồi','Track post-recovery satisfaction'],'rating priority',['điểm tới mục tiêu','points to target'],f=>status(max(4.5-f.rating),f.rating<4.5),'A05',true],
  [['Khiếu nại','Complaints Specialist'],['Phân loại và chuyển cấp','Classify and escalate incidents'],'requests priority wait',['việc chuyển cấp','escalations'],f=>status(Math.min(f.requests,f.priority+Number(f.wait>30)),f.priority>0),'A56',true],
  [['Cảm xúc','Sentiment Analyst'],['Tóm tắt sắc thái phản hồi','Summarize review sentiment'],'positive negative neutral',['% tiêu cực','% negative'],f=>ratio(f.negative,f.positive+f.negative+f.neutral)*100,'A20',true],
  [['Thành viên','Membership Specialist'],['Xét quyền lợi theo hạng','Evaluate benefits by tier'],'tier requests',['quyền lợi phù hợp','eligible benefits'],f=>Math.min(f.requests,Math.max(0,f.tier-1)),'A60'],
  [['Cá nhân hóa','Personalization Specialist'],['Ghép dịch vụ với sở thích','Match experiences to preferences'],'preference seats booked',['lựa chọn khả dụng','eligible choices'],f=>Math.min(f.preference,max(f.seats-f.booked)),'A35',true],
  [['Trưởng kỹ thuật','Engineering Lead'],['Xác định phạm vi thiết bị','Assess affected equipment scope'],'affected serviceUnits',['% thiết bị ảnh hưởng','% equipment affected'],f=>status(ratio(f.affected,f.serviceUnits)*100,f.affected>0),'A62'],
  [['Bảo trì','Maintenance Planner'],['Lập lịch sửa và nghiệm thu','Schedule repair and sign-off'],'repairHours affected',['giờ công bảo trì','maintenance hours'],f=>f.repairHours*f.affected,'A61'],
  [['Năng lượng','Energy Analyst'],['Tính tiêu thụ trên phòng có khách','Measure energy per occupied room'],'energy nights baseline',['kWh/phòng','kWh/occupied room'],f=>status(ratio(f.energy,f.nights),ratio(f.energy,f.nights)>f.baseline),'A10'],
  [['An ninh','Security Lead'],['Kiểm soát ra vào và sự kiện','Check access and event staffing'],'staff requiredStaff priority',['nhân sự dự phòng','staff reserve'],f=>status(f.staff-f.requiredStaff-f.priority,f.staff<f.requiredStaff+f.priority),'A03',true],
  [['Hồ bơi và cứu hộ','Pool and Lifeguard Lead'],['Xác nhận ca và sức chứa','Verify lifeguard coverage and pool capacity'],'pool outsidePool lifeguard',['gói đôi đủ điều kiện','eligible two-person bundles'],(f,c)=>{
    const r=c.scenario.id==='SC01'?c.revenue:f;
    const free=r.lifeguard?max(r.pool-r.outsidePool):0;
    return status(Math.floor(free/2),free<2,free<2?['Dừng gói có hồ bơi. Đề nghị chuyển sang trà chiều.','Stop pool packages. Offer afternoon tea instead.']:
      ['Sau khi trừ khách ngoài, ca cứu hộ có thể nhận thêm '+free+' khách.','After day passes, the supervised shift can accept '+free+' more guests.']);
  },'A70'],
  [['Spa và Wellness','Spa and Wellness Lead'],['Ghép lịch trị liệu và kỹ thuật viên','Match treatment slots to therapists'],'therapists treatments',['khung trị liệu trống','free treatment slots'],f=>max(f.therapists*4-f.treatments),'A35'],
  [['Lumi','Lumi'],['Tóm tắt tình hình cho GM','Brief the GM'],'actual target',['điểm so kế hoạch','points against target'],(f,c)=>c.scenario.id==='SC01'?
    val(-18,'Kỳ 14 ngày vừa qua: 820 triệu so kế hoạch 1 tỷ, hụt 180 triệu (18%). Công suất 78% xuống 61%, giảm 17 điểm; đặt trực tiếp giảm 24%. Cần xác minh nguyên nhân.',
      'Prior 14 days: VND 820m against VND 1bn, short by VND 180m (18%). Occupancy fell from 78% to 61%, down 17 points; direct bookings fell 24%. Cause requires verification.'):
    val(f.actual-f.target,c.scenario.issue[0],c.scenario.issue[1]),'A02',true],
  [['Điều phối Multi-Agent','Multi-Agent Orchestrator'],['Định tuyến và kiểm tra quyền','Route execution and enforce limits'],'people',['vai trò được điều phối','roles routed'],(f,c)=>status(f.people,c.open>24),'A05'],
  [['BI','Business Intelligence'],['Tổng hợp KPI theo đúng kỳ','Publish period-specific metrics'],'actual target occupancy',['% mục tiêu','% of target'],(f,c)=>val(ratio(f.actual,f.target)*100,c.scenario.period[0],c.scenario.period[1]),'A67'],
  [['Rủi ro','Risk Officer'],['Kiểm tra điều kiện dừng','Evaluate stop conditions'],'risk priority',['điểm rủi ro','risk points'],(f,c)=>c.scenario.id==='SC01'?
    status(capacity(c.revenue).limit,!c.revenue.lifeguard,['Gói hồ bơi cần cứu hộ, chỗ bơi, suất trà và ca phục vụ hợp lệ.','Pool bundles need a lifeguard, pool capacity, tea covers and a staffed shift.']):status(f.risk+f.priority*3,f.risk>60),'A02'],
  [['Phát hiện bất thường','Anomaly Monitor'],['Phát hiện sai lệch vượt ngưỡng','Detect deviations over threshold'],'baseline observed',['% lệch cơ sở','% baseline deviation'],f=>status(ratio(f.observed-f.baseline,f.baseline)*100,Math.abs(f.observed-f.baseline)>f.baseline*.15),'A12'],
  [['Báo cáo','Executive Reporting'],['Tổng kết kỳ và đối chiếu kế hoạch','Publish period close against the plan'],'actual target',['chênh so mục tiêu','variance to target'],(f,c)=>val(c.result-f.target,'Đối chiếu mốc đánh giá, ngân sách và nhiệm vụ còn mở.','Reconcile review checkpoints, spend and open assignments.'),'A02'],
];

export const teams:Copy[]=[
  ['Điều hành','Executive'],['Tài chính','Finance'],['Doanh thu & Bán hàng','Revenue & Sales'],['Tiếp thị & Thương hiệu','Marketing & Brand'],
  ['Nhân sự','People'],['Lễ tân','Front Office'],['Buồng phòng','Housekeeping'],['Ẩm thực','Food & Beverage'],
  ['Thu mua & Kho','Purchasing & Inventory'],['Trải nghiệm khách','Guest Experience'],['Kỹ thuật & An toàn','Facilities & Safety'],['Điều phối & Phân tích','Orchestration & Analytics'],
];
const aliases:Partial<Record<AgentId,string[]>>={
  A01:['CEO','Chủ tịch'],A02:['GM'],A03:['Phó GM'],A05:['Thư ký cuộc họp'],A06:['Cố vấn'],
  A07:['Giám đốc tài chính','Tài chính','Finance'],A08:['Kế toán trưởng'],A09:['Trưởng ngân sách'],
  A12:['Kiểm toán'],A13:['Quản lý doanh thu','Revenue management'],A15:['Dự báo'],
  A16:['Sales','Kinh doanh'],A19:['Marketing','Tiếp thị','Giám đốc tiếp thị'],A20:['Social media'],
  A25:['HR','Nhân sự','Giám đốc nhân sự'],A28:['Payroll','Tính lương'],A31:['Lễ tân','Front desk'],
  A32:['Reservation'],A33:['Check in','Check out'],A37:['Buồng phòng','Housekeeping'],
  A38:['Dọn phòng'],A42:['Thất lạc'],A43:['F&B','FB','Ẩm thực'],A44:['Chef','Đầu bếp'],
  A45:['Nhà hàng'],A46:['Sky bar','Bar'],A47:['Afternoon tea'],A48:['Giá vốn'],
  A49:['Mua hàng'],A50:['Kho','Tồn kho','Thủ kho'],A55:['Chăm sóc khách hàng','CSKH'],
  A61:['Kỹ thuật'],A63:['Điện nước'],A64:['Bảo vệ'],A65:['Hồ bơi','Cứu hộ'],A66:['Spa'],
  A68:['Điều phối viên'],A69:['BI'],A70:['Quản lý rủi ro'],
};
function staffLook(n:number) {
  if(n===2||n===55||n>=67)return;
  if(n>=31&&n<=36)return 'desk' as const;
  if(n>=37&&n<=42)return 'house' as const;
  if(n===46)return 'bartender' as const;
  if(n>=43&&n<=48||n===66)return 'attendant' as const;
  if(n>=61&&n<=63)return 'technician' as const;
  if(n===64)return 'security' as const;
  if(n===65)return 'lifeguard' as const;
  return 'manager' as const;
}
// The free-form router can ask specialists for estimates. Only the GM signs any change.
const proposalScopes:Record<Change['kind'],AgentId[]>={
  rate:['A07','A13','A14','A16','A19'],
  discount:['A07','A13','A14','A16','A19'],
  budget:['A01','A03','A07','A09','A19','A25'],
  staff:['A03','A25','A27','A31','A37','A43'],
  purchase:['A43','A44','A49','A50','A52'],
};
export const registry=rows.map(([name,action,required,unit,evaluate,recipient,model],index)=>{
  const id=('A'+String(index+1).padStart(2,'0')) as AgentId, block=Math.floor(index/6);
  const inputs=required.split(' ');
  const npcLook=staffLook(index+1), npc=Boolean(npcLook);
  const player=id==='A02';
  const proposals=(Object.keys(proposalScopes) as Change['kind'][]).filter(kind=>proposalScopes[kind].includes(id));
  const reads=[...new Set([...inputs,
    ...(['A07','A13','A14','A67','A69','A72'].includes(id)?['sold','rooms','rate','discount','roomCost','fixedMonthly']:[]),
    ...(id==='A44'?['stock','unitCost']:[]),
  ])];
  return {id,name,action,block,department:teams[block],reportsTo:recipient,recipient,
    aliases:[...new Set([id,...name,...(aliases[id]??[])])],skills:[action[0],unit[0]],
    scope:teams[block][0],title:name[0],npc,npcLook,npcRef:npc?'aurelia-'+id:undefined,
    persona:player?'Người chơi chủ trì và quyết định':name[0]+' báo cáo với GM theo xưng hô đã chọn. '+action[0]+'.',
    permissions:{read:reads,tools:player?['approve','reject']:['assess:'+id,...proposals.map(kind=>'preview:'+kind)],proposals,execute:player},
    channels:player?[]:['message','mail','call',npc?'boardroom':'remote'],availability:player?'player':'idle',
    role:id==='A02'?'player':id==='A68'?'service':'specialist', model:model===true, kpi:unit, objective:action,
    style:model?['Trao đổi theo vai trò và nêu phương án','Role-based discussion with trade-offs'] as Copy:['Đọc số liệu, nêu điều kiện','Lead with evidence and constraints'] as Copy,
    inputs,reads:inputs,tool:'assess:'+id,output:'assessment',escalation:'flag-or-missing',memory:'private-last-eight',
    fallback:action,evaluate};
});
export const agent=(id:string)=>registry.find(a=>a.id===id);
