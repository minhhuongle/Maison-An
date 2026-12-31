import {normalize} from './knowledge';
import {employee,hhmm,officeHours,place,ratio,type Workflow} from './officeWork';
import {posts} from './servicePosts';
import {person} from './staffDirectory';
import {offices} from '../../pa01';
import {physicalFloor,type Floor} from '../../building';
import type {AgentId} from './scenarios';

// Public-facing characters cover a service station. Never impersonate a named
// office worker to answer a request made at that station.
type Line={floor:Floor;role:string;id:string;name:string;agent:AgentId;unit?:string;check?:AgentId};
export const serviceLines:Line[]=[
  {floor:1,role:'desk',id:'front',name:'Quầy Lễ tân',agent:'A31',check:'A33'},
  {floor:1,role:'attendant',id:'lobby',name:'Hỗ trợ sảnh',agent:'A35',check:'A35'},
  {floor:1,role:'security',id:'security',name:'An ninh sảnh',agent:'A64',unit:'safety'},
  ...([2,3,8,4] as const).map((floor):Line=>({floor,role:'house',id:'service-'+floor,name:'Buồng phòng T'+physicalFloor[floor],agent:'A38',unit:'house'})),
  {floor:5,role:'bartender',id:'bar',name:'Sky Bar',agent:'A46',unit:'food'},
  {floor:5,role:'lifeguard',id:'pool',name:'Cứu hộ hồ bơi',agent:'A65',check:'A65'},
  {floor:5,role:'attendant',id:'lounge',name:'Phục vụ sân thượng',agent:'A47',check:'A47'}
];

// PA01 employees can share a specialty. Resolve the individual before routing.
export function staffLine(work:Workflow,minute:number,id:string,raw:string){
  const worker=employee(id);
  const post=posts.find(p=>p.id===id);
  const trip=work.trips.find(t=>t.actor===id&&!t.finished);
  const line=serviceLines.find(p=>p.id===id);
  const role=line?.agent??worker?.role??trip?.actor??post?.id;
  const name=line?.name??worker?.name??(role&&person(role)?.name);
  if(!role||!name)throw Error('Chọn nhân viên đang trong ca để trao đổi.');
  const m=minute%1440;
  const office=worker&&offices[worker.room];
  const query=normalize(raw);
  const job=work.tasks.find(t=>t.assignee===id&&t.status!=='done')??
    work.tasks.find(t=>t.leader===id&&t.status!=='done')??
    work.tasks.slice().reverse().find(t=>t.assignee===id&&t.delivered!==undefined&&t.delivered>=minute-m);
  const check=work.posts?.find(p=>p.actor===(line?.check??id)&&p.start>=minute-m);
  const reply=(body:string,reminder?:string)=>({body,name,role,reminder});
  if(work.absent.includes(id)||(!line&&!trip&&(worker?!officeHours(m):!post||m<post.begin||m>=post.end||check?.summary==='Chờ người thay')))
    throw Error(worker&&m>=720&&m<810?'Nhân viên đang nghỉ trưa. Ca chiều bắt đầu lúc 13:30.':'Nhân viên hiện không trực tại đây.');
  if(/\b(duyet|ky|chi tien|thanh toan|doi gia|tang gia|giam gia|xoa)\b/.test(query))
    return reply('Quyết định này cần xem và xác nhận trên máy tính Giám đốc. Em chưa thay đổi gì.');
  if(/\b(nhac|bao lai|cap nhat lai)\b/.test(query)&&/\bmai\b/.test(query)){
    if(/\b(khong|dung|huy|khoan|chua)\b/.test(query))return reply('Em không tạo thêm lịch nhắc.');
    if(!job||job.status==='done')return reply('Hiện em không có việc đang mở để hẹn báo lại.');
    if(/\d/.test(query)&&!/\b0?9 (?:h |gio )?30\b/.test(query))return reply('Em có thể báo lại lúc 09:30 sáng mai. Anh chị muốn dùng giờ này không ạ?');
    return reply('Nếu việc “'+job.title+'” còn mở, thư ký sẽ báo lại lúc 09:30 sáng mai. Em giữ nguyên hạn gốc.',job.id);
  }
  if(/\b(tien do|bao cao|cong viec|viec gi|lam gi|lam den|tinh hinh|xong|vuong|kho khan|den dau|kiem tra|dang o dau|nhiem vu|thoi han|bao gio)\b/.test(query)){
    if(trip)return reply(trip.title+' · '+place(trip).label+'. '+(trip.reason||'Em đang thực hiện lượt phục vụ này.'));
    if(line){
      const open=work.tasks.filter(t=>t.unit===line.unit&&t.status!=='done');
      return reply(name+' · '+(line.check?check?.summary??'Chưa có kết quả kiểm tra trong ca.':
        open.length+' việc đang mở trong bộ phận.'+(open[0]?' '+open[0].title+' · '+ratio(open[0])+'%.':'')));
    }
    if(post)return reply(post.area+' · '+post.title+'. '+(check?.summary??'Chờ nhận ca.'));
    if(!job)return reply('Hiện em chưa có việc đang mở ở '+office?.name+'.');
    const owner=job.assignee===id?'Em':employee(job.assignee)?.name;
    return reply(owner+' '+(job.status==='done'?'đã hoàn tất':'đang phụ trách')+' “'+job.title+'”. '+ratio(job)+'%, hạn '+hhmm(job.due)+'. '+
      (job.status==='done'?job.output:job.reason||job.next)+'.');
  }
  if(/\b(chao|hello|ban la ai|ten gi|phong nao)\b/.test(query))
    return reply((line?'Em trực tại '+name:'Em là '+name+', phụ trách '+(office?.name??post?.area??trip?.title))+'. Anh chị cần em báo cáo tiến độ không ạ?');
  return reply('Em có thể báo cáo tiến độ'+(job&&job.status!=='done'?' hoặc hẹn báo lại sáng mai':'')+'. Để mời họp, hãy chọn Thư ký.');
}
