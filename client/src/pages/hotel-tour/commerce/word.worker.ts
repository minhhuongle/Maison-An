import {strToU8,unzipSync,zipSync} from 'fflate';
import {balance,day,departments,fmt,hh,iso,lines,methods,money,net,revenue,stamp,sum,type Method} from './ledger';
import {indicators,totals,type Cut} from './settlement';
import {identity} from '../../../config/identity';

const main='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const navy='0F172A',gold='B8860B';
function escape(s:string){
 return s.replace(/[\x00-\x08\x0b-\x1f]/g,'').replace(/\S+@\S+|\+?\d{9,}/g,'[ẩn]')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function run(text:string,size=21,color=navy,bold=false){
 return '<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>'+(bold?'<w:b/>':'')+
  '<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+escape(text)+'</w:t></w:r>';
}
function para(text:string,title=false,page=false){
 return '<w:p><w:pPr>'+(title?'<w:keepNext/>':'')+(page?'<w:pageBreakBefore/>':'')+
  '<w:spacing w:before="'+(title?170:65)+'" w:after="80"/></w:pPr>'+run(text,title?26:20,title?gold:navy,title)+'</w:p>';
}
function table(width:number[],rows:string[][],numeric:number[]=[]){
 const grid=width.map(w=>'<w:gridCol w:w="'+w*99+'"/>').join('');
 const cells=rows.map((row,i)=>'<w:tr><w:trPr><w:cantSplit/>'+(i?'':'<w:tblHeader/>')+'</w:trPr>'+
  row.map((v,j)=>'<w:tc><w:tcPr><w:tcW w:w="'+width[j]*99+'" w:type="dxa"/><w:shd w:fill="'+
   (i?i%2?'FAF6F0':'F3F5F7':navy)+'"/></w:tcPr><w:p><w:pPr>'+(i===0||i===rows.length-2?'<w:keepNext/>':'')+
   '<w:spacing w:before="57" w:after="57"/><w:jc w:val="'+(numeric.includes(j)?'right':'left')+'"/></w:pPr>'+
   run(v,18,i?navy:'FFFFFF',!i)+'</w:p></w:tc>').join('')+'</w:tr>').join('');
 return '<w:tbl><w:tblPr><w:tblW w:w="9900" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar>'+
  '<w:left w:w="75" w:type="dxa"/><w:right w:w="75" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+grid+'</w:tblGrid>'+cells+'</w:tbl>';
}
function report(c:Cut){
 const b=c.book,t=totals(b),early=c.previous,d=day(c.at),end=c.at%1440===1439;
 const title=end?'TỔNG HỢP CUỐI NGÀY':'BÁO CÁO ĐIỀU HÀNH';
 const period=stamp(Math.max(b.start,d*1440))+' – '+hh(c.at);
 const byMethod=(Object.keys(methods) as Method[]).map(k=>{
  const rows=t.rows.filter(r=>r.method===k);
  return [methods[k],fmt(sum(rows.filter(r=>r.amount>0))),fmt(-sum(rows.filter(r=>r.amount<0))),fmt(sum(rows))];
 });
 const delta=(n:number)=>(n>0?'+':'')+fmt(n);
 const code=c.id.split('_').slice(-3).join(' · ')+' · '+b.id.slice(9,17);
 const summary=indicators(t).map(([label,n],i)=>{
  const prev=early&&indicators(early)[i][1];
  return end?[label,prev===undefined?'—':fmt(prev),fmt(n),prev===undefined?'—':delta(n-prev)]:[label,fmt(n)];
 });
 const pending=b.folios.filter(f=>f.dispute||f.payment||f.order||f.incident&&!f.incident.gift);
 const body=[
  para(title+'    /    '+hh(c.at),true),
  para(period+' ICT   •   '+c.work.profile+'   •   '+code+'   •   VND'),
  c.reason?para('Điều chỉnh bản gốc v01 · '+c.reason):'',
  b.legacy?para('Chưa có dữ liệu lịch sử trước '+stamp(b.start)):'',
  para('01     Tóm tắt cho Giám đốc',true),
  para('Doanh thu '+fmt(t.income)+' đ, thu ròng '+fmt(t.received)+' đ. Chênh lệch '+delta(t.income-t.received)+
    ' đ phản ánh biến động dư thuần từ '+fmt(t.opening.net)+' đến '+fmt(t.closing.net)+' đ. Thu nợ cũ và nhận trước không phải doanh thu mới.'),
  para(end?early?'Sau 17:00, doanh thu thay đổi '+delta(t.income-early.income)+' đ, thu ròng '+delta(t.received-early.received)+' đ.':
   'Chưa đủ dữ liệu so sánh 17:00.':'Còn ca tối. Chưa ghi các đêm chưa chốt.'),
  table(end?[38,20,21,21]:[64,36],[end?['Chỉ tiêu','17:00','23:59','Thay đổi']:['Chỉ tiêu','Đến 17:00'],...summary],[1,2,3]),
  para('02     Đối soát thu và hoàn',true),
  table([34,22,22,22],[['Phương thức','Tiền thu','Hoàn','Thu ròng'],...byMethod],[1,2,3]),
  para('Giá trọn gói. Thuế và phụ phí cộng thêm 0 đ. Đã trừ '+fmt(t.discount)+' đ. '+
   (t.variance||t.issues.length?'Cần đối soát · '+t.issues.join(', '):'Đã cân đối sổ.')),
  para(pending.length?'Lễ tân chuyển Giám đốc kiểm tra '+pending.map(f=>f.id+' · '+(f.dispute?'tranh chấp':f.payment?'chờ thu':f.order?'chưa giao':'hỗ trợ')).join(', '):'Không còn yêu cầu cần quyết định trong sổ khách.'),
  para('03     Lưu trú và dịch vụ    /    '+iso(d),true,true),
  para('Nhận '+t.arrivals+' · Trả '+t.departures+' · Đêm bán '+t.sold+'/'+t.available+' · Công suất '+t.occupancy+' · ADR '+t.adr+' · RevPAR '+t.revpar+' đ.'),
  para('Trà '+fmt(t.tea)+' · Bar '+fmt(t.bar)+' · Minibar '+fmt(t.mini)+' · Hồ bơi '+fmt(t.pool)+' · Khác '+fmt(t.other)+' đ.'),
  para('Sổ liên quan    /    Lũy kế đến '+hh(c.at),true),
 ];
 const active=b.folios.filter(f=>t.rows.some(r=>r.folio===f.id)||balance(b,f)!==0);
 body.push(active.length?table([23,21,19,18,19],[['Lượt / sổ','Phòng / vé','Phát sinh','Thu ròng','Dư thuần'],
  ...active.map(f=>[f.stay+' / '+f.id,f.segments.map(x=>x.room).join(' → ')||(f.ticket?{tea:'Trà chiều',pool:'Hồ bơi',both:'Vé gói'}[f.ticket]:f.room),fmt(sum(lines(b,f).filter(revenue))),fmt(net(b,f)),fmt(balance(b,f))])],[2,3,4]):para('Không có sổ phát sinh.'),
  para('Nhật ký trong ngày    /    Đến dòng '+c.last,true));
 const today=t.rows.filter(r=>r.kind!=='event'||r.ref&&!r.method||r.status==='Chờ'&&!b.rows.some(x=>x.ref===r.id));
 body.push(today.length?table([18,14,34,17,17],[['Giờ · mã','Sổ','Nguồn / nội dung','Doanh thu','Thu ròng'],
  ...today.map(r=>[hh(r.at)+' '+r.id,r.folio+' '+r.room,departments[r.dept]+' · '+r.label+' · '+(r.method?methods[r.method]:r.status)+' · '+r.by+(r.ref?' / '+r.ref:''),revenue(r)?fmt(r.amount):'—',money(r)?fmt(r.amount):'—'])],[3,4]):para('Không có giao dịch trong ngày.'));
 for(const f of active){
  const prior=lines(b,f).filter(r=>r.day<d&&(r.kind!=='event'||r.ref||r.id===f.incident?.id));
  if(prior.length)body.push(para(f.id+'    /    Lịch sử trước kỳ, không cộng vào hôm nay',true),
   ...prior.map(r=>para(stamp(r.at)+' · '+r.id+' · '+r.label+' · '+r.by+(r.kind==='gift'?' · Chi phí hỗ trợ ':' · ')+fmt(r.amount)+' đ')));
 }
 body.push(para('04     Công việc và bàn giao',true,true),para(end?'Hệ thống chốt đêm. Giữ nguyên mã việc và hạn gốc.':'Thư ký tổng hợp đến 17:00. Bộ phận trực tiếp nhận các việc còn mở.'));
 const tasks=c.work.tasks;
 if(!tasks.length)body.push(para('Chưa có dữ liệu công việc tại mốc chốt.'));
 else{
  const teams=[...new Set(tasks.map(x=>x[0]))];
  body.push(table([30,21,25,24],[['Bộ phận','Nghiệm thu','Đang chờ','Quá hạn'],...teams.map(unit=>[unit,...['Đã nghiệm thu','Đang chờ','Quá hạn'].map(k=>String(tasks.filter(x=>x[0]===unit&&x[4]===k).length))])],[1,2,3]));
  const todo=tasks.filter(x=>x[4]!=='Đã nghiệm thu');
  if(todo.length)body.push(para('Theo dõi tiếp',true),table([26,27,23,24],[['Mã / phụ trách','Đầu việc','Trạng thái / hạn','Lý do hoặc bước tới'],...todo.map(x=>[x[1]+' · '+x[3],x[2],x[4]+' · '+x[5],x[6]])]));
 }
 body.push(para('Họp và bàn giao trong ca',true),...([...c.work.meetings,...c.work.signals].map(x=>para(x))));
 if(!c.work.meetings.length&&!c.work.signals.length)body.push(para('Chưa ghi nhận cuộc họp hoặc bàn giao.'));
 const section='<w:sectPr><w:headerReference w:type="default" r:id="head"/><w:footerReference w:type="default" r:id="foot"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1190" w:bottom="1160" w:left="1000" w:right="1000" w:header="640" w:footer="620" w:gutter="0"/></w:sectPr>';
 const doc='<w:document xmlns:w="'+main+'" xmlns:r="'+rel+'"><w:body>'+body.join('')+section+'</w:body></w:document>';
 const header='<w:hdr xmlns:w="'+main+'"><w:p>'+run(identity.group.toUpperCase()+'   /   '+identity.hotel.toUpperCase(),19,navy,true)+run('                     MAISON AN',19,gold,true)+'</w:p></w:hdr>';
 const footer='<w:ftr xmlns:w="'+main+'"><w:p>'+run('Dữ liệu minh họa     /     '+code+'                Trang ',17)+
  '<w:fldSimple w:instr="PAGE"/>'+run(' / ',17)+'<w:fldSimple w:instr="NUMPAGES"/></w:p></w:ftr>';
 const relationship=(id:string,type:string,target:string)=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>';
 const relations=(xml:string)=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+xml+'</Relationships>';
 const types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
  ['document','header','footer'].map(n=>'<Override PartName="/word/'+n+'.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.'+(n==='document'?'document.main':n)+'+xml"/>').join('')+'</Types>';
 const parts:Record<string,string>={'[Content_Types].xml':types,'_rels/.rels':relations(relationship('doc','officeDocument','word/document.xml')),
  'word/document.xml':doc,'word/header.xml':header,'word/footer.xml':footer,
  'word/_rels/document.xml.rels':relations(relationship('head','header','header.xml')+relationship('foot','footer','footer.xml'))};
 const zip=zipSync(Object.fromEntries(Object.entries(parts).map(([key,val])=>[key,strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+val)])));
 if(!unzipSync(zip)['word/document.xml'])throw Error('Word');
 return new Blob([zip.buffer as ArrayBuffer],{type:mime});
}
self.onmessage=(e:MessageEvent<Cut>)=>self.postMessage(report(e.data));
