import assert from 'node:assert/strict';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';
import {trend} from '../src/pages/hotel-tour/management/simulation/autonomy';
import {getExampleNumber} from 'libphonenumber-js/max';
import examples from 'libphonenumber-js/examples.mobile.json';
import {registrationEmail,registrationPhone} from '../../server/src/application/services/registrationContact';

for(const region of ['VN','SG','JP','KR','CN','CA','US'] as const){
  const test=getExampleNumber(region,examples)!;
  assert.ok(test);
  assert.equal(registrationPhone(test.formatNational(),region)?.phone,test.number,region);
  assert.equal(registrationPhone(test.number,region)?.phone,test.number,region);
  assert.ok(!registrationPhone(test.number+'000',region));
}
assert.ok(!registrationPhone('+12025550192','CA'));
assert.ok(!registrationPhone('+14165550192','US'));
for(const number of ['0912345678','(+84)912345678'.replace('(+84)','+84 '),'912345678','0912-345-678'])
  assert.equal(registrationPhone(number,'VN')?.phone,'+84912345678');
for(const invalid of ['0123456789','0000','+840912345678','09123456789','+8491234567','091234567a'])assert.ok(!registrationPhone(invalid,'VN'));
for(const email of ['t.e+st@gmail.com','a@company.vn','b@yahoo.com','a+b@outlook.com'])assert.ok(registrationEmail(email));
for(const email of ['.a@gmail.com','a@-company.vn','@m.vn','foo@a..c'])assert.ok(!registrationEmail(email));
console.log('PASS email +, seven countries, national and international, VN, CA vs US, invalid lengths and prefixes');

function newBoard(start:number){
 const w=new Workspace();w.setProfile('Bối','Chị',start);return w;
}
for(const start of [17,540]){
 const w=newBoard(start);
 const ask=(q:string)=>w.send(q,[],true).rows[0]?.body;
 assert.match(ask('Đi họp nhé'),/bộ phận/);
 w.tick(7);
 const response=ask('Tất cả bộ phận');
 console.log(start,response);
 if(start===17){assert.match(response,/09:00/);assert.equal(w.data.meetings.length,0);ask('Ừ em');}
 assert.equal(w.data.meetings.length,1);
 assert.ok(w.live!.participants.length>=8&&w.live!.participants.length<=12);
 ask('Hủy đi');assert.equal(w.live,undefined);
}
const w=newBoard(535);
w.send('Mời CFO và Marketing lên tầng 2 lúc 09:00',[],true);
assert.deepEqual(w.live!.participants,['A07','A19']);
w.send('Thêm HR, bỏ Finance, dời 10 giờ',[],true);
assert.deepEqual(w.live!.participants.sort(),['A19','A25']);
assert.equal(w.live!.start%1440,600);
w.send('Chưa duyệt đâu',[],true);assert.equal(w.data.business.proposals.length,0);
w.send('Khoan họp',[],true);assert.ok(!w.live);
w.send('di hop nhe',[],true);w.send('huy di',[],true);w.send('tat ca bo phan',[],true);assert.ok(!w.live);
console.log('PASS pending clarification, confirm, reschedule, cancellation and negation');
for(const outcome of ['pass','fail','late'] as const){
 const q=newBoard(535),s=q.data.shift;
 s.repair=outcome;
 q.data.business.service.rooms=0;
 q.tick(278);
 s.absent='A61';
 q.tick(37);
 const r=s.stays[0];
 console.log(outcome,r.status,q.send('Phòng đó ai vừa sửa, khách đã nhận chưa?',[],true).rows[0].body);
 assert.equal(r.engineer,'A63');
 assert.equal(r.status,outcome==='pass'?'occupied':'waiting');
 if(outcome!=='pass')assert.equal(r.substitute,false);
 assert.equal(q.data.business.proposals.length,0);
 const count=s.journal.length;q.saveBusiness();assert.equal(s.journal.length,count);
 s.policy++;q.tick(1440);
 assert.equal(s.reports.length,1);
 if(outcome==='pass')assert.ok(s.journal.some(e=>e.note.includes('Điều kiện thay đổi')));
 assert.equal(s.journal.length,new Set(s.journal.map(e=>e.id)).size);
}
for(const low of [true,false]){
 const q=newBoard(535),b=q.data.business;
 const rows=b.history.filter(d=>[5,6].includes(new Date(d.day*86400000).getUTCDay())).slice(-4);
 rows.forEach((d,i)=>{d.sold=i<2?22:low?10:34;d.room=d.sold*1800000;});
 assert.equal(trend(b,Math.floor(b.now/1440))?.fall,low);
 q.tick(16);
 assert.equal(!!q.data.shift.review,low);
 if(low){
  q.send('Các em cứ họp trước rồi báo cáo lại chị',[],true);
  assert.equal(q.live?.invitedBy,'A05');
  q.tick(40);
  assert.equal(q.meeting?.state,'ended');
  assert.match(q.meeting!.report!.full,/gói trà/);
  assert.equal(q.data.business.proposals.length,0);
 }
}
console.log('PASS shift handoff, no availability, failed, late, success, handover memory, trend +/-');

const late=newBoard(610);
late.send('Mời CFO và Marketing lên tầng 2 lúc 09:00',[],true);
assert.equal(late.data.meetings.length,0);
late.send('Ừ em',[],true);
assert.equal(late.live!.start-late.data.minute,1370);
console.log('PASS prior time asks tomorrow, delegated internal minutes and no booking or price change');

const amended=newBoard(809);
const {business,shift}=amended.data;
shift.repair='fail';
business.service.rooms=1;
amended.tick(31);
const incident=shift.stays[0].id;
assert.equal(shift.stays[0].status,'waiting');
assert.equal(business.service.rooms,1);
assert.equal(amended.changeRoom(incident,business.version-1),false);
business.service.rooms=0;
assert.equal(amended.changeRoom(incident,business.version),false);
business.service.rooms=1;
business.nextService.rooms=1;
amended.tick(1440);
assert.equal(business.service.rooms,1);
assert.equal(shift.stays.length,1);
assert.equal(amended.changeRoom(incident,business.version),true);
assert.equal(amended.changeRoom(incident,business.version),false);
assert.equal(business.service.rooms,0);
assert.equal(shift.journal.filter(r=>r.id===incident+'-issue-406').length,1);
assert.match(amended.send('Phòng đó ai vừa sửa, khách đã nhận chưa?',[],true).rows[0].body,/406/);
console.log('PASS held across days, stale approval, no availability, approve once, 406 receipt and follow-up');

const pricing=newBoard(535);
const closed=pricing.data.business.history.filter(d=>[5,6].includes(new Date(d.day*86400000).getUTCDay())).slice(-4);
closed.forEach((d,i)=>{d.available=40;d.sold=30;d.room=i<2?45000000:38000000;});
pricing.tick(16);
assert.ok(pricing.data.shift.review);
assert.ok(pricing.data.shift.journal.some(e=>e.note.startsWith('Doanh thu phòng cuối tuần giảm.')));
assert.equal(pricing.data.business.proposals.length,0);
const followup='Phòng đó ai vừa sửa, khách đã nhận chưa?';
const desk=amended.send(followup,['A31'],true).rows[0];
assert.equal(desk.from,'A31');
assert.match(desk.body,/406/);
const excluded=amended.send(followup,['A07'],true).rows[0];
assert.equal(excluded.from,'A07');
assert.doesNotMatch(excluded.body,/405|406/);
assert.match(excluded.body,/không tham gia/);
console.log('PASS lower net room sales with flat occupancy, scoped handover and non-participant denial');
