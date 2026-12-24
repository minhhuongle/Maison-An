import {dispatch,drive,type Workflow} from './officeWork';
import type {AgentId} from './scenarios';
import type {Business} from './businessEngine';
import {iso,today,vnd} from './businessHistory';
import {person} from './staffDirectory';

type Action='request'|'accept'|'move'|'handoff'|'verify'|'done'|'escalate'|'review';
export interface ShiftEvent {
  id:string;caseId:string;at:number;actor:AgentId;to:AgentId;action:Action;
  area:string;note:string;due:number;version:number;
}
type Stay={id:string;start:number;status:'blocked'|'ready'|'occupied'|'waiting';engineer?:AgentId;
  verified?:number;wait?:number;substitute?:boolean;room?:string;policy:number};
export interface Shift {
  work?:Workflow;
  journal:ShiftEvent[];stays:Stay[];reports:{day:number;text:string}[];
  policy:number;repair:'auto'|'pass'|'fail'|'late';absent?:AgentId;review?:number;
}
export function newShift():Shift{return {journal:[],stays:[],reports:[],policy:1,repair:'auto'};}
export function trend(b:Business,day:number) {
  const nights=b.history.filter(r=>r.day<day&&[5,6].includes(new Date(r.day*86400000).getUTCDay())).slice(-4);
  const ratio=(i:number)=>{
    const rows=nights.slice(i,i+2);
    return rows.reduce((n,d)=>n+d.sold,0)/rows.reduce((n,d)=>n+d.available,0);
  };
  if(nights.length!==4||!Number.isFinite(ratio(0)+ratio(2)))return;
  const rate=(i:number)=>(ratio(i)*100).toFixed(1)+'%';
  const revenue=(i:number)=>nights[i].room+nights[i+1].room;
  const roomFall=revenue(2)<revenue(0),occupancyFall=ratio(2)<ratio(0);
  const metric=roomFall?(occupancyFall?'Doanh thu phòng và công suất':'Doanh thu phòng'):'Công suất';
  const label=(i:number)=>iso(nights[i].day)+'–'+iso(nights[i+1].day)+' · '+rate(i)+' · '+vnd(revenue(i));
  return {fall:roomFall||occupancyFall,roomFall,occupancyFall,metric,note:label(0)+' → '+label(2)};
}

// The session clock is the only scheduler. Fast-forward visits every relevant boundary.
export function runShift(s:Shift,b:Business,from:number,occupied:AgentId[],notice:(e:ShiftEvent)=>void) {
  const busy=(i:AgentId)=>s.absent===i||occupied.includes(i);
  for(let day=today(from);day<=today(b.now);day++){
    const base=day*1440;
    const at=(m:number)=>base+m>from&&base+m<=b.now;
    function record(minute:number,kind:string,actor:AgentId,to:AgentId,action:Action,area:string,note:string,eta=5){
      const caseId=iso(day)+'-'+kind;
      const id=caseId+'-'+minute+'-'+actor+'-'+to+'-'+action;
      if(s.journal.some(e=>e.id===id))return;
      const event={id,caseId,at:base+minute,actor,to,action,area,note,due:base+minute+eta,version:b.version};
      s.journal.push(event);
      if(to==='A02')notice(event);
    }
    const service=b.service;
    if(at(540))record(540,'am','A31','A37','request','Sảnh','Kiểm tra phòng cần bàn giao. Còn '+service.rooms+' phòng.');
    if(at(542))record(542,'am','A37','A38','accept','Buồng phòng','Đã nhận danh sách. Kiểm tra tầng 4 trước.');
    if(at(545)&&s.work&&!busy('A38'))s.work.trips.push(dispatch('linen',base+545,'A38','A39'));
    if(at(545)&&!busy('A38'))record(545,'am','A38','A37','move','Thang nội bộ','Mang xe vải lên hành lang tầng 4.');
    const work=s.work;
    function route(kind:'linen'|'repair'|'inspect'|'tea'){
      if(!work)return;
      const trip=work.trips.find(t=>today(t.began)===day&&t.id.endsWith('/'+kind));
      if(!trip)return;
      for(let now=Math.max(from,trip.began)+1;!trip.finished&&now<=Math.min(b.now,base+1439);now++){
        if(busy(trip.actor)){trip.reason='Đang chờ người thay';trip.waiting++;continue;}
        drive(trip,work,now);
      }
      return trip;
    }
    const linen=route('linen');
    if(linen?.finished&&linen.finished>from&&work){
      const when=linen.finished-base;
      record(when,'am','A38','A39','handoff','Tầng 4','Vải sạch đã đến phòng. Mời kiểm tra.');
      work.trips.push(dispatch('inspect',linen.finished,'A39','A37'));
    }
    const inspection=route('inspect');
    if(inspection?.finished&&inspection.finished>from)record(inspection.finished-base,'am','A39','A31','done','Tầng 4','Đã đối chiếu và nghiệm thu đồ vải.');
    const stats=at(550)?trend(b,day):undefined;
    if(stats?.fall){
      s.review=base+570;
      for(const [idx,id] of (['A19','A16','A43','A07'] as AgentId[]).entries())
        record(550,'demand','A13',id,'request','Điều hành',stats.metric+' cuối tuần giảm. '+stats.note+'. Cần đối chiếu '+['kênh','đơn đoàn','suất trà','biên lợi nhuận'][idx]+'.',20);
      record(550,'demand','A05','A02','review','Tầng 2',stats.metric+' cuối tuần giảm. '+stats.note+'. Mời họp lúc 09:30 nhé? Có thể giao các bộ phận họp trước.',20);
    }

    if(at(560)&&service.tea>0)record(560,'tea','A47','A44','request','Lounge','Đối chiếu định lượng cho '+service.tea+' suất trà.');
    if(at(565)&&service.tea>0)record(565,'tea','A44','A47','verify','Bếp','Đã rà số suất. Ca có '+service.staff+' nhân viên.');
    if(at(810)&&s.stays.some(r=>r.status==='waiting')){
      record(810,'overdue','A31','A02','escalate','Sảnh','Phòng 405 còn vướng bàn giao ca trước. Giữ chặn, chưa gán thêm khách.');
    }else if(at(810)){
      const prev=s.stays.at(-1);
      const memory=prev?.wait!==undefined?' Lần trước chờ '+prev.wait+' phút. '+(prev.policy===s.policy&&service.rooms>0?'Ưu tiên dọn trước.':'Điều kiện thay đổi, phải kiểm tra lại.'):'';
      s.stays.push({id:iso(day)+'-405',start:base+810,status:'blocked',policy:s.policy});
      record(810,'405','A31','A38','request','Sảnh','Khách đến sớm. Kiểm tra phòng 405.'+memory,15);
    }
    const stay=s.stays.find(r=>r.start===base+810);
    if(stay){
      if(at(812))record(812,'405','A38','A61','handoff','405','Đã dọn xong. Điều hòa lỗi, giữ phòng chờ kỹ thuật.',13);
      if(at(813)){
        stay.engineer=(['A61','A63'] as AgentId[]).find(id=>!busy(id));
        if(stay.engineer)record(813,'405',stay.engineer,'A31','accept','Kỹ thuật','Đã nhận việc, lấy dụng cụ. Dự kiến xong 13:45.',12);
      }
      if(at(814)&&stay.engineer&&work){
        const available=work.materials&&!busy('A50');
        record(814,'405','A50',stay.engineer,available?'handoff':'escalate','Kho',
          available?'Đã giao bộ kiểm tra điều hòa.':'Chưa cấp được dụng cụ, giữ chặn phòng.');
        if(!available)stay.engineer=undefined;
      }
      if(at(814)&&stay.engineer&&work){
        if(busy(stay.engineer)&&!busy('A63'))stay.engineer='A63';
        work.trips.push(dispatch('repair',base+814,stay.engineer,'A37'));
      }
      const repair=route('repair');
      if(at(814)&&stay.engineer)record(814,'405',stay.engineer,'A38','move','Thang nội bộ','Đang lên phòng 405 kiểm tra điều hòa.');
      if(at(815))record(815,'405','A31','A47','request','Sảnh','Mời trà chào đón trong định mức.');
      if(at(816)&&!busy('A47'))record(816,'405','A47','A31','accept','Lounge','Em chuẩn bị khay trà.');
      if(at(818)&&!busy('A47'))record(818,'405','A47','A31','move','Sảnh','Đang mang khay ra sảnh.');
      if(at(818)&&!busy('A47')&&work)work.trips.push(dispatch('tea',base+818,'A47','A31'));
      const tea=route('tea');
      if(tea?.finished&&tea.finished>from)record(tea.finished-base,'405','A47','A31','done','Sảnh','Đã phục vụ khách chờ.');
      if(at(825)){
        if(stay.engineer&&busy(stay.engineer)){
          const other=stay.engineer==='A61'?'A63':'A61';
          if(!busy(other)){record(825,'405',stay.engineer,other,'handoff','405','Bàn giao kiểm tra điều hòa.');stay.engineer=other;}
          else stay.engineer=undefined;
        }
        const success=repair?.finished&&repair.finished<=base+825&&work?.materials&&stay.engineer&&s.repair!=='late'&&s.repair!=='fail'&&(s.repair==='pass'||(b.seed+day)%5!==0);
        if(success&&stay.engineer){
          stay.status='ready';
          record(825,'405',stay.engineer,'A37','handoff','405','Đã sửa, cần kiểm tra nhiệt độ trước khi giao.');
        }
      }
      if(at(828)){
        if(stay.status==='ready'&&!busy('A37')){
          stay.verified=base+828;
          record(828,'405','A37','A31','verify','405','Điều hòa ổn định. Đã nghiệm thu.');
        } else {
          stay.status='waiting';stay.substitute=service.rooms>0&&!s.stays.some(r=>r.room==='406');
          record(828,'405','A31','A02','escalate','Sảnh','405 chưa đạt hoặc trễ hạn. '+(stay.substitute?'Đề nghị duyệt đổi phòng.':'Đã hết phòng. Cần quyết định hỗ trợ khách.')+' Chưa bồi hoàn.');
        }
      }
      if(at(830)&&stay.verified){
        stay.wait=20;stay.status='occupied';stay.room='405';
        record(830,'405','A31','A38','done','405','Khách đã nhận phòng sau 20 phút.');
      }
      if(at(835))record(835,'405','A31','A56','request','Chăm sóc khách',
        stay.room?'Xin phản hồi sau khi khách nhận phòng.':'Liên hệ khách chờ, chưa cam kết bồi hoàn.');
      if(at(836)&&!busy('A56'))record(836,'405','A56','A31','accept','Chăm sóc khách','Đã tiếp nhận. Chưa có phản hồi của khách.');
      if(at(840)&&stay.status==='waiting')record(840,'405','A31','A03','handoff','Sảnh','Khách vẫn chờ. Giữ chặn 405, chuyển ca giám sát.');
    }
    if(at(1439)){
      const rows=s.journal.filter(e=>today(e.at)===day);
      const text=[iso(day)+' · Báo cáo cuối ngày · Dữ liệu phiên',...rows.map(describe), 'Cần tiếp tục: '+s.stays.filter(r=>r.status==='waiting').map(r=>r.id).join(', ')].join('\n');
      s.reports.push({day,text});
      record(1439,'close','A07','A02','done','Điều hành','Đã chốt nhật ký ca. Kiểm tra trạng thái tệp trong Báo cáo.');
    }
  }
  if(s.journal.length>700)s.journal.splice(0,s.journal.length-700);
  if(s.reports.length>31)s.reports.splice(0,s.reports.length-31);
}
export const describe=(e:ShiftEvent)=>e.id+' · '+(person(e.actor)?.name??'Điều hành')+' → '+(person(e.to)?.title??'Giám đốc')+' · '+e.area+' · '+e.note;
export function repairAnswer(s:Shift,reader:AgentId='A05') {
  const r=s.stays.at(-1);
  if(!r)return 'Chưa có yêu cầu sửa phòng trong ca.';
  if(reader!=='A05'&&reader!=='A02'){
    const rows=s.journal.filter(e=>e.caseId===r.id&&(e.actor===reader||e.to===reader));
    const latest=rows.at(-1);
    if(!latest)return 'Em không tham gia ca xử lý này nên chưa thể xác nhận. Anh chị vui lòng hỏi Lễ tân hoặc Thư ký.';
    const result=reader==='A31'?(r.room?' Khách đã nhận phòng '+r.room+'.':' Khách đang chờ.'):reader===r.engineer?' Em phụ trách phần kỹ thuật. Lễ tân xác nhận giao thẻ.':'';
    return latest.id+' · '+latest.note+result;
  }
  return r.id+' · '+(r.engineer?(person(r.engineer)?.name??'Kỹ thuật')+(r.verified?' đã sửa và được nghiệm thu.':' nhận kiểm tra, chưa nghiệm thu.'):'Chưa có kỹ thuật nhận việc.')+
   (r.status==='occupied'?' Khách đã nhận phòng '+(r.room??'405')+'.':' Khách chưa nhận phòng.');
}

// Only the simulated GM can issue a substitute key. Receipt and capacity move together.
export function approveAlternative(s:Shift,b:Business,caseId:string,version:number){
  const stay=s.stays.find(r=>r.id===caseId);
  if(!stay?.substitute||stay.status!=='waiting'||stay.verified||b.version!==version||
    stay.policy!==s.policy||b.service.rooms<1||s.stays.some(r=>r.room==='406'))return false;
  stay.room='406';
  stay.status='occupied';
  stay.wait=b.now-stay.start;
  b.service.rooms--;
  b.version++;
  const receipt={caseId,at:b.now,due:b.now,version:b.version,area:'Sảnh'};
  s.journal.push(
    {...receipt,id:caseId+'-authorize-406',actor:'A02',to:'A31',action:'handoff',note:'Giám đốc duyệt chuyển khách sang phòng 406. Tiếp tục chặn 405.'},
    {...receipt,id:caseId+'-issue-406',actor:'A31',to:'A38',action:'done',note:'Đã giao thẻ phòng 406 sau '+stay.wait+' phút chờ. Chưa nghiệm thu 405.'}
  );
  return true;
}
