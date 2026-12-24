import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {DoorMotor,boardLeaves} from '../src/pages/hotel-tour/doors';
import {boardroom} from '../src/pages/hotel-tour/executiveLayout';
import {snapshotAt} from '../src/pages/hotel-tour/management/simulation/businessEngine';
import {Workspace} from '../src/pages/hotel-tour/management/simulation/workspace';

const doors=[];
for(const occupants of [0,1,12]){
  const door=new DoorMotor(boardLeaves);
  door.request(true);
  for(let frame=0;frame<30;frame++)door.update(1/30,[]);
  const [x,,z]=boardroom.door;
  const people=Array.from({length:occupants},(_,i):[number,number]=>[x-i,z]);
  const samples=[];
  for(let second=1;second<=31;second++){
    door.monitorBoardroom(1,people);
    if(second>=29){
      samples.push({second,phase:door.phase});
      assert.equal(door.open,second<30||occupants>0);
    }
  }
  door.monitorBoardroom(1,[]);
  for(let frame=0;frame<30;frame++)door.update(1/30,[]);
  assert.equal(door.phase,'CLOSED');
  doors.push({occupants,samples,clear:door.phase});
}

const text='Tôi muốn kiểm tra việc chuẩn bị tài liệu cuối tuần của phòng kinh doanh và nội dung đối chiếu chi phí cho chương trình trà chiều tại khách sạn. ';
const intents=[];
for(const denial of ['không họp','chưa mời','đừng triệu tập','không duyệt']){
  const board=new Workspace();
  board.setProfile('Bối','Chị',550);
  const command='Mời tất cả bộ phận họp ngay. '+text.repeat(2)+denial+' lúc này.';
  const at=command.lastIndexOf(denial);
  assert.ok(at>210);
  const ops=JSON.stringify(board.data.business.ops);
  const answer=board.send(command,[],true);
  assert.equal(board.data.meetings.length,0);
  assert.equal(JSON.stringify(board.data.business.ops),ops);
  intents.push({at,denial,answer:answer.rows[0]?.body});
}
const board=new Workspace();
board.setProfile('Bối','Chị',535);
const origin=board.data.minute;
for(const step of [5,60,119,1,90,195,15])board.tick(step);
const before=JSON.stringify(board.data);
const positions=[0,5,65,184,185,275,470,485].reverse();
const rewind=positions.map(delta=>{
  const snap=snapshotAt(board.data.business,origin+delta);
  assert.ok(snap&&snap.minute<=origin+delta);
  return {delta,at:snap.minute,balance:snap.balance};
});
assert.equal(JSON.stringify(board.data),before);
const folder='../docs/maison-an-v8.1/evidence';
mkdirSync(folder,{recursive:true});
writeFileSync(folder+'/boundary-tests.json',JSON.stringify({doors,intents,rewind},null,2));
console.log('Door timeout, occupied threshold, consent after position 210 and read-only timeline passed.');
