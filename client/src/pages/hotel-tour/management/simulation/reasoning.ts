import { lookup,normalize } from './knowledge';
import { applyChange,economics,fmt,ingredients,metrics,nonnegative,previewChange,type Change,type Operations } from './operations';
import { agent,registry } from './registry';
import { revenueDefaults } from './revenue';
import { openingFacts,type AgentId,type Scenario } from './scenarios';
export { normalize,knowledgeBase } from './knowledge';
export { applyChange,createOperations,discountPreview,metrics,type Change,type Operations } from './operations';

type Intent='meet'|'question'|'report'|'challenge'|'message'|'propose'|'clarify'|'end'|'approve'|'reject';
type Reply={from:AgentId;text:string;source:string};
export interface Plan {
  targets:AgentId[];
  intent:Intent;
  reason:string;
  confidence:number;
  replies:Reply[];
  proposal?:Change;
  days:number;
  tools:string[];
}
export interface Conversation {
  exchange?:AgentId[];
  targets:AgentId[];
  previous:string;
  directed?:AgentId[];
  report?:string;
  pending?:Change;
}
const roleAliases=registry.flatMap(role=>role.aliases.map(name=>({name:normalize(name),id:role.id})))
  .filter(({name})=>name!=='bao cao')
  .sort((a,b)=>b.name.length-a.name.length);
function mentioned(query:string){
  // Prefer a complete job title to a shorter department name contained within it.
  let rest=' '+query+' ';
  const matches:{id:AgentId;pos:number}[]=[];
  for(const alias of roleAliases){
    const token=' '+alias.name+' ',pos=rest.indexOf(token);
    if(pos===-1)continue;
    matches.push({id:alias.id,pos});
    rest=rest.slice(0,pos)+' '.repeat(token.length)+rest.slice(pos+token.length);
  }
  return [...new Set(matches.sort((a,b)=>a.pos-b.pos).map(m=>m.id))];
}
const ask=(text:string):Plan=>({
  targets:[],intent:'clarify',reason:'Cần xác nhận thêm',confidence:0,days:1,tools:[],
  replies:[{from:'A68',text,source:'Điều phối · chờ GM'}],
});
const routeHints:[RegExp,AgentId][]=[
  [/\b(nguyen lieu|dinh luong|bep banh|suat an)\b/,'A44'],
  [/\b(hoa hong|han muc kenh)\b/,'A17'],
  [/\b(doanh thu|cong suat|lap day|adr|revpar|occupancy)\b/,'A13'],
  [/\b(hoa von|lai gop|loi nhuan|bien phi|dinh phi|chi phi|tai chinh)\b/,'A07'],
  [/\b(gia phong|giam gia|chiet khau|uu dai)\b/,'A14'],
  [/\b(nhap hang|nhap kho|mua them)\b/,'A49'],
  [/\b(bo sung ca|doi ca|thieu ca|lich lam viec|ca truc)\b/,'A27'],
  [/\b(tiep can|quang ba|chien dich)\b/,'A19'],
  [/\b(phan nan|khieu nai|su co khach)\b/,'A57'],
  [/\b(ve sinh|phong ban|phong chua sach)\b/,'A37'],
  [/\b(bao cao|tong quan|tinh hinh|hom nay the nao)\b/,'A67'],
];
const owner:Record<Change['kind'],AgentId>={rate:'A14',discount:'A14',purchase:'A49',staff:'A27',budget:'A09'};

function changeRequested(raw:string,query:string,pending?:Change){
  const values=[...raw.matchAll(/(-?\d+(?:[.,]\d+)?)\s*(?:%|phan tram)/g)].map(m=>Number(m[1].replace(',','.')));
  const firstNumber=raw.match(/(?:^|\s)(-?\d+(?:[.,]\d+)?)\s*(kg|kilogam|ca|trieu|ty|dong|vnd|₫)(?!\w)/);
  const value=firstNumber?Number(firstNumber[1].replace(',','.')):NaN;
  const unit=firstNumber?.[2];
  const continued=/\b(thay|con|phuong an do|vua roi|neu|doi)\b/.test(query);
  const kind=(k:Change['kind'],v:number)=>({kind:k,value:v});
  const price=/\b(gia phong|gia niem yet|dat gia|doi gia|dieu chinh gia|giam gia|chiet khau|uu dai|discount)\b/.test(query);
  const change=/\b(tang|giam|dat|doi|chinh|tang them|phan bo|nang|sua|thay|ha|them|bo sung|cap|len|xuong)\b/.test(query);
  if(/\b(nhap|mua|bo sung nguyen lieu)\b/.test(query)&&!/\b(thu nhap|nhap vai|luot mua|nhap xuat|ban nhap|viet nhap|thu mua|mua vu)\b/.test(query)
    &&(!/\b(bao cao|uoc tinh|du bao|can mua|de xuat mua bao nhieu)\b/.test(query)||/\d+\s*kg/.test(query)))
    return kind('purchase',unit==='kg'||unit==='kilogam'?value:NaN);
  if(/\b(ca|phan ca|nhan su)\b/.test(query)&&/\b(bo sung|tang|them|phan ca)\b/.test(query))
    return kind('staff',unit==='ca'?value:NaN);
  if(/\bngan sach\b/.test(query)&&change||price&&unit&&change&&!values.length){
    const money=unit==='trieu'?value:unit==='ty'?value*1000:['dong','vnd','₫'].includes(unit??'')?value/1e6:NaN;
    const k=query.includes('ngan sach')?'budget':'rate';
    if(/\b(tang|giam|them|cong|tru)\b/.test(query)&&!/\b(len|xuong|thanh|con)\b/.test(query))return kind(k,NaN);
    return kind(k,money);
  }
  if((price&&values.length||pending?.kind==='discount'&&values.length&&(continued||/^\d/.test(query))||
     /\b(giam gia|giam \d+ phan tram|giam \d+ thay|chiet khau|doi gia|dieu chinh gia|dat gia phong)\b/.test(query)||
     /\bgiam\s+\d+(?:[,.]\d+)?\s*%/.test(raw))&&!/\b(ota|hoa hong|cong suat|ngan sach|tang gia)\b/.test(query)){
    if(values.length>1&&!/\b(thay|tu|sang|xuong|len)\b/.test(query))return kind('discount',NaN);
    const oldFirst=/\btu\b.*\b(sang|xuong|len|con|thanh)\b/.test(query)||/\bthay vi\b/.test(query)&&raw.indexOf('thay vi')<raw.search(/\d/);
    return kind('discount',oldFirst?values.at(-1)??NaN:values[0]??NaN);
  }
}

function assessment(id:AgentId,ops:Operations,days:number) {
  const role=agent(id)!;
  const m=metrics(ops,days);
  const roomNights=ops.sold*days;
  // Only the current property fixture and approved simulation changes enter this frame.
  const base=openingFacts();
  const daily=metrics(ops,1);
  const facts={...base,rooms:ops.rooms*days,nights:roomNights,rate:daily.adr,roomRevenue:m.revenue,
    expectedRevenue:m.revenue,actual:m.revenue,target:base.expectedRevenue*days/7,occupancy:m.occupancy,
    fixed:ops.fixedMonthly*days/30,variable:ops.roomCost*roomNights,stock:ops.stock,
    unitCost:ops.kgCost,commission:ops.commission,ingredient:ops.batchKg,portions:ops.batchPortions,
    counted:base.counted+ops.stock-base.stock,received:base.received+ops.stock-base.stock,
    budget:ops.budget,spent:ops.spent,staff:ops.staff,requiredStaff:ops.requiredStaff,wage:ops.hourlyWage,
    shifts:base.shifts+ops.staff-base.staff,hours:base.hours+8*(ops.staff-base.staff),people:registry.length};
  const scoped:Record<string,number>={};
  for(const key of role.inputs){
    const datum=facts[key as keyof typeof facts];
    if(typeof datum!=='number'||!nonnegative(datum))return 'Chưa đủ dữ liệu để '+role.action[0].toLowerCase()+'. Xin đối chiếu lại đầu vào.';
    scoped[key]=datum;
  }
  const period=days+' ngày';
  const session:Scenario={id:'FREE',name:['Điều hành tự do','Free management'],issue:role.objective,period:[period,period],
    direction:'up',metric:role.kpi,agents:[id],value:0,goal:0,budget:ops.budget,limit:1,days,facts:scoped,options:[]};
  const data=role.evaluate(scoped,{scenario:session,revenue:revenueDefaults,decisions:ops.version-1,
    reports:0,open:0,day:0,result:m.revenue??0,eventType:'request',criterion:'contribution'});
  const output=typeof data==='number'?{value:data}:data;
  const explanation=output.supplement?.[0]??role.action[0];
  return explanation+' · '+fmt(output.value)+' '+role.kpi[0]+'.'+(output.flag?' Cần đối soát trước khi hành động.':'');
}

function replyFor(id:AgentId,ops:Operations,days:number,query:string,challenge:boolean,pending?:Change){
  const m=metrics(ops,days),e=economics(ops,days);
  const revenue='Doanh thu phòng '+fmt(m.revenue)+' triệu ₫ trong '+days+' ngày. Công suất '+fmt(m.occupancy)+'%, ADR '+fmt(m.adr)+' và RevPAR '+fmt(m.revpar)+' triệu ₫.';
  const available=ops.budget-ops.spent;
  if(id==='A07'){
    const risk=pending?.kind==='discount'?' Mức giảm '+fmt(pending.value)+'% làm giảm biên mỗi đêm. Cần chứng minh số đêm bán tăng thêm.':
      ' Tôi cần chi phí chiến dịch và lượt đặt tăng thêm trước khi đề nghị duyệt.';
    const check=e.breakEven===null?'Chưa xác định được điểm hòa vốn với biên hiện tại.':
      'Cần '+fmt(e.breakEven)+' đêm bán để bù định phí.';
    return (challenge?'Cần thử lại giả định nhu cầu. ':'')+'Lãi góp phòng '+fmt(e.contribution)+' triệu ₫, còn '+fmt(e.result)+' triệu ₫ sau định phí phân bổ, trước hoa hồng và thuế. '+check+risk;
  }
  if(id==='A19')return 'Đề nghị thử kênh trực tiếp trước khi giảm giá đại trà. '+assessment('A22',ops,days)+' Đo lượt đặt tăng thêm so với nhóm giữ giá.';
  if(id==='A13'||id==='A69'||id==='A67'||id==='A72')return revenue+' Giả định '+ops.sold+'/'+ops.rooms+' phòng mỗi ngày và giảm '+fmt(ops.discount)+'%.';
  if(id==='A09')return 'Ngân sách '+fmt(ops.budget)+' triệu ₫. Đã chi '+fmt(ops.spent)+', còn '+fmt(available)+' triệu ₫.';
  if(id==='A50')return 'Tồn nguyên liệu '+fmt(ops.stock)+' kg. '+assessment(id,ops,days);
  if(id==='A14')return 'Giá niêm yết '+fmt(ops.rate)+' triệu ₫/đêm, giảm '+fmt(ops.discount)+'%. '+revenue;
  if(id==='A17'){
    if(!nonnegative(ops.commission)||ops.commission>100||m.revenue===null)return 'Cần tỷ lệ hoa hồng và doanh thu OTA hợp lệ.';
    const amount=query.match(/(?:^|\s)(-?\d+(?:[.,]\d+)?)\s*trieu\b/);
    if(!amount)return 'Tỷ lệ hoa hồng '+fmt(ops.commission)+'%. Cần doanh thu riêng qua OTA theo triệu đồng để tính phí đúng kênh.';
    const base=Number(amount[1].replace(',','.'));
    if(!nonnegative(base))return 'Cần doanh thu OTA không âm theo triệu đồng.';
    return 'Giả định '+fmt(base)+' triệu ₫ qua OTA × '+fmt(ops.commission)+'% = '+fmt(base*ops.commission/100)+' triệu ₫ hoa hồng.';
  }
  if(id==='A05')return 'Tôi sẽ ghi rõ ý kiến khác biệt, người phụ trách và việc chờ duyệt. '+(pending?'Đang chờ quyết định về '+pending.title+'.':'Chưa nhận đề xuất cần ký.');
  return (challenge?'Cần kiểm tra điều kiện của phương án. ':'')+assessment(id,ops,days);
}

function completeQuantity(input:string,previous:string){
  const number=normalize(input),last=normalize(previous);
  if(!/^\d/.test(number))return input;
  if(/\b(suat|phan)\b/.test(number)&&/\b(nguyen lieu|dinh luong|bep truong)\b/.test(last))return 'Bếp trưởng kiểm tra nguyên liệu cho '+input;
  if(/\b(kg|kilogam)\b/.test(number)&&/\b(nhap kho|nhap hang|mua them)\b/.test(last))return 'Nhập kho '+input;
  if(/\bca\b/.test(number)&&/\b(them ca|bo sung|phan ca)\b/.test(last))return 'Bổ sung '+input;
  if(/\b(trieu|vnd|dong)\b/.test(number)&&/\bota\b/.test(last))return 'Tính hoa hồng OTA '+input;
  if(/\b(trieu|vnd|dong)\b/.test(number)&&/\bngan sach\b/.test(last))return 'Đặt ngân sách '+input;
  if(/\b(trieu|vnd|dong)\b/.test(number)&&/\b(gia phong|gia niem yet)\b/.test(last))return 'Đặt giá phòng '+input;
  if((input.includes('%')||number.includes('phan tram'))&&/\b(giam gia|chiet khau)\b/.test(last))return 'Giảm giá '+input;
  return input;
}
export function reason(command:string,ops:Operations,context:Conversation):Plan{
  const input=completeQuantity(command,context.previous);
  const raw=input.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const query=normalize(input);
  if(!query||input.length>2000||/\b(sql|powershell|cmd exe|bash|javascript|http|https)\b/.test(query))
    return ask('Xin nêu một yêu cầu nghiệp vụ trong phiên hiện tại.');
  if(query.split(' ').some(token=>/^a\d+$/.test(token)&&!agent(token.toUpperCase())))return ask('Mã vai trò chưa đúng. Xin chọn từ A01 đến A72.');
  const reference=lookup(input);
  const dayCount=raw.match(/(?:^|\s)(-?\d+(?:[.,]\d+)?)\s*(?:ngay|days?)\b/);
  const days=dayCount?Number(dayCount[1]):/\b(cuoi tuan|weekend)\b/.test(query)?2:/\b(thang|month)\b/.test(query)?30:/\b(tuan|week)\b/.test(query)?7:1;
  if(!Number.isInteger(days)||days<1||days>365)return ask('Xin chọn kỳ từ 1 đến 365 ngày nguyên.');
  const source='Phiên v'+ops.version+' · '+days+' ngày';
  const respond=(targets:AgentId[],intent:Intent,reason:string,replies:Reply[],proposal?:Change):Plan=>({
    targets,intent,reason,replies,proposal,days,confidence:targets.length ? .95 : .8,
    tools:[...targets.map(id=>agent(id)!.tool),...(proposal?['preview:'+proposal.kind]:[])],
  });
  if(reference)return respond(['A69'],'report','Tra cứu nguồn đào tạo',[{from:'A69',...reference}]);
  const end=/\b(ket thuc|huy|dong|giai tan)\s+(cuoc |buoi |lich )?(hop|trieu tap)\b/.test(query);
  if(end)return respond(['A05'],'end','Tổng hợp biên bản',[{from:'A05',text:'Tổng hợp nội dung trao đổi và các việc còn chờ.',source}]);
  const reject=/^(tu choi|bac bo|khong duyet|huy de xuat|reject)\b/.test(query);
  if(reject||/^(phe duyet|duyet|dong y|chap thuan|approve)\b/.test(query)){
    if(!context.pending)return ask('Chưa có đề xuất đang chờ. GM muốn xem tác động của thay đổi nào?');
    return respond(['A05'],reject?'reject':'approve','Yêu cầu xác nhận quyết định GM',
      [{from:'A05',text:'Xin xác nhận trực tiếp trên đề xuất “'+context.pending.title+'”.',source}]);
  }
  const challenge=/\b(phan bien|chat van|phan doi|kiem chung|challenge)\b/.test(query);
  const invitation=normalize(input.replace(/mới|mọi|hợp/giu,'')).match(/\b(moi|trieu tap|meeting|len tang (?:2|hai)|hop|doi lich)\b/);
  const meeting=Boolean(invitation)&&!challenge&&!/\b(khong moi|hop le|tong hop|phu hop|truong hop|phoi hop|bien ban|lich su)\b/.test(query);
  const message=/\b(nhan tin|nhan cho|gui tin|goi cho|bao cho)\b/.test(query);
  const follow=/\b(no|do|vua roi|truoc do|ben ay|bao cao nay|phuong an nay|the con|con ho)\b/.test(query);
  const explicit=mentioned(query);
  const byId=explicit.filter(id=>query.split(' ').includes(id.toLowerCase()));
  const chef=explicit.includes('A44')||/\b(nguyen lieu|dinh luong|gia von mon)\b/.test(query);
  const action=challenge?undefined:changeRequested(raw,query,context.pending);
  let targets=byId.length?byId:explicit;
  if(meeting&&!byId.length){
    const groups:[RegExp,AgentId][]=[[/\b(doanh thu|revenue)\b/,'A13'],[/\b(marketing|tiep thi)\b/,'A19'],[/\b(tai chinh|cfo)\b/,'A07']];
    const names=query.split(/\b(?:moi |trieu tap )/).at(-1)!.split(/\b(?:ban|thao luan|de|ve|bao cao)\b/)[0];
    const heads=groups.filter(([rule])=>rule.test(names)).map(([,id])=>id);
    if(heads.length)targets=[...new Set([...targets,...heads])];
    if(!targets.length&&/\b(moi nguoi|tat ca|cac truong|truong cac bo phan|cac phong ban|ca nhom|ca doi|toan bo)\b/.test(query)){
      const represented=new Set<number>();
      targets=registry.filter(r=>{
        if(!r.npc||r.block<1||represented.has(r.block))return false;
        represented.add(r.block);return true;
      }).map(r=>r.id);
    }
  }
  if(!byId.length&&chef&&!meeting&&/\b(suat|nguyen lieu)\b/.test(query)&&!action)targets=['A44'];
  if(challenge&&targets.length>1){
    const before=mentioned(query.split(/phan bien|chat van|phan doi/)[0]);
    if(before.length)targets=before;
  }
  if(context.directed?.length)targets=context.directed;
  const addressed=targets.length>0;
  if(action&&(!targets.length||targets.every(id=>id==='A67'||id==='A68'))){
    targets=[owner[action.kind]];
    if(action.kind==='discount'||action.kind==='rate'){
      if(/\b(revpar|adr|cong suat)\b/.test(query))targets.push('A13');
      if(/\b(loi nhuan|hoa von|bien phi|lai gop)\b/.test(query))targets.push('A07');
    }
  }
  if(!targets.length)targets=routeHints.filter(([rule])=>rule.test(query)).map(([,id])=>id);
  if(!targets.length&&(follow||challenge||meeting&&/\b(ho|lai)\b/.test(query)))targets=context.targets;
  if(!targets.length&&follow&&context.report)targets=['A72'];
  targets=[...new Set(targets)];
  if(targets.some(id=>!agent(id)||id==='A02'))return ask('A02 là vai trò của người chơi. Xin chọn người nhận trong danh bạ.');
  if(!targets.length)return ask(meeting?'GM muốn mời những bộ phận nào?':'GM muốn hỏi bộ phận hoặc chỉ số nào, trong kỳ nào?');
  if(meeting&&targets.length>71)return ask('Danh sách vượt quá số vai trò có thể liên lạc.');
  const route=(addressed?'Theo người nhận GM chọn':'Theo chủ đề và ngữ cảnh hội thoại')+' · '+
    targets.slice(0,4).map(id=>id+' '+agent(id)!.action[0].toLowerCase()).join(', ');
  if(!meeting&&action){
    try{
      const sponsor=targets.find(id=>agent(id)!.permissions.proposals.includes(action.kind));
      if(!sponsor)return ask('Yêu cầu này nằm ngoài phạm vi người nhận. GM muốn chuyển cho '+agent(owner[action.kind])!.title+' không?');
      targets=[sponsor,...targets.filter(id=>id!==sponsor)];
      const proposal=previewChange(ops,action.kind,action.value);
      const prior=context.pending;
      const oldDiscount=raw.match(/thay (?:cho|vi)\s+(\d+(?:[.,]\d+)?)\s*(?:%|phan tram)/);
      const priorRate=oldDiscount?Number(oldDiscount[1].replace(',','.')):prior?.kind==='discount'?prior.value:undefined;
      let compare=prior?.kind===action.kind?' Phương án trước “'+prior.title+'”.':'';
      if(action.kind==='discount'&&priorRate!==undefined&&priorRate>=0&&priorRate<=70){
        const original={...ops,discount:priorRate},proposed={...ops,discount:action.value};
        const originalResult=economics(original,days).result,proposedResult=economics(proposed,days).result;
        if(originalResult!==null&&proposedResult!==null){
          compare=' So với mức giảm '+fmt(priorRate)+'% (RevPAR '+fmt(metrics(original,days).revpar)+' triệu ₫), chênh lệch kết quả '+fmt(proposedResult-originalResult)+' triệu ₫ trong '+days+' ngày.';
        }
      }
      const replies=targets.map((from,index)=>{
        const preview=index===0?proposal.preview+compare:
          replyFor(from,applyChange(ops,proposal),days,query,false,proposal);
        return {from,text:preview+' Đang chờ GM xác nhận.',source};
      });
      return respond(targets,'propose',route,replies,proposal);
    }catch(error){
      if(!Number.isFinite(action.value))return ask(({discount:'Xin nêu mức giảm theo phần trăm.',rate:'Giá phòng mới là bao nhiêu triệu đồng/đêm?',
        budget:'Xin nêu trần ngân sách mới theo triệu đồng.',purchase:'Cần nhập bao nhiêu kg nguyên liệu?',staff:'Cần bổ sung bao nhiêu ca làm việc?'})[action.kind]);
      return ask(error instanceof RangeError?error.message:'Kiểm tra lại giả định.');
    }
  }
  let kitchen:string|undefined;
  if(!meeting&&targets.includes('A44')&&/\b(suat|nguyen lieu|dinh luong|du cho)\b/.test(query)){
    const guests=raw.match(/(-?\d+(?:[.,]\d+)?)\s*(?:suat|phan|portions?)\b/);
    if(!guests)return ask('GM cần kiểm tra nguyên liệu cho bao nhiêu suất?');
    const portions=Number(guests[1].replace(',','.')),result=ingredients(ops,portions);
    if(!result)return ask('Cần số suất nguyên dương, định lượng mẻ và số tồn hợp lệ.');
    kitchen='Theo định mức '+fmt(result.perGuest)+' kg/suất, '+portions+' suất cần '+fmt(result.need)+' kg. Còn '+fmt(ops.stock)+' kg trong kho, '+
      (result.remaining>=0?'đủ và dư ':'thiếu ')+fmt(Math.abs(result.remaining))+' kg. Giá vốn '+fmt(result.costPerGuest)+' triệu ₫/suất. Chưa trừ nhu cầu các món khác.';
  }
  const intent=meeting?'meet':challenge?'challenge':message?'message':/\b(bao cao|thong ke|report)\b/.test(query)?'report':'question';
  const referenceText=challenge||follow?(context.pending?.title??context.report??context.previous):'';
  const replies=targets.map(from=>{
    const detail=from==='A44'&&kitchen?kitchen:replyFor(from,ops,days,raw,challenge,context.pending);
    return {from,text:(referenceText?'Về “'+referenceText.slice(0,120)+'”. ':'')+detail,source};
  });
  if(intent==='challenge'&&context.exchange&&!context.directed?.length&&targets.length===1&&context.exchange.includes(targets[0])){
    const others=mentioned(query).filter(id=>id!==targets[0]&&context.exchange!.includes(id));
    if(others.length===1){
      const from=others[0];
      const response=replyFor(from,ops,days,raw,true,context.pending);
      replies.push({from,text:'Về ý kiến “'+replies[0].text.slice(0,100)+'…” '+response,source});
      return respond([...targets,from],intent,route+' · Đối chiếu với '+agent(from)!.title,replies);
    }
  }
  return respond(targets,intent,route,replies);
}
