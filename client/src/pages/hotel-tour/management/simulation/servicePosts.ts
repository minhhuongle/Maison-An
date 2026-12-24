import {today} from './businessHistory';
import {person} from './staffDirectory';
import type {AgentId} from './scenarios';
import type {Business} from './businessEngine';
import type {Workflow} from './officeWork';
import type {Floor} from '../../building';
import {occupancy,type Inventory} from '../../roomLedger';

interface Post {
  id:AgentId;lead:AgentId;area:string;title:string;floor:Floor;x:number;z:number;
  begin:number;end:number;minutes:number;verify:(b:Business,w:Workflow,sold:number,at:number)=>[boolean,string];
}
export const posts:Post[]=[
  {id:'A33',lead:'A31',area:'Sảnh',title:'Đối chiếu lượt đến',floor:1,x:-4.05,z:-3.6,begin:510,end:960,minutes:12,
    verify:(b,_w,sold)=>[b.service.staff>0,sold+' phòng bán trong sổ PA01 · '+b.service.staff+' nhân sự phục vụ']},
  {id:'A35',lead:'A31',area:'Hành lý',title:'Kiểm lối đón khách',floor:1,x:1.88,z:4.5,begin:535,end:940,minutes:7,
    verify:(_b,w)=>[!w.blockedRoute,w.blockedRoute?'Cần mở lại lối xe đẩy':'Có lối giao hành lý tại cửa chính']},
  {id:'A50',lead:'A49',area:'Kho',title:'Đối chiếu tồn với định lượng',floor:1,x:8,z:-8.5,begin:541,end:960,minutes:15,
    verify:(b,w)=>[w.materials&&b.ops.stock>=b.ops.batchKg,b.ops.stock+' kg tồn · cần '+b.ops.batchKg+' kg mỗi mẻ'+(w.materials?'':' · thiếu dụng cụ')]},
  {id:'A42',lead:'A37',area:'Buồng phòng',title:'Kiểm tuyến thu hồi đồ bỏ quên',floor:2,x:-3.8,z:0,begin:561,end:930,minutes:10,
    verify:(_b,w)=>[!w.blockedRoute,w.blockedRoute?'Hành lang bị chặn':'Đã kiểm đường về kho · không tự đóng hồ sơ đồ thất lạc']},
  {id:'A65',lead:'A61',area:'Hồ bơi',title:'Xác minh điều kiện trực hồ',floor:5,x:8.74,z:.08,begin:490,end:1050,minutes:8,
    verify:b=>[b.service.lifeguard,b.service.lifeguard?b.service.pool+' chỗ trong định mức':'Thiếu cứu hộ · giữ chặn phục vụ']},
  {id:'A66',lead:'A61',area:'Spa',title:'Rà khả năng hỗ trợ khách',floor:5,x:-5.5,z:2.6,begin:550,end:1000,minutes:10,
    verify:b=>[b.service.staff>=b.ops.requiredStaff,b.service.staff+' người phục vụ · định biên '+b.ops.requiredStaff]},
  {id:'A47',lead:'A43',area:'Trà chiều',title:'Rà bàn và suất còn nhận',floor:5,x:5.68,z:-1.96,begin:560,end:775,minutes:9,
    verify:b=>[b.service.tea>b.service.external,b.service.tea-b.service.external+' suất sau khi trừ khách ngoài']},
  {id:'A56',lead:'A31',area:'Chăm sóc khách',title:'Đối chiếu hồ sơ khách chờ',floor:1,x:-6,z:-3.53,begin:825,end:1020,minutes:10,
    verify:(_b,w,_sold,at)=>[w.trips.some(t=>t.id.endsWith('/tea')&&t.finished&&t.finished<=at&&today(t.began)===today(at)),
      'Kiểm biên nhận khay trà · chờ khách phản hồi, chưa ghi điểm hài lòng']},
];
export type Checkpoint={id:string;actor:AgentId;start:number;at:number;due:number;
  status:'assigned'|'checking'|'waiting'|'returned';summary:string;history:{at:number;from:AgentId;to:AgentId;note:string}[]};

// No ambient timers. A new check requires an open post and a scheduled inspection.
export function checkPosts(w:Workflow,at:number,b:Business,stock:Inventory,busy:Set<AgentId>){
  const m=at%1440,day=today(at);
  for(const p of posts){
    if(m<p.begin||m>=p.end)continue;
    const key=day+'/'+p.id;
    const journal=w.posts??=[];
    let row=journal.find(x=>x.id===key);
    if(!row){
      const next=person(p.id)!;
      row={id:key,actor:p.id,start:at,at,due:at+p.minutes+3,status:'assigned',summary:p.title,
        history:[{at,from:p.lead,to:p.id,note:next.first+', '+p.title.toLocaleLowerCase('vi')+' tại '+p.area+' nhé.'}]};
      journal.push(row);
      continue;
    }
    if(row.status==='returned')continue;
    const blocked=busy.has(p.id)||w.absent.includes(p.id);
    if(blocked){
      if(row.summary!=='Chờ người thay'){
        row.summary='Chờ người thay';row.status='waiting';
        row.history.push({at,from:p.lead,to:'A05',note:'Thiếu người tại '+p.area+' · cần điều phối.'});
      }
      continue;
    }
    if(row.status==='assigned'||row.summary==='Chờ người thay'){
      row.at=at;row.status='checking';row.summary=p.title;
      row.history.push({at,from:p.id,to:p.lead,note:'Em nhận kiểm tra '+p.area.toLocaleLowerCase('vi')+'.'});
      continue;
    }
    if(at-row.at<p.minutes)continue;
    const [ok,result]=p.verify(b,w,occupancy(stock,day).sold,at);
    if(row.summary===result&&row.status==='waiting'&&!ok)continue;
    row.status=ok?'returned':'waiting';row.summary=result;
    row.history.push({at,from:p.id,to:p.lead,note:(ok?'Đã đối chiếu · ':'Cần hỗ trợ · ')+result});
  }
}
