import {agent} from './registry';
import {normalize} from './knowledge';
import type {AgentId} from './scenarios';
import {aggregate,capacity,description,million,number,period,previousPeriod,today,vnd,M,when} from './businessHistory';
import {channels,ledger,plan,type Business,type Family,type InputContext} from './businessEngine';
export * from './businessEngine';

interface Analysis {
  intent:'report'|'challenge'|'propose'|'clarify'|'question';
  targets:AgentId[];
  replies:{from:AgentId;text:string;source:string}[];
  board?:{title:string;period:string;source:string;unit:string;rows:{label:string;value:number}[]}
}
const route:Record<Family,AgentId[]>={
  growth:['A19','A21','A20','A07'],reviews:['A56','A23','A43','A37'],
  mice:['A18','A43','A44','A37','A64'],staffing:['A25','A27','A03'],
  savings:['A07','A49','A50','A13'],bundle:['A13','A19','A43','A07','A27','A65'],
};
function familyOf(q:string):Family|undefined{
  if(/\b(mice|su kien|tiec|doan|khach doan|hoi nghi|banquet)\b/.test(q))return 'mice';
  if(/\b(google|maps|review|danh gia|xep hang|phan hoi khach)\b/.test(q))return 'reviews';
  if(/\b(tiktok|facebook|momo|chien dich|kenh quang cao|ba kenh|3 kenh|marketing)\b/.test(q))return 'growth';
  if(/\b(combo|goi cuoi tuan|cuoi tuan|goi tra|chi tra|goi ho boi)\b/.test(q))return 'bundle';
  if(/\b(qua tai|nghi viec|thieu nguoi|xoay ca|tai cong viec|tai ca)\b/.test(q))return 'staffing';
  if(/\b(chi phi ngam|chi phi an|that thoat|bao ve adr|tiet kiem|giam hao hut|vuot dinh muc)\b/.test(q))return 'savings';
}
function report(b:Business,input:string):Analysis {
  const requested=period(b.now,input),prior=previousPeriod(requested);
  const stats=aggregate(b.history,requested,b.now),before=aggregate(b.history,prior,b.now);
  const source='Sổ phiên v'+b.version+' · '+description(requested)+' · '+stats.coverage+' ngày · '+when(b.now);
  const heard=normalize(input);
  const focus=/\b(f b|fb|am thuc|tra chieu)\b/.test(heard);
  const dining=focus;
  const base=dining?before.fb+before.tea:before.revenue;
  const result=dining?stats.fb+stats.tea:stats.revenue;
  const ids:AgentId[]=dining?['A43','A69']:['A69','A13'];
  if(!stats.days){
    const question=requested.end>today(b.now)?'Kỳ còn mở, chưa có ngày đã chốt.':'Chưa có ngày đã chốt trong kỳ. Hãy chọn kỳ khác.';
    return {intent:'clarify',targets:['A69'],replies:[{from:'A69',text:question,source}]};
  }
  const board={title:dining?'Ẩm thực và trà chiều':'Doanh thu đã chốt',period:description(requested),source,unit:'triệu ₫',
    rows:[{label:'Phòng',value:stats.room/M},{label:'F&B',value:stats.fb/M},{label:'Trà',value:stats.tea/M},{label:'Lợi nhuận',value:stats.profit/M}]};
  const full=before.days===prior.end-prior.start&&stats.days===requested.end-requested.start;
  const diff=result-base;
  const compare=!full?'Thiếu dữ liệu đối chiếu, chưa thể kết luận xu hướng.':
    'So với '+description(prior)+' ('+million(base)+'), '+(diff<0?'giảm ':diff>0?'tăng ':'không đổi ')+million(Math.abs(diff))+'. '+
    (diff>=0&&heard.includes('giam')?'Dữ liệu chưa xác nhận giả định sụt giảm. ':'')+
    (diff<=0&&heard.includes('tang')?'Dữ liệu chưa xác nhận giả định tăng. ':'')+
    (focus?'':'Phòng '+million(stats.room-before.room)+' · ')+
    'F&B '+million(stats.fb-before.fb)+' · trà '+million(stats.tea-before.tea)+'.';
  const text=description(requested)+' · '+stats.coverage+' ngày. '+(dining?'Ẩm thực gồm trà ':'Doanh thu ')+million(result)+'. '+compare+
    ' Công suất '+number(stats.occupancy)+'%, ADR '+vnd(stats.adr??NaN)+', RevPAR '+vnd(stats.revpar??NaN)+'.';
  return {intent:'report',targets:ids,board,replies:[
    {from:ids[0],source,text},{from:ids[1],source,text:dining?'Khách ngoài '+stats.outside+' suất. Số phản ánh toàn cơ sở '+stats.complaints+'.':
      'Có '+stats.sold+'/'+stats.available+' đêm bán, '+stats.cancelled+' hủy. Doanh thu phòng thuần '+million(stats.room)+'. So sánh thêm theo đêm khi kỳ dài ngắn khác nhau.'}
  ]};
}
export function analyze(b:Business,text:string,previous:string,ctx:InputContext={}):Analysis|undefined{
  const q=normalize(text),prev=normalize(previous);
  if(/\b(sql|bash|powershell|http|https|moi hop|trieu tap|ket thuc hop|huy hop)\b/.test(q))return;
  const was=familyOf(prev);
  const last=b.proposals.at(-1);
  const source=b.site+' · phiên v'+b.version+' · '+when(b.now);
  const reply=(from:AgentId,response:string,intent:Analysis['intent']='question'):Analysis=>({
    targets:[from],intent,replies:[{from,text:response,source}]});
  const follow=/\b(vua roi|do|nay|truoc|con lai|phan nua|mot nua|thay vi|giam con|doi thanh|sua lai|thay bang|doi con|ha con|tran con|chi tra)\b/.test(q);
  if(last&&/\b(ai|nguoi nao)\b/.test(q)&&/\b(phu trach|de xuat|thuc hien)\b/.test(q)){
    const related=b.tasks.filter(t=>t.proposal===last.id&&t.depends.length);
    return reply('A05',last.title+' v'+last.version+' do '+agent(last.owner)!.title+' đề xuất. '+
      (related.length?related.map(t=>agent(t.owner)!.title+' · '+t.title+' · hạn '+when(t.due)).join('\n'):'Chưa phân công triển khai.'));
  }
  const outside=q.match(/\bkhach ngoai(?: dung| giu| dat| co)? (\d+) suat\b/);
  const noGuard=/\b(khong co|thieu|vang) (?:ca )?cuu ho\b/.test(q);
  if(outside||noGuard||/\b(suc chua|tran goi|bao nhieu goi|so goi)\b/.test(q)){
    const service={...b.service,external:outside?Number(outside[1]):b.service.external,lifeguard:noGuard?false:b.service.lifeguard};
    if(service.external>service.tea)return reply('A65','Suất khách ngoài vượt công suất. Hãy xác minh lịch trước.','clarify');
    const s=capacity(service);
    return reply('A65',(outside||noGuard?'Giả định chưa cập nhật lịch. ':'')+'Khung này nhận tối đa '+s.pool+' gói có hồ và '+s.teaOnly+' gói chỉ trà nếu chọn riêng từng phương án. '+
      (service.lifeguard?'Ca cứu hộ hợp lệ.':'Chưa có ca cứu hộ hợp lệ.'));
  }
  const raw=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const money=raw.match(/(-?\d+(?:[.,]\d+)?)\s*(trieu|tr\b|ty\b|dong|vnd|₫)/);
  const count=q.match(/\b(\d+) (khach|nguoi|pax)\b/);
  const half=/\b(mot nua|phan nua|chia doi)\b/.test(q);
  const contextual=familyOf(q);
  const revision=Boolean(money||half||count||follow);
  let family=contextual??(revision?was:undefined);
  if(!family&&revision&&last&&last.status==='PENDING_APPROVAL'&&(half||money||count)&&
     !/\b(gia phong|giam gia|chi phi phong|tang luong|phan ca)\b/.test(q)){
    const pending=b.proposals.filter(p=>p.status==='PENDING_APPROVAL');
    if(pending.length>1)return reply('A05','Có nhiều bản chờ ký. Hãy nêu chủ đề cần điều chỉnh.','clarify');
    family=last.family;
  }
  if(/\b(so sanh|doi chieu)\b/.test(q)&&/\b(phuong an|chien dich|ke hoach)\b/.test(q)){
    const selected=b.proposals.filter(p=>!family||p.family===family).slice(-3);
    const comparison=selected.map(p=>p.title+' v'+p.version+' · '+million(p.budget)+' · '+p.forecast);
    if(!comparison.length)return reply('A07','Chưa có bản kế hoạch để đối chiếu. Hãy chọn mục tiêu và ngân sách.','clarify');
    return reply('A07',comparison.join('\n')+'\nSo sánh theo dự kiến. Chưa ghi thay đổi.','report');
  }
  const history=/\b(tuan|thang|quy|nam nay|nam truoc|hom qua|hom nay|ngay qua|ngay truoc|week|month|quarter|year|tong ket|bao cao di)\b/.test(q);
  if(history&&!money&&!count&&!half&&!/\b(de xuat|ke hoach|trien khai|thu hut)\b/.test(q)&&
    !(family==='bundle'&&/\b(cach nao|co cach|khong ha|khong giam|tang khach|combo|goi)\b/.test(q))){
    if(/-\d+\s*ngay/.test(raw))return reply('A69','Số ngày cần là số nguyên dương.','clarify');
    return report(b,q+(!contextual&&/\b(the con|con|vay)\b/.test(q)&&/\b(f b|am thuc)\b/.test(prev)?' f b':''));
  }
  if(!family)return;
  if(ctx.targets?.length&&!ctx.targets.some(i=>route[family!].includes(i)||i==='A67'||i==='A68'))return;
  const existing=b.proposals.slice().reverse().find(p=>p.family===family&&p.status==='PENDING_APPROVAL');
  if(existing&&/\b(phan bien|chat van|rui ro|ly do|vi sao)\b/.test(q)&&!money&&!half&&!count)
    return reply(existing.jobs[0]?.reviewer??'A07',existing.objection+' '+existing.forecast,'challenge');
  if(/\b(da duyet|phe duyet|chap thuan|dong y|bac bo|tu choi|huy lenh)\b/.test(q)&&!money&&!half&&!count)
    return reply('A05','Mở mục thực thi và chọn chính xác bản để ký hoặc bác bỏ. Không đổi ngân sách từ lệnh thoại.');
  if(!existing&&half)return reply('A05','Cần nêu rõ đề xuất và trần muốn điều chỉnh.','clarify');
  const prior=existing;
  const guests=count?Number(count[1]):prior?.guests??0;
  if(family==='mice'&&(!guests||guests>10000||/-\d+/.test(raw)))return reply('A18','Đoàn có bao nhiêu khách? Cần số nguyên từ 1 đến 10.000.','clarify');
  const amount=money?Math.round(Number(money[1].replace(',','.'))*(money[2]==='ty'?1e9:money[2].startsWith('tr')?M:1)):undefined;
  if(amount!==undefined&&(!Number.isSafeInteger(amount)||amount<0||amount>1e12))
    return reply('A07','Cần ngân sách không âm, ghi rõ đơn vị đồng hoặc triệu.','clarify');
  if(!money&&!half&&/\b(ngan sach|tran chi)\b/.test(q)&&/\d/.test(q)&&!count)
    return reply('A07','Đơn vị ngân sách là đồng hay triệu đồng?','clarify');
  const budget=amount??(half&&prior?Math.floor(prior.budget/2):prior?.budget??0);
  if(family==='growth'&&!budget)return reply('A19','Cần trần ngân sách thử nghiệm theo triệu đồng để so sánh kênh và ROI.','clarify');
  const found=channels.filter(c=>q.includes(c.toLowerCase())||prev.includes(c.toLowerCase())&&!contextual);
  const selected=found.length?found:prior?.channels??channels;
  const pool=/\b(chi tra|khong ho boi|bo ho boi)\b/.test(q)?false:prior?.pool??true;
  const p=plan(b,family,budget,guests,pool,selected,ctx,prior);
  const gap=p.budget-ledger(b).available;
  const alternative=prior?'Thay v'+prior.version+' ('+million(prior.budget)+', '+prior.title+'). ':'';
  const preview=alternative+p.title+' v'+p.version+' · '+million(p.budget)+'. '+p.forecast+' Chưa giữ tiền. Mở Thực thi để xem và ký.';
  const messages:Partial<Record<AgentId,string>>={};
  messages[p.owner]=preview;
  for(const job of p.jobs)if(job.owner!==p.owner)messages[job.owner]=job.title+' · '+vnd(job.budget)+' · '+job.criterion+'.';
  if(family==='mice'){
    messages.A43='Cần '+Math.ceil(guests/12)+' nhân viên bàn, hiện có '+b.service.staff+' ca trước khi trừ vị trí trực.';
    messages.A44='Định mức '+(guests*b.ops.batchKg/b.ops.batchPortions).toFixed(2)+' kg, tồn '+b.ops.stock+' kg.';
    messages.A37='Cần xác nhận số phòng lưu trú. Có '+b.service.rooms+' phòng trống trong khung hiện tại.';
  }
  if(family==='bundle'){
    messages.A13='Còn '+b.service.rooms+' phòng. Đề xuất giữ ADR và giới hạn số gói theo khung dịch vụ.';
    messages.A27='Có '+b.service.staff+' nhân viên. Giả định tối đa 4 gói/người/khung, phải trừ vị trí trực trước khi nhận khách.';
  }
  if(family==='reviews'){
    messages.A43='Kiểm lại thời gian lên món cho nhóm phàn nàn về nhà hàng.';
    messages.A37='Đối chiếu biên bản nghiệm thu với phản ánh về phòng trước khi trả lời.';
  }
  if(family==='savings')messages.A13='Giữ giá và đo chi phí biến đổi theo đêm phòng bán.';
  if(family==='staffing')messages.A25=preview;
  const reviewer:AgentId=family==='mice'?'A64':family==='bundle'?'A65':family==='reviews'?'A23':family==='staffing'?'A03':family==='savings'?'A50':'A07';
  messages[reviewer]=p.objection;
  if(gap>0||family==='bundle')messages.A07=(messages.A07??'')+(gap>0?' Thiếu '+vnd(gap)+', hãy giảm trần hoặc hủy phần chưa chạy.':' Khoản phụ trội trà phải được bù bằng lãi góp tăng thêm.');
  const replies=(Object.keys(messages) as AgentId[]).map(from=>({from,text:messages[from]!,source:source+' · '+p.id}));
  return {intent:'propose',targets:replies.map(row=>row.from),replies};
}
