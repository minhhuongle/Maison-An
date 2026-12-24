import {registry} from './registry';
import {normalize} from './reasoning';
import type {AgentId} from './scenarios';

const given='An Anh Bảo Bình Chi Duy Hà Hạnh Hiền Hương Khang Khánh Lan Linh Long Minh Ngân Phát Phương Quân Quyên Tâm Thảo Trang Tú Vân Vy'.split(' ');
const family=['Võ Ngọc','Nguyễn Gia','Trần Hải','Lê Minh','Phạm Hoài','Tạ Nhật','Lý Thanh'];
const vi=new Intl.Collator('vi');
export const directory=registry.filter(person=>person.npc).map(({id,title,department,action})=>{
  const n=Number(id.slice(1))-1;
  const first=given[n%given.length],name=family[n%family.length]+' '+first;
  return {id,title,first,name,activity:action[0],team:department[0],index:normalize(name+' '+title+' '+department[0])};
}).sort((a,b)=>vi.compare(a.first,b.first)||vi.compare(a.name,b.name));
export const lookup=(text:string)=>directory.filter(p=>p.index.includes(normalize(text)));
export const person=(id:AgentId)=>directory.find(p=>p.id===id);
export function duty(id:AgentId,minute:number,invited=false){
  const p=person(id);
  if(!p)return;
  const n=Number(id.slice(1)),hour=Math.floor(minute/60)%24;
  const activeDay=[31,37,38,39,47,61,63].includes(n);
  const shift=activeDay?8:n>=31&&n<=48||n>=61?8*(n%3):9;
  const m=minute%1440;
  const working=shift===9?m>=540&&m<720||m>=810&&m<1020:hour>=shift&&hour<shift+8;
  const phase=(minute+n)%30;
  const task=!working?(shift===9&&m>=720&&m<810?'Nghỉ trưa · trở lại 13:30':'Ngoài ca'):invited?'Đến phòng họp':phase<2?'Nhận việc':phase<5?'Đến vị trí':
    phase<21?p.activity:phase<24?'Báo cáo kết quả':phase<27?'Bàn giao':'Nghỉ ngắn';
  return {...p,shift,working,task};
}
