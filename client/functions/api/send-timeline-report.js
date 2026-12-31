const morning = 'MORNING_GM_TODO';
const evening = 'EVENING_BACKLOG';
const limit = 256 * 1024;
const reply = (status, data) => Response.json(data, {status, headers: {'Cache-Control':'no-store'}});
const fail = status => reply(status, {ok:false});
const text = s => typeof s === 'string' && s.length <= 2048;
const list = (a, check) => Array.isArray(a) && a.length <= 500 && a.every(check);
const task = t => t && text(t.department) && text(t.task) && text(t.action);
const count = n => Number.isSafeInteger(n) && n >= 0 && n < 10000;

function valid(d) {
  if (!d || !count(d.simDay) || !d.simDay || !text(d.date) || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)
      || !list(d.carryover,task) || ['to','from','cc','bcc','subject','html'].some(k => k in d)) return false;
  if (d.estate && !['parking','penalty','banquet'].every(k=>Number.isSafeInteger(d.estate[k])&&d.estate[k]>=0)) return false;
  if (d.reportType === evening) return d.time === '18:30' && list(d.urgent,task);
  return d.reportType === morning && d.time === '08:30' && count(d.total) && d.total > 0
    && count(d.available) && count(d.sold) && count(d.maintenance) && Number.isFinite(d.budget)
    && list(d.guests, g => g && text(g.name) && text(g.room) && count(g.people))
    && d.available + d.guests.length <= d.total && [d.checkins,d.checkouts,d.departures,d.journal].every(a => list(a,text));
}

const esc = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const title = s => '<h2 style="font:600 19px Georgia,serif;margin:24px 0 10px;color:#0f172a">'+s+'</h2>';
function table(labels, rows) {
  function row(cells, head) {
    const tag = head ? 'th' : 'td';
    return '<tr>'+cells.map(c => '<'+tag+' style="text-align:left;vertical-align:top;padding:9px;border-bottom:1px solid #e8dcc4;'+
      (head?'background:#faf6f0;color:#815e09':'')+'">'+esc(c)+'</'+tag+'>').join('')+'</tr>';
  }
  return '<table width="100%" cellspacing="0" style="border-collapse:collapse;font:14px/1.5 Arial;color:#0f172a;overflow-wrap:anywhere">'+
    row(labels,true)+(rows.length ? rows.map(r => row(r,false)).join('') :
    '<tr><td colspan="'+labels.length+'" style="padding:12px">Không có mục tồn đọng.</td></tr>')+'</table>';
}
const tasks = items => table(['Bộ phận','Đầu việc','Đề xuất của Agent AI'],items.map(t=>[t.department,t.task,t.action]));
const items = a => a.length ? a.length+' · '+a.join(', ') : '0';

function briefing(d) {
  const people = d.guests.reduce((n,g)=>n+g.people,0);
  const rate = (100*d.guests.length/d.total).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
  return '<div style="border-left:3px solid #b8860b;padding-left:12px">'+title('Việc chuyển giao từ hôm qua')+tasks(d.carryover)+'</div>'+
    title('Tổng quan công suất phòng lúc 08:30 AM')+table(['Chỉ số','Ghi nhận'],[
      ['Phòng đang ở',d.guests.length+' / '+d.total+' · '+rate],
      ['Khách lưu trú',people],['Đã bán theo sổ PA01',d.sold],['Bảo trì theo sổ PA01',d.maintenance],
      ['Phòng sẵn sàng',d.available],
      ['Đã trả phòng sáng nay',items(d.departures)],['Dự kiến trả phòng',items(d.checkouts)],['Dự kiến nhận phòng',items(d.checkins)],
      ['Ngân sách khả dụng',d.budget.toLocaleString('vi-VN')+' VNĐ']
    ])+
    (people ? table(['Phòng','Khách đại diện','Số khách'],d.guests.map(g=>[g.room,g.name,g.people])) : '')+
    title('Ưu tiên điều hành của Giám đốc')+
    ['Phê duyệt phân bổ phòng VIP và xác nhận giờ đón khách.',
     'Rà soát hiệu suất Lễ tân và 3 Bellboy ca sáng, kiểm tra thời gian chờ và bàn giao hành lý.',
     'Đối chiếu công suất '+rate+' với mục tiêu trong ngày và điều phối phòng chờ dọn.',
     'Duyệt ngân sách vận hành trong ngày theo hạn mức còn lại.'].map(s=>'<p style="margin:9px 0">☐ &nbsp;'+s+'</p>').join('')+
    title('Nhật ký điều phối gần nhất của Agent AI')+
    (d.journal.length ? d.journal.map(s=>'<p style="font-size:13px">'+esc(s)+'</p>').join('') : 'Chưa có hoạt động được ghi nhận.');
}

function message(d, from, recipient) {
  const am = d.reportType === morning;
  const heading = am ? 'To-Do Checklist Điều Hành Giám Đốc (08:30 AM)' : 'Báo Cáo Tồn Đọng Cuối Ngày (06:30 PM)';
  const body = am ? briefing(d) :
    title('Bảng A: Cần xử lý dứt điểm trước ca đêm')+
    '<strong style="color:#aa2323">Khẩn cấp · '+d.urgent.length+' việc</strong>'+tasks(d.urgent)+
    title('Bảng B: Chuyển giao sang 08:30 AM ngày hôm sau')+
    '<strong style="color:#15704b">Kế hoạch · '+d.carryover.length+' việc</strong>'+tasks(d.carryover);
  const additions=d.estate?title('Doanh thu bổ sung trong ngày · VNĐ')+table(['Tiệc cưới','Bồi thường 200%','Bãi xe'],
    [[d.estate.banquet,d.estate.penalty,d.estate.parking].map(v=>v.toLocaleString('vi-VN'))]):'';
  const html = '<!doctype html><html lang="vi"><body style="margin:0;background:#faf6f0;color:#0f172a;font:15px/1.55 Arial">'+
    '<div style="margin:auto;max-width:680px;background:white;border:1px solid #e8dcc4">'+
    '<div style="padding:24px;background:#0f172a;color:#e6c27a;border-bottom:3px solid #b8860b">Aurelia Grand Saigon - Executive Operations'+
    '<h1 style="font:26px Georgia,serif;color:white">'+heading+'</h1>Ngày '+d.simDay+' · '+d.date+' · Giờ khách sạn</div>'+
    '<div style="padding:0 20px 26px">'+body+additions+'</div></div></body></html>';
  return {from, to:[recipient], subject:'[Aurelia Grand Saigon - Ngày '+d.simDay+'] '+heading, html};
}

export async function handleReport(request, env, local = false, smtp = undefined) {
  if (request.method !== 'POST') return fail(405);
  const origin = new URL(request.url).origin;
  if (request.headers.get('origin') !== origin) return fail(403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) return fail(415);
  if (Number(request.headers.get('content-length')) > limit) return fail(413);
  let d;
  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let json = '', size = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); return fail(413); }
      json += decoder.decode(value,{stream:true});
    }
    d = JSON.parse(json+decoder.decode());
    if (!valid(d)) return fail(400);
  } catch { return fail(400); }
  const key = env.RESEND_API_KEY?.trim();
  // Use only server configuration. Never take a destination from the HTTP payload.
  const preview = local && !key && !smtp;
  const recipient = preview ? 'preview@example.invalid' : env.RESEND_TO?.trim().toLowerCase();
  if (!recipient || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(recipient)) return fail(503);
  const mail = message(d, env.RESEND_FROM || 'Aurelia Grand Saigon <onboarding@resend.dev>', recipient);
  if (!key) {
    if (!local) return fail(503);
    if (smtp) {
      if (!smtp.recipients.includes(recipient)) return fail(403);
      try {
        const sent=await smtp.transport.sendMail({...mail,from:smtp.from});
        return sent.accepted?.length===1?reply(200,{ok:true,preview:false}):fail(502);
      } catch { return fail(502); }
    }
    console.info('[Maison An] Chỉ xem thử tại máy, chưa gửi email.',mail.subject,JSON.stringify(d,null,2),mail.html);
    return reply(200,{ok:true,preview:true});
  }
  try {
    const result = await fetch('https://api.resend.com/emails',{
      method:'POST',signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,
        'Idempotency-Key':'maison-an/'+d.date+'/'+d.simDay+'/'+d.reportType},
      body:JSON.stringify(mail)
    });
    if (result.ok && (await result.json()).id) return reply(200,{ok:true,preview:false});
    console.warn('[Maison An] Resend',result.status,d.reportType,d.simDay);
  } catch { console.warn('[Maison An] Resend không phản hồi.',d.reportType,d.simDay); }
  return fail(502);
}

export function onRequest({request,env}) {
  const local = ['127.0.0.1','localhost','[::1]'].includes(new URL(request.url).hostname);
  return handleReport(request,env,local);
}
