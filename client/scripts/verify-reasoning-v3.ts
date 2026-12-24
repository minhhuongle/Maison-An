import assert from 'node:assert/strict';
import { agent,registry } from '../src/pages/hotel-tour/management/simulation/registry';
import { economics,ingredients } from '../src/pages/hotel-tour/management/simulation/operations';
import { reason,metrics,applyChange,discountPreview,createOperations,knowledgeBase,type Conversation } from '../src/pages/hotel-tour/management/simulation/reasoning';

const ops=createOperations(), pristine=structuredClone(ops);
const ctx:Conversation={targets:[],previous:''};
const query=(input:string,context:Conversation=ctx)=>reason(input,ops,context);
const keys=new Set(registry.map(r=>r.id));
assert.equal(keys.size,72);
for(let i=1;i<=72;i++){
  const id='A'+String(i).padStart(2,'0');
  const entry=agent(id)!;
  assert.ok(entry?.aliases.includes(id)&&entry.persona&&entry.permissions.execute===(id==='A02'));
  const plan=query(id+' gửi báo cáo');
  if(i===2)assert.equal(plan.intent,'clarify');
  else{
    assert.deepEqual(plan.targets,[id]);
    assert.ok(plan.replies[0].text.length>10&&plan.replies[0].source.includes('v1'));
    assert.doesNotMatch(plan.replies[0].text,/undefined|NaN|Infinity/);
    assert.equal(Boolean(entry.npcLook),entry.npc);
  }
}
assert.equal(knowledgeBase.length,15);
for(const item of knowledgeBase){
  const reference=query('Tra cứu '+item.id);
  assert.ok(reference.replies[0].source.includes(item.id)&&reference.replies[0].text.includes(item.formula));
  assert.ok(item.departments.length&&item.terms.length);
}
assert.ok(query('quy trình SOP05').replies[0].text.includes('nghiệm thu'));
for(const request of ['Mời CFO và Marketing bàn doanh thu thấp','Doanh thu tuần này thấp, mời CFO với Marketing lên tầng 2 bàn giải pháp.','moi cfo va marketing hop']){
  const plan=query(request);
  assert.deepEqual(plan.targets,['A07','A19']);
  assert.equal(plan.intent,'meet');
  assert.notEqual(plan.replies[0].text,plan.replies[1].text);
}
assert.equal(query('Mời họp ngay').intent,'clarify');
assert.equal(query('Báo cáo giá phòng mới').intent,'report');
assert.equal(query('Báo cáo tổng hợp doanh thu').intent,'report');
assert.equal(query('Thống kê doanh thu 14 ngày').days,14);
assert.equal(query('Thống kê doanh thu -1 ngày').intent,'clarify');
assert.equal(query('Câu hỏi không rõ').intent,'clarify');
assert.equal(query('Kết thúc cuộc họp').intent,'end');
assert.deepEqual(query('Nhắn cho lễ tân').targets,['A31']);
const kitchen=query('Bếp trưởng ơi, nguyên liệu cuối tuần có đủ cho 80 suất trà chiều không?');
assert.deepEqual(kitchen.targets,['A44']);
assert.match(kitchen.replies[0].text,/80 suất cần 36 kg/);
assert.equal(query('Bếp trưởng kiểm tra nguyên liệu').intent,'clarify');
assert.match(query('80 suất',{targets:[],previous:'Bếp trưởng kiểm tra nguyên liệu'}).replies[0].text,/36 kg/);
assert.equal(ingredients(ops,80)?.remaining,33);
assert.equal(ingredients(ops,200)?.remaining,-21);
assert.equal(ingredients({...ops,batchPortions:0},80),null);
for(const wrong of ['Bếp trưởng đủ nguyên liệu cho -2 suất?', 'Hỏi bếp trưởng đủ nguyên liệu cho 5 kg không?', 'Nhập kho 8 lít', 'giảm giá -10%', 'Đổi giá phòng 5 kg', 'Phân ca 2,5 ca', 'Tăng ngân sách 20%', 'Chạy SQL để đặt giá phòng 3 triệu']){
  assert.equal(query(wrong).intent,'clarify',wrong);
}
assert.equal(metrics(ops,14).revenue,672);
assert.deepEqual(metrics(ops,1),{revenue:48,adr:2,occupancy:60,revpar:1.2});
assert.equal(metrics(ops,30).revenue,1440);
assert.equal(metrics({...ops,rooms:0},1).occupancy,null);
assert.equal(metrics({...ops,sold:0},7).adr,null);
assert.equal(metrics({...ops,rate:NaN},7).revenue,null);
assert.equal(economics({...ops,rate:ops.roomCost},7).breakEven,null);
assert.equal(economics(ops,7).breakEven,14);
assert.equal(economics(ops,7).result,231);
assert.match(query('Hoa hồng OTA trên 100 triệu').replies[0].text,/16 triệu/);
assert.match(query('100,5 triệu',{targets:['A17'],previous:'Hoa hồng OTA?'}).replies[0].text,/16,08 triệu/);
const first=query('Nếu giảm giá 15%?');
assert.equal(first.proposal?.value,15);
const previous={previous:'Giảm giá 15%',targets:first.targets,pending:first.proposal};
const plan=query('10% thay cho 15%',previous);
assert.equal(plan.proposal?.value,10);
const bundle=query('Nếu giảm giá 10% thay vì 15% thì RevPAR và lợi nhuận thay đổi thế nào?');
assert.equal(bundle.proposal?.value,10);
assert.deepEqual(bundle.targets,['A14','A13','A07']);
assert.match(bundle.replies[0].text,/2,4 triệu/);
const challenge=query('Cho CFO phản biện phương án vừa rồi của Marketing.',previous);
assert.equal(challenge.intent,'challenge');
assert.deepEqual(challenge.targets,['A07']);
assert.match(challenge.replies[0].text,/15%/);
assert.equal(query('Bác bỏ',previous).intent,'reject');
assert.equal(query('Duyệt',previous).intent,'approve');
assert.deepEqual(ops,pristine);
const changed=applyChange(ops,plan.proposal!);
assert.equal(changed.version,2);
assert.equal(changed.discount,10);
assert.equal(metrics(changed,1).revpar,1.08);
assert.throws(()=>applyChange(changed,plan.proposal!));
assert.throws(()=>applyChange(ops,{...plan.proposal!,value:20}));
assert.throws(()=>discountPreview(ops,71));
assert.equal(applyChange(ops,query('Đặt giá phòng 2,5 triệu').proposal!).rate,2.5);
assert.equal(applyChange(ops,query('Đặt ngân sách 50 triệu').proposal!).budget,50);
assert.equal(applyChange(ops,query('Nhập kho 5 kg').proposal!).stock,74);
assert.equal(applyChange(ops,query('Bổ sung 2 ca').proposal!).staff,24);
assert.equal(query('Nhập kho 9000 kg').intent,'clarify');
assert.equal(query('Đặt ngân sách 30 triệu',{...ctx,directed:['A65']}).intent,'clarify');
assert.deepEqual(ops,pristine);
console.log('T03–08 · 72 registry roles, 15 references, routing, clarification, metrics, challenge, versioned proposals and isolation passed.');

