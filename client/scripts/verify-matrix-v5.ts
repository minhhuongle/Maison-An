import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {registry} from '../src/pages/hotel-tour/management/simulation/registry';
import {Workspace,groupName} from '../src/pages/hotel-tour/management/simulation/workspace';
import {knowledgeBase} from '../src/pages/hotel-tour/management/simulation/knowledge';

const folder=resolve('../docs/maison-an-v7'),dir=resolve(folder,'evidence');
mkdirSync(dir,{recursive:true});
const a=new Workspace();a.setProfile('Kiểm thử','Bạn');a.tick(540);
const modelFile=resolve(dir,'ollama-live.json');
const live:{id:string;source:string;ms:number}[]=existsSync(modelFile)?JSON.parse(readFileSync(modelFile,'utf8')):[];
const matrix=registry.map(r=>{
  const prompt=r.id==='A02'?'Mời CFO và Marketing lên họp':r.id==='A44'?'A44 đủ nguyên liệu cho 80 suất không?':r.id+' báo cáo '+r.action[0];
  const turn=a.send(prompt,r.id==='A02'?[]:[r.id]);
  const response=turn.rows.find(e=>e.from===(r.id==='A02'?'A05':r.id));
  const route=a.data.routes.at(-1)!;
  const success=live.filter(v=>v.id===r.id&&v.source==='model');
  const rejected=!response||!response.body;
  const detail=response?.body??turn.rows[0]?.body??'Thiếu phản hồi';
  return {id:r.id,team:r.scope,kind:r.role,inputs:r.inputs,escalate:r.recipient,role:r.title,capability:r.action[0],tools:r.permissions.tools,channels:r.channels,physical:r.npc,
    event:turn.request,prompt,targets:route.targets,output:detail,receiver:r.id==='A02'?groupName:'A02',
    source:r.id==='A02'?'Người chơi → A05':response?.source??'Hỏi lại',modelSuccess:success.length,
    modelErrors:live.filter(v=>v.id===r.id&&v.source!=='model').length,
    modelMs:success.map(m=>m.ms),state:rejected?'FAIL':/chưa đủ|thiếu dữ liệu/i.test(detail)?'Thiếu dữ liệu, từ chối tính':'Đã kiểm tra'};
});
writeFileSync(resolve(dir,'matrix.json'),JSON.stringify(matrix,null,2));
const md=(str:string)=>str.replace(/\|/g,'/').replace(/\n/g,' ');
const table=matrix.map(r=>[r.id,r.team,r.kind,r.role,r.inputs.join(', '),r.tools.join(', '),r.escalate,r.capability,r.physical?'Có':'—',r.event.split('.').at(-1),r.prompt,r.output,r.receiver,r.source,r.modelSuccess,r.modelErrors,r.state].map(x=>md(String(x))).join(' | '));
writeFileSync(resolve(folder,'05_MULTI_AGENT_72_MATRIX.md'),[
 '# Ma trận 72 vai trò','',
 'Một phiên cô lập. GM chủ trì. Từng vai còn lại nhận câu hỏi trực tiếp theo ID và kỹ năng. [Dữ liệu đầy đủ gồm quyền, công cụ, ID sự kiện và kết quả](evidence/matrix.json). Cột sự kiện dưới đây là phần số cuối của ID trong cùng phiên.',
 '',
 'Số lượt Qwen tính riêng trên bộ test:sim:live qua cầu nối, không gán kết quả mô hình cho phép tính hoặc bài hỏi trực tiếp. Lỗi là số yêu cầu cuối cùng rơi về dự phòng. Số 0 ở cả hai cột nghĩa là chưa chạy vai đó qua mô hình trong bộ thử này. Kiểm tra định tuyến A68 riêng tại [evidence/router.json](evidence/router.json).',
 '',
 'Đăng ký '+matrix.length+' vai, '+matrix.filter(r=>r.physical).length+' vai có hình nhân. Đã nhận '+matrix.filter(r=>r.state!=='FAIL').length+' kết quả đúng vai hoặc xác nhận lời mời. Có '+matrix.filter(r=>r.modelSuccess).length+' vai trả về JSON hợp lệ từ Qwen. Đây là kiểm tra đầu vào và đầu ra, chưa đánh giá được mọi quyết định chuyên môn.',
 '',
 'ID | Khối | Loại | Vai | Dữ liệu | Công cụ được phép | Báo cho | Nhiệm vụ | NPC | Sự kiện | Lệnh | Kết quả | Nhận | Nguồn | Qwen | Lỗi | Trạng thái',
 Array(17).fill('---').join('|'),...table,''
].join('\n'));
console.log(matrix.filter(r=>r.state==='FAIL').map(r=>[r.id,r.output]),Object.keys(knowledgeBase).length,'knowledge entries');
assert.equal(new Set(matrix.map(r=>r.id)).size,72);
assert.ok(matrix.every(r=>r.state!=='FAIL'));

