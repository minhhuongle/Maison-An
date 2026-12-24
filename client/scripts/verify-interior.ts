import assert from 'node:assert/strict';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';
import {workforce} from '../src/pages/hotel-tour/management/simulation/officeWork';
import {serviceLines} from '../src/pages/hotel-tour/management/simulation/staffLine';
import {posts} from '../src/pages/hotel-tour/management/simulation/servicePosts';

const map=new Map<string,string>();
const store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)} as Storage;
const board=new Workspace(store);
assert.throws(()=>board.contact('house-0','Xin chào'));
board.setProfile('An','Chị',545);
const work=board.data.shift.work!;
const start=board.data.minute;
const before=JSON.stringify(work.tasks);
for(const p of workforce){
  const hello=board.contact(p.id,'Xin chào!');
  assert.equal(hello.reference,p.name);
  assert.ok(hello.body.includes(p.name));
  const job=work.tasks.find(t=>t.assignee===p.id||t.leader===p.id)!;
  const reply=board.contact(p.id,'Báo cáo tiến độ.');
  assert.ok(reply.body.includes(job.title));
  assert.equal(reply.thread,'staff/'+p.id);
  assert.equal(reply.meeting,undefined);
}
for(const line of serviceLines){
  assert.ok(board.contact(line.id,'Báo cáo tiến độ').body.includes(line.name));
}
for(const post of posts.filter(p=>p.begin<=545&&p.end>545)){
  assert.ok(board.contact(post.id,'Báo cáo tiến độ').body.includes(post.area));
}
assert.equal(board.data.minute,start);
assert.equal(JSON.stringify(work.tasks),before);
assert.throws(()=>board.contact('missing','Xin chào'));
assert.throws(()=>board.contact('house-0',' '));
assert.match(board.contact('house-0','Duyệt chi tiền').body,/chưa thay đổi/);
assert.equal(board.data.decisions.length,0);
board.contact('house-0','Không báo lại sáng mai');
assert.equal(board.data.followUps?.length??0,0);
board.contact('house-0','Báo lại sáng mai');
board.contact('house-0','Báo lại sáng mai');
assert.equal(board.data.followUps?.length,1);
const resume=new Workspace(store);
assert.equal(resume.data.minute,start);
assert.equal(resume.data.messages.length,board.data.messages.length);
const reminder=resume.data.followUps![0];
assert.equal(reminder.due%1440,570);
assert.equal(reminder.id,work.tasks.find(t=>t.assignee==='house-0')!.id);
resume.tick(720-545);
assert.throws(()=>resume.contact('house-0','Tiến độ?'),/nghỉ trưa/);
resume.tick(reminder.due-resume.data.minute);
assert.ok(reminder.sent);
const invitation=resume.contact('house-0','Mời trưởng phòng lên họp.');
assert.equal(invitation.from,'A05');
assert.deepEqual(resume.live?.participants,['A37']);
assert.throws(()=>resume.contact('house-0','Mời trưởng phòng lên họp'),/đã có/);
assert.equal(resume.data.meetings.length,1);
console.log(workforce.length,'employees and',serviceLines.length,'service stations verified. Shift, persistence, deduplication and approval guard OK.');
