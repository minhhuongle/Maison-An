import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ClipboardList, Map as MapIcon, Smartphone, X } from 'lucide-react';
import type { Journey, Snapshot } from '../journey';
import type { Lighting } from '../showcaseState';
import { executiveFloor } from '../building';
import { boardroom, executiveRooms } from '../executiveLayout';
import { useLandingLanguage } from '../../../i18n/LandingLanguageContext';
import { advance, approve, baseline, budgetTotal, cancelMeeting, discuss, inspect, defaultStrategy, keys, markets, million,
  newCampaign, openMeeting, previous, expectedRemainder, positionOnProposal, resolveIncident, reviewReady, scheduleMeeting, score, summarize,
  target, validStrategy, type Market, type Strategy } from './engine';
import { agents, answer, numbers, proposal, speaking } from './agents';
import { budgetLabels, endings, incidentLabels, pick, type Copy } from './language';
import { localProvider, type LocalStatus } from './provider';
import { onDeviceRecognition, type LocalRecognition } from './voice';
import { shotNames } from './executiveCamera';
import { makeSlides, speakerSlides } from './presentation';
import './management.css';

const apps = {
  chat: ['Nhân viên Aurelia','Nhân viên Aurelia'], contacts:['Danh bạ','Contacts'], calls:['Cuộc gọi','Calls'], calendar:['Lịch','Calendar'],
  invites:['Lời mời họp','Meeting invitations'], staff:['Nhân sự','Directory'], report:['Báo cáo','Reports'],
  tasks:['Công việc','Tasks'], feedback:['Phản hồi khách','Guest feedback'], finance:['Tài chính & Duyệt','Finance and approvals'],
  lumi:['Lumi','Lumi'], minutes:['Biên bản','Minutes'], map:['Sơ đồ','Map'], notifications:['Thông báo','Notifications'],
} as const;
type App = keyof typeof apps;
type Message = { sender: string; text: string; mine?: boolean; read?: boolean };
const times: Lighting[] = ['morning','morning','day','afternoon','sunset','evening','night'];
const departments = [['Mai An','SIM-H8'],['Tú Vân','SIM-H9'],['Bảo Khoa','SIM-H6'],['Linh Đan','SIM-H3'],['Hoài My','SIM-H2'],['Nam Phong','SIM-H10']];
const phoneRecipients = [
  ['Ban điều hành Aurelia','SIM-H0'], ['Giám đốc','SIM-H0'], ['Chủ tập đoàn','SIM-H6'], ...departments,
  ['Vân Chi','SIM-H8'], ['Huy Nam','SIM-H1'], ['Đức Phong','SIM-H7'], ['Lumi','SIM-H0'],
];
const documents:Copy[]=[
  ['Triển vọng doanh thu quý','Quarterly revenue outlook'],['Kết quả kinh doanh tháng','Monthly business performance'],
  ['Phương án tài chính','Financial proposal'],['Kế hoạch nhân sự','Staffing plan'],
  ['Chiến dịch tiếp thị','Marketing campaign proposal'],['Biên bản cuộc họp','Meeting minutes'],['Phiếu phê duyệt','Decision approval form'],
];

export default function Management({ state, world, focusCanvas, setPreset, hidden }:
  { state: Snapshot; world: Journey; focusCanvas: () => void; setPreset: (value: Lighting) => void; hidden: boolean }) {
  const { language } = useLandingLanguage();
  const lang = language === 'en' ? 'en' : 'vi', tr = (vi: string, en: string) => pick(lang,[vi,en]);
  const { money, number } = numbers(lang);
  const [campaign, setCampaign] = useState(newCampaign);
  const [draft, setDraft] = useState<Strategy>(defaultStrategy);
  const [app, setApp] = useState<App>('chat'), [speaker, setSpeaker] = useState<string>();
  const [lastReport, setLastReport] = useState<string>();
  const [tab, setTab] = useState<'report'|'plan'|'review'|'minutes'>('report');
  const [recipient, setRecipient] = useState(0), [message, setMessage] = useState('');
  const [history, setHistory] = useState<Message[][]>(() => phoneRecipients.map(() => []));
  const [question, setQuestion] = useState(''), [responses, setResponses] = useState<Message[]>([]);
  const [title, setTitle] = useState(''), [meetingTime, setMeetingTime] = useState('09:00'), [duration, setDuration] = useState(45);
  const [page,setPage]=useState(0), [enlarged,setEnlarged]=useState(false),[autoplay,setAutoplay]=useState(false);
  const [alert, setAlert] = useState<Copy>(), [call, setCall] = useState<'idle'|'active'|'closed'>('idle');
  const [voice, setVoice] = useState(false), [volume, setVolume] = useState(.65);
  const [listening, setListening] = useState(false);
  const microphone = useRef<LocalRecognition | null>(null);
  const [ai, setAI] = useState<LocalStatus>('offline'), [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null), speakerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousSurface = useRef<Snapshot['surface']>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const surface = state.surface, metrics = summarize(campaign), latest = campaign.days.at(-1);
  const market = campaign.market, running = campaign.status === 'running';
  const review = campaign.status === 'midterm' || campaign.status === 'finished';
  const validBudget = validStrategy(draft);
  const accrued = metrics.campaignCost;
  const reserved = draft.budget.reserve * million;
  const committed = Math.ceil((budgetTotal(draft.budget) - draft.budget.reserve) * million * (30 - campaign.day) / 30);
  const remaining = target.budget * million - accrued - reserved - committed;
  const projected = expectedRemainder(campaign,draft);
  const slides=useMemo(()=>makeSlides(campaign,draft,lang),[campaign,draft,lang]);
  const activeSlide=state.managementSlide ?? (speaker ? speakerSlides[speaker] : campaign.approved ? 12 : 0);
  const ownerMessage = tr('Doanh thu tháng giảm 16,07%, lợi nhuận giảm 38,10%. Hãy mời các trưởng bộ phận họp và trình phương án tăng trưởng, với ngân sách tối đa 300 triệu đồng.',
    'Revenue declined 16.07% and profit 38.10%. Convene the department heads and propose a recovery plan within VND 300m.');
  const close = () => { world.setManagementSurface(); focusCanvas(); };
  useEffect(()=>{ world.setExecutiveBoard(slides[activeSlide]); },[world,slides,activeSlide]);
  useEffect(()=>{
    if(!autoplay || state.cinematicShot===undefined || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer=setTimeout(()=>{
      if(state.cinematicShot===shotNames.length-1) {world.present();setAutoplay(false);}
      else world.present((state.cinematicShot ?? 0)+1);
    },4800);
    return ()=>clearTimeout(timer);
  },[autoplay,state.cinematicShot,world]);
  useEffect(() => {
    if (previousSurface.current === surface) return;
    previousSurface.current = surface;
    if (surface === 'laptop') {
      setTab(review ? 'review' : campaign.status === 'meeting' ? 'plan' : 'report');
    }
    if (surface === 'inspection') {
      setCampaign(current => inspect(current, state.floor === 5 ? 'roof' : 'lobby'));
    }
    if (surface) { setAlert(undefined); heading.current?.focus({preventScroll:true}); }
    if (surface !== 'phone') microphone.current?.abort();
  }, [surface, review, campaign.status, state.floor]);
  useEffect(() => {
    const status = campaign.status;
    world.setManagementScene(status === 'invited' || status === 'meeting' ? 'prepare' : campaign.approved ? 'depart' : undefined,
      speaker, latest ? Math.min(4, Math.max(1, Math.round((latest.queue + latest.nights - 55) / 8))) : 0,status==='meeting');
  }, [world, speaker, latest, campaign.status, campaign.approved]);
  useEffect(() => {
    const hour=campaign.clock/60;
    setPreset(campaign.day ? times[campaign.day % times.length] : hour<10?'morning':hour<15?'day':'afternoon');
  }, [setPreset,campaign.day,campaign.clock]);
  useEffect(() => () => {
    controller.current?.abort();
    microphone.current?.abort();
    if (speakerTimer.current) clearTimeout(speakerTimer.current);
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }, []);
  useEffect(() => {
    if (!voice && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }, [voice]);
  function playVoice(value: string, index = 0) {
    if (!voice || typeof speechSynthesis === 'undefined') return;
    const voices = speechSynthesis.getVoices().filter(item => item.localService && item.lang.toLowerCase().startsWith(lang));
    if (!voices.length) return;
    speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(value);
    speech.voice = voices[index % voices.length];
    speech.lang = speech.voice.lang; speech.volume = volume;
    speechSynthesis.speak(speech);
  }
  function dictate() {
    if (microphone.current) { microphone.current.stop(); return; }
    const unavailable: Copy = ['Thiết bị chưa có nhận dạng giọng nói cục bộ cho ngôn ngữ này.', 'Local speech recognition is unavailable for this language.'];
    const recognition = onDeviceRecognition();
    if (!recognition) { setAlert(unavailable); return; }
    setAlert(undefined);
    const reset = () => { microphone.current = null; setListening(false); };
    recognition.lang = lang === 'vi' ? 'vi-VN' : 'en-GB';
    recognition.onresult = event => { setQuestion(event.results[0]?.[0]?.transcript.slice(0,300) ?? ''); };
    recognition.onend = reset;
    recognition.onerror = () => { setAlert(unavailable); reset(); };
    try { recognition.start(); microphone.current = recognition; setListening(true); }
    catch { setAlert(unavailable); reset(); }
  }
  function report(id: string) {
    const agent = speaking.find(item => item.id === id);
    if (!agent) return;
    setCampaign(current => discuss(current, id));
    world.setSlide(speakerSlides[id] ?? 0);
    setSpeaker(id); setLastReport(id);
    const reply = proposal(agent, lang);
    playVoice(reply,speaking.indexOf(agent));
    if (speakerTimer.current) clearTimeout(speakerTimer.current);
    speakerTimer.current = setTimeout(() => setSpeaker(undefined), 4800);
  }
  function schedule(text = title, time = meetingTime) {
    const [hour, minute] = time.split(':').map(Number);
    const next = scheduleMeeting(campaign, text || tr('Chiến dịch tăng trưởng doanh thu Aurelia','Aurelia revenue growth campaign'),hour * 60 + minute,duration);
    if (next === campaign) { setAlert(['Chọn giờ trong khung 08:30–11:30 và chừa đủ thời lượng họp.','Choose a time between 08:30 and 11:30 and allow the full meeting duration.']); return; }
    setCampaign(next); setAlert(undefined); setApp('invites');
  }
  function send(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (!text) return;
    setMessage('');
    const command = /triệu tập|mời .*(họp|trưởng bộ phận)|schedule.*meeting|invite/i.test(text);
    const person = phoneRecipients[recipient];
    const reply = answer(campaign,text,lang,recipient ? person[1] : undefined);
    setHistory(old => old.map((thread,i) => i !== recipient ? thread : [
      ...thread, { sender:tr('Giám đốc','Director'),text,mine:true,read:true },
      { sender:recipient ? person[0] : 'Lumi',text:reply.speech },
    ].slice(-16)));
    if (command) {
      const time = text.match(/\b([01]?\d|2[0-3])\s*(?::|h|giờ)\s*([0-5]\d)?/i);
      const requestedTime = time ? time[1].padStart(2,'0') + ':' + (time[2] ?? '00') : meetingTime;
      setMeetingTime(requestedTime);
      schedule(title, requestedTime);
    }
  }
  async function ask(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    const scripted = answer(campaign,text,lang);
    setQuestion('');
    setResponses(items => [...items,{sender:tr('Giám đốc','Director'),text,mine:true}].slice(-11));
    let speech = scripted.speech;
    if (ai === 'ready') {
      setBusy(true);
      const abort = new AbortController();
      controller.current = abort;
      const perspective = await localProvider.answer(text,scripted.agentId,scripted.speech,lang,abort.signal);
      if (perspective) speech += '\n' + perspective;
      else if (!abort.signal.aborted) setAI('offline');
      if (controller.current === abort) controller.current = null;
      setBusy(false);
    }
    setResponses(items => [...items,{sender:scripted.agentId,text:speech}].slice(-12));
    playVoice(speech);
  }
  function submitPlan(event: FormEvent) {
    event.preventDefault();
    const next = approve(campaign,draft);
    if (next === campaign) { setAlert(['Cần đủ báo cáo, phương án nhân sự hợp lệ và ngân sách tối đa 300 triệu.','Review the required reports, choose a staffing option and keep within VND 300m.']); return; }
    setAlert(undefined); setCampaign(next); setTab('minutes'); world.setSlide(12);
  }
  const requested = ['SIM-H8','SIM-H6','SIM-H3','SIM-H10'];
  const fmtClock = (n: number) => String(Math.floor(n/60)).padStart(2,'0') + ':' + String(n%60).padStart(2,'0');
  const task = campaign.status === 'arrival' ? tr('Xem laptop và mời trưởng bộ phận họp','Inspect the laptop and invite department heads') :
    campaign.status === 'invited' ? tr('Đến ghế chủ trì phòng họp','Go to the executive meeting chair') :
    campaign.status === 'meeting' ? tr('Nghe báo cáo và duyệt chiến lược','Hear the reports and approve a strategy') :
    review ? tr('Xem kết quả tại laptop','Review results on the laptop') : tr('Kiểm tra hiện trường và theo dõi tiến độ','Inspect operations and track progress');

  const kpis = (final = false) => <dl className="mg-kpis">
    {([
      [tr('Doanh thu','Revenue'),money(campaign.day ? metrics.revenue : baseline.revenue)],
      [tr('Lợi nhuận','Profit'),money(campaign.day ? metrics.profit : baseline.profit)],
      [tr('Công suất','Occupancy'),number(campaign.day ? metrics.occupancy : 60)+'%'],
      ['ADR',money(campaign.day ? metrics.adr : baseline.adr)],
      ['RevPAR',money(campaign.day ? metrics.revpar : baseline.revpar)],
      [tr('Hài lòng khách','Guest satisfaction'),number(campaign.day ? metrics.satisfaction : baseline.satisfaction,2)+'/5'],
      [tr('Chi chiến dịch','Campaign spend'),money(accrued)],
      [tr('Ngân sách còn lại','Budget remaining'),money(target.budget * million - accrued)],
      ...(final ? [[tr('Tăng trưởng','Growth'),number(metrics.growth,2)+'%'],[tr('Tải nhân sự','Staff workload'),number(metrics.workload)+'%']] : []),
    ]).map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
  const invites = () => <section className="mg-stack">
    {campaign.invite ? <>
      <h4>{campaign.invite.title}</h4>
      <p>{fmtClock(campaign.invite.minute)} · Executive Meeting Room · {campaign.invite.duration} {tr('phút','min')}</p>
      <ul>{departments.map(([name,id]) => <li key={id}>{name} · {tr('Đã xác nhận và chuẩn bị báo cáo','Confirmed and preparing a report')}</li>)}</ul>
      {campaign.status === 'invited' && <div className="mg-row">
        <button onClick={() => { setCampaign(current => cancelMeeting(current)); setApp('calendar'); }}>{tr('Hủy lời mời','Cancel invitation')}</button>
        <button onClick={() => { setApp('calendar'); }}>{tr('Đổi giờ','Reschedule')}</button>
      </div>}
    </> : <p>{tr('Chưa có cuộc họp.','No meeting scheduled.')}</p>}
  </section>;
  const booking = () => <form className="mg-stack" onSubmit={event => { event.preventDefault(); schedule(); }}>
    <label>{tr('Tiêu đề','Title')}<input value={title} onChange={event => setTitle(event.target.value)} maxLength={90} placeholder="Aurelia · SC01"/></label>
    <div className="mg-row">
      <label>{tr('Giờ họp','Start')}<input type="time" required value={meetingTime} onChange={event => setMeetingTime(event.target.value)} /></label>
      <label>{tr('Thời lượng (phút)','Duration (min)')}<input type="number" min={15} max={90} value={duration} onChange={event => setDuration(+event.target.value)} /></label>
    </div>
    <p>Executive Meeting Room · {tr('Báo cáo kinh doanh, tài chính, F&B và nhân sự','Sales, Finance, F&B and HR reports')}</p>
    <button type="submit" data-mg-action="invite">{tr('Mời trưởng bộ phận','Invite department heads')}</button>
  </form>;
  const incidents = () => <ul className="mg-incidents">{campaign.incidents.length ? campaign.incidents.map(row => <li key={row.id}>
    <strong>{pick(lang,incidentLabels[row.id-1])}</strong> · {tr('Ngày','Day')} {row.day}
    {row.resolved ? <p>{row.resolved === 'limit' ? tr('Đã giới hạn nhu cầu','Demand limited') : tr('Đã điều phối đội ngũ','Team coordinated')}</p> :
      <div className="mg-row">
        <button disabled={campaign.status === 'finished'} onClick={() => {
          const next = resolveIncident(campaign,row.id,'coordinate'); setCampaign(next);
          setAlert(next === campaign ? ['Không đủ ngân sách dự phòng.','Insufficient contingency budget.'] : undefined);
        }}>{tr('Điều phối · 2 triệu','Coordinate · VND 2m')}</button>
        <button disabled={campaign.status === 'finished'} onClick={() => setCampaign(current => resolveIncident(current,row.id,'limit'))}>{tr('Giới hạn nhu cầu','Limit demand')}</button>
      </div>}
  </li>) : <li>{tr('Chưa có sự cố.','No incidents.')}</li>}</ul>;
  const map = () => <div className="mg-stack">
    <svg viewBox="-10.85 -7.77 21.7 13.65" role="img" aria-label={tr('Mặt bằng tầng điều hành','Executive floor plan')}>
      <rect x="-10.85" y="-7.77" width="21.7" height="13.65" rx=".25" fill="#f5ecda"/>
      {[{rect:boardroom.bounds,name:'Boardroom'},...executiveRooms.map(room=>({rect:room.rect,name:lang==='en'?room.en:room.vi}))].map(({rect:[x,z,w,d],name})=>
        <g key={name}><rect x={x-w/2} y={z-d/2} width={w} height={d} fill="#e6d7b6" stroke="#9c7939" strokeWidth=".05"/><text x={x} y={z+.08} fill="#0f172a" textAnchor="middle" fontSize={Math.min(.37,w/name.length*1.44)}>{name}</text></g>)}
      <text x="9.24" y="-5.48" textAnchor="middle" fontSize=".37">STAFF</text>
    </svg>
    <p>{tr('Từ sảnh tầng 1, quẹt thẻ ở thang nội bộ và chọn tầng 2. Quầy hồ bơi ở sân thượng (RF), đi bằng thang khách.','At the lobby, swipe your card at the staff lift and choose floor 2. Use the guest lift to reach the pool on RF.')}</p>
  </div>;
  const minutes = () => <section className="mg-stack">
    <h4>SIM-H12 · {tr('Biên bản & theo dõi','Minutes and follow-up')}</h4>
    {campaign.invite && <p>{campaign.invite.title} · {fmtClock(campaign.invite.minute)} · {departments.map(([name]) => name).join(', ')}</p>}
    <ul>{campaign.reports.map(id => <li key={id}>{id} · {pick(lang,agents.find(item => item.id === id)?.goal ?? ['Báo cáo','Report'])}</li>)}</ul>
    {Object.entries(campaign.positions).map(([id,position]) => <p key={id}>{id} · {position === 'reject' ? tr('Đã từ chối đề xuất','Proposal rejected') : tr('Yêu cầu chỉnh sửa','Revision requested')}</p>)}
    {campaign.notes.map(note => <p key={note.day}>{tr('Đã duyệt ngày','Approved on day')} {note.day} · {money(note.budget*million)} · {note.decision.price} / {note.decision.food}</p>)}
    {campaign.approved && <ul>
      <li>{tr('Kinh doanh triển khai kênh bán, cập nhật vào ngày 5.','Sales launches the channels and reports on day 5.')}</li>
      <li>{tr('F&B theo dõi sức chứa và nguyên liệu từ ngày 1.','F&B monitors capacity and ingredients from day 1.')}</li>
      <li>{tr('Nhân sự phân ca, Tài chính rà soát chi phí vào ngày 15.','HR allocates shifts and Finance reviews costs on day 15.')}</li>
    </ul>}
  </section>;
  const askLumi = () => <section className="mg-stack">
    <p>{tr('Kịch bản cục bộ','Local scripted mode')} · {ai === 'ready' ? 'Ollama' : tr('Ngoại tuyến','Offline')}</p>
    <button disabled={busy} onClick={() => {
      setBusy(true); void localProvider.health().then(status => { setAI(status); setBusy(false); });
    }}>{tr('Kiểm tra AI cục bộ','Check local AI')}</button>
    <form className="mg-row" onSubmit={ask}><input aria-label={tr('Hỏi Lumi','Ask Lumi')} value={question} onChange={event => setQuestion(event.target.value)} maxLength={300} />
      <button disabled={!question.trim() || busy}>{tr('Gửi','Send')}</button>
      {busy && controller.current && <button type="button" onClick={() => controller.current?.abort()}>{tr('Hủy','Cancel')}</button>}
    </form>
    <button onClick={() => {
      const item = answer(campaign,'break-even',lang,'SIM-H6');
      setResponses(old => [...old,{sender:item.agentId,text:item.speech}].slice(-12)); playVoice(item.speech,6);
    }}>{tr('Tính điểm hòa vốn','Calculate break-even')}</button>
    <div className="mg-row">
      <button type="button" onClick={dictate}>{listening ? tr('Dừng nghe','Stop listening') : tr('Nói vào mic cục bộ','Speak into local mic')}</button>
      {listening && <span role="status">{tr('Đang nghe…','Listening…')}</span>}
      {listening && <button onClick={() => microphone.current?.abort()}>{tr('Hủy thu','Cancel capture')}</button>}
    </div>
    <div className="mg-history" role="log">{responses.map((line,i) => <p key={i}><strong>{line.sender}</strong> {line.text}</p>)}</div>
  </section>;
  const phoneContent = () => {
    switch (app) {
      case 'chat': return <section className="mg-stack">
        <label>{tr('Cuộc hội thoại','Conversation')}<select value={recipient} onChange={event => setRecipient(+event.target.value)}>
          {phoneRecipients.map(([name],i) => <option key={i} value={i}>{i === 0 ? tr('Ban điều hành Aurelia','Aurelia management group') : name}</option>)}
        </select></label>
        <div className="mg-history" role="log">
          {recipient === 0 && <p><strong>{tr('Chủ tập đoàn','Group owner')}</strong> {ownerMessage}</p>}
          {history[recipient].map((line,i) => <p key={i} data-mine={line.mine}><strong>{line.sender}</strong> {line.text} {line.read && <small>{tr('Đã đọc','Read')}</small>}</p>)}
        </div>
        <form className="mg-row" onSubmit={send}><input aria-label={tr('Tin nhắn','Message')} value={message} onChange={event => setMessage(event.target.value)} maxLength={250}/><button disabled={!message.trim()}>{tr('Gửi','Send')}</button></form>
        <button onClick={() => setApp('calendar')}>{tr('Tạo cuộc họp','Create a meeting')}</button>
      </section>;
      case 'calendar': return <>{invites()}{['arrival','invited'].includes(campaign.status) && booking()}</>;
      case 'invites': return invites();
      case 'calls': return <section className="mg-stack">
        <p>{tr('Lễ tân báo khách VIP đã đến, phòng đang chờ nghiệm thu.','Front Office reports that the VIP arrived before the room was ready.')}</p>
        {call !== 'active' && <button onClick={() => setCall('active')}>{tr('Nghe máy / gọi Lễ tân','Answer / call Front Office')}</button>}
        {call === 'active' && <div className="mg-row">
          <button onClick={() => { setCampaign(current => inspect(current,'front-office-call')); setCall('closed'); }}>{tr('Phối hợp Buồng phòng','Coordinate with Housekeeping')}</button>
          <button onClick={() => { setApp('lumi'); setCall('closed'); }}>{tr('Xin ý kiến Lumi','Ask Lumi')}</button>
          <button onClick={() => { setCall('closed'); close(); }}>{tr('Đến Lễ tân','Visit Front Office')}</button>
        </div>}
        <button onClick={() => setCall('closed')}>{tr('Kết thúc cuộc gọi','End call')}</button>
      </section>;
      case 'contacts': case 'staff': return <ul>{agents.map(agent => <li key={agent.id}><strong>{pick(lang,agent.department)}</strong> · {pick(lang,agent.goal)}</li>)}
        {app === 'staff' && <li>{tr('Ca sáng 08:00–16:00 · nghỉ 12:00–13:00','Morning shift 08:00–16:00 · break 12:00–13:00')}</li>}</ul>;
      case 'tasks': case 'minutes': return minutes();
      case 'feedback': return <section><p>{tr('Điểm hài lòng','Guest satisfaction')} {number(metrics.satisfaction || baseline.satisfaction,2)}/5</p>{incidents()}</section>;
      case 'finance': return <>{kpis()}<p>{tr('Duyệt chiến lược trên laptop tại văn phòng hoặc ghế chủ trì.','Approve strategies on the laptop at the desk or the meeting chair.')}</p></>;
      case 'lumi': return askLumi();
      case 'map': return map();
      case 'notifications': return <><p>{ownerMessage}</p>{incidents()}</>;
      default: return kpis();
    }
  };
  const plan = () => <form className="mg-stack" onSubmit={submitPlan}>
    <div className="mg-row">
      <label>{tr('Chính sách giá','Rate strategy')}<select value={draft.price} onChange={event => setDraft(old => ({...old,price:event.target.value as Strategy['price']}))}>
        <option value="benefits">{tr('Giữ giá và thêm quyền lợi','Maintain rate with benefits')}</option><option value="weekday">{tr('Giảm ngày thường','Weekday discount')}</option><option value="discount">{tr('Giảm 15% toàn bộ','15% across the board')}</option>
      </select></label>
      <label>{tr('Dịch vụ mở rộng','Service expansion')}<select value={draft.food} onChange={event => setDraft(old => ({...old,food:event.target.value as Strategy['food']}))}>
        <option value="none">{tr('Giữ nguyên dịch vụ','Existing services')}</option><option value="tea">{tr('Trà chiều','Afternoon tea')}</option><option value="pool">Day Pass</option><option value="combo">Tea & Pool</option>
      </select></label>
      <label>{tr('Phạm vi','Rollout')}<select value={draft.rollout} onChange={event => setDraft(old => ({...old,rollout:event.target.value as Strategy['rollout']}))}>
        <option value="pilot">{tr('Thử 7 ngày','7-day pilot')}</option><option value="full">{tr('Cả tháng','Full month')}</option>
      </select></label>
    </div>
    <div className="mg-budget">{keys.map(key => <label key={key}>{pick(lang,budgetLabels[key])} ({tr('triệu ₫','VND m')})
      {key === 'staff' ? <select value={draft.budget.staff} onChange={event => setDraft(old => ({...old,budget:{...old.budget,staff:+event.target.value}}))}>
        <option value={0}>{tr('0 · Ca hiện tại','0 · Existing shifts')}</option><option value={10}>{tr('10 · Điều ca','10 · Reallocate')}</option>
        <option value={40}>{tr('40 · Kết hợp','40 · Combined')}</option><option value={60}>{tr('60 · Thời vụ','60 · Temporary')}</option>
      </select> : <input type="number" min={0} max={300} step={1} value={draft.budget[key]} onChange={event => {
        setDraft(old => ({...old,budget:{...old.budget,[key]:+event.target.value}}));
      }} />}
    </label>)}</div>
    <p data-budget-valid={validBudget && remaining >= 0}>{tr('Đã chi','Spent')} {money(accrued)} · {tr('Cam kết còn lại','Remaining commitment')} {money(committed)}
      {' · '}{tr('Dự phòng','Reserve')} {money(reserved)} · {tr('Còn lại','Unallocated')} {money(remaining)}</p>
    {validBudget && remaining >= 0 && <p>{tr('Doanh thu dự kiến phần còn lại của kỳ','Projected revenue for the remaining period')} · {money(projected)}</p>}
    <button data-mg-action="approve" type="submit" disabled={!validBudget || remaining < 0 ||
      !(campaign.status === 'midterm' || campaign.status === 'meeting' && reviewReady(campaign))}>{tr('Xác nhận duyệt chiến lược','Approve strategy')}</button>
  </form>;
  const results = () => {
    const outcome = score(campaign);
    const labels: Copy[] = [['Tăng trưởng','Growth'],['Lợi nhuận','Profit'],['Nhân sự','Workforce'],['Hài lòng','Satisfaction'],
      ['Ngân sách','Budget'],['Phối hợp','Coordination'],['Rủi ro','Risk']];
    return <section className="mg-stack" data-mg-review={campaign.day}>
      <h4>{campaign.status === 'finished' ? tr('Tổng kết với Chủ tập đoàn','Final review with the group owner') : tr('Rà soát giữa kỳ','Midterm review')} · {tr('Ngày','Day')} {campaign.day}</h4>
      {kpis(true)}
      <p>{tr('Mốc gốc','Baseline')} {money(baseline.revenue)} · {tr('Mục tiêu +15%','Target +15%')} {money(target.revenue)} · {tr('Lợi nhuận mục tiêu','Profit target')} {money(target.margin)}</p>
      {campaign.notes.length > 0 && <p>{tr('Dự kiến cả kỳ lúc duyệt gần nhất','Full-period estimate at last approval')} {money(campaign.notes.at(-1)!.expectedRevenue)}</p>}
      {campaign.status === 'finished' ? <>
        <h4>{pick(lang,endings[outcome.outcome])} · {outcome.total}/100</h4>
        <ul>{outcome.breakdown.map((points,i) => <li key={i}>{pick(lang,labels[i])} {points}/{[20,20,15,15,10,10,10][i]}</li>)}</ul>
        <button onClick={() => restart(market)}>{tr('Chạy lại cùng thị trường','Replay this market')}</button>
      </> : <>
        {incidents()}
        <div className="mg-row">
          <button onClick={() => setTab('plan')}>{tr('Điều chỉnh chiến lược','Revise strategy')}</button>
          <button data-mg-action="continue" onClick={() => setCampaign(current => current.plan ? approve(current,current.plan) : current)}>{tr('Tiếp tục chiến lược','Continue strategy')}</button>
        </div>
      </>}
    </section>;
  };
  function restart(market: Market) {
    setCampaign(newCampaign(market)); setDraft(defaultStrategy); setResponses([]); setSpeaker(undefined);
    setHistory(phoneRecipients.map(() => [])); setApp('chat'); setTab('report'); setAlert(undefined); setCall('idle'); setLastReport(undefined);
    controller.current?.abort(); world.startManagement(); focusCanvas();
  }
  function step(period: number) {
    const next = advance(campaign,period); setCampaign(next);
    if (next.status === 'midterm' || next.status === 'finished') setTab('review');
  }
  const roleDetails=agents.find(item=>item.id===state.managementRoleCard);
  const chart=(index:number)=> <div className="mg-stack">
    <strong>{slides[index].title} · {slides[index].value}</strong>
    <small>{slides[index].period} · {slides[index].source}</small>
    {slides[index].rows.map(row=><div className="mg-doc-metric" key={row.label}><span>{row.label}</span>
      <meter min={0} max={Math.max(1,...slides[index].rows.map(item=>item.value))} value={Math.max(0,row.value)}/><span>{number(row.value)}</span></div>)}
  </div>;
  const guideTarget = state.staffPhase==='OPEN' ? state.stage==='cabin' ? 'staff-floor' : 'staff-board'
    : state.floor===executiveFloor && !state.managementDoor ? 'mg-entry'
    : state.floor===executiveFloor && !state.executiveSeated ? 'mg-room'
    : state.floor===1 && state.stage==='lobby' && state.staffPhase==='IDLE' ? 'staff-reader' : undefined;

  return <>
    {!hidden && state.cinematicShot!==undefined && <div className="mg-cinema" aria-label={tr('Trình diễn cuộc họp','Meeting presentation')}>
      <strong>{pick(lang,shotNames[state.cinematicShot])}</strong>
      <div className="mg-row">
        <button onClick={()=>world.present((state.cinematicShot!+7)%8)} aria-label={tr('Góc trước','Previous shot')}>‹</button>
        <button onClick={()=>world.present((state.cinematicShot!+1)%8)} aria-label={tr('Góc tiếp','Next shot')}>›</button>
        <button onClick={()=>setAutoplay(value=>!value)} aria-pressed={autoplay}>{tr('Tự chuyển','Auto play')}</button>
        <button onClick={()=>{world.present();focusCanvas();}}>{tr('Về góc nhìn GM','Return to GM view')}</button>
      </div>
    </div>}
    {!hidden && !surface && !state.panel && state.cinematicShot===undefined && <div className="mg-hud" data-sc01={campaign.status} data-day={campaign.day}>
      <span><strong>{tr('Giám đốc','Director')}</strong> · {tr('Ngày','Day')} {Math.max(1,campaign.day)} · {fmtClock(campaign.clock)}</span>
      <div className="mg-row">
        <button title={tr('Điện thoại','Smartphone')+' (F)'} aria-label={tr('Điện thoại','Smartphone')} onClick={() => world.setManagementSurface('phone')}><Smartphone size={15}/></button>
        <button title={tr('Mục tiêu','Objectives')+' (Tab)'} aria-label={tr('Mục tiêu','Objectives')} onClick={() => world.setManagementSurface('objectives')}><ClipboardList size={15}/></button>
        <button title={tr('Sơ đồ','Map')+' (M)'} aria-label={tr('Sơ đồ','Map')} onClick={() => world.setManagementSurface('map')}><MapIcon size={15}/></button>
      </div>
      {guideTarget && <button data-mg-guide={guideTarget} onClick={()=>{world.interact(guideTarget);focusCanvas();}}>{
        guideTarget==='staff-reader'?tr('Quẹt thẻ','Swipe card'):guideTarget==='staff-board'?tr('Vào cabin','Board'):
          guideTarget==='staff-floor'?tr('Chọn tầng','Select floor'):guideTarget==='mg-entry'?tr('Mở phòng họp','Open boardroom'):tr('Ghế chủ tọa','GM chair')}</button>}
      {state.floor===executiveFloor && state.executiveSeatId==='GM' && <>
        <button onClick={()=>world.focusSpeaker()}>{tr('Nhìn người nói','Focus speaker')}</button>
        <button data-mg-cinematic onClick={()=>{setAutoplay(false);world.present(0);}}>{tr('Trình diễn','Cinematic')}</button>
      </>}
    </div>}
    {!hidden && !surface && !state.panel && state.cinematicShot===undefined && <div className="mg-mobile" aria-label={tr('Di chuyển','Movement')}>
      {(['w','a','s','d'] as const).map((key,i) => <button key={key} onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); world.keys.add(key); }}
        onPointerUp={() => world.keys.delete(key)} onPointerCancel={() => world.keys.delete(key)} onLostPointerCapture={() => world.keys.delete(key)}>{['↑','←','↓','→'][i]}</button>)}
    </div>}
    {!hidden && surface && <section role="dialog" aria-labelledby="management-title" className={'mg-panel mg-'+surface} data-mg-surface={surface} data-sc01={campaign.status} data-day={campaign.day}>
      <header><h3 id="management-title" ref={heading} tabIndex={-1}>{surface === 'phone' ? 'Aurelia Grand Saigon' :
        surface === 'laptop' ? tr('Laptop điều hành','Executive laptop') : surface === 'meeting' ? 'Executive Boardroom' :
        surface === 'document' ? tr('Hồ sơ điều hành','Executive documents') : surface==='pantry'?'Executive Pantry':
        surface === 'inspection' ? tr('Kiểm tra vận hành','Operations inspection') :
        surface === 'map' ? tr('Sơ đồ khách sạn','Hotel map') : tr('Mục tiêu điều hành','Management objectives')}</h3>
        <button aria-label={tr('Đóng','Close')} title="Esc" onClick={close}><X size={17}/></button>
      </header>
      <div className="mg-panel-body">
        {alert && <p role="alert" className="mg-warning">{pick(lang,alert)}</p>}
        {surface === 'phone' && <>
          <nav className="mg-apps">{Object.entries(apps).map(([id, name]) => <button key={id} aria-pressed={app === id} data-mg-app={id} onClick={() => { setApp(id as App); setAlert(undefined); }}>{pick(lang,name)}</button>)}</nav>
          {phoneContent()}
        </>}
        {surface === 'map' && map()}
        {surface==='pantry' && <div className="mg-row">{(['water','coffee','tea'] as const).map((drink,i)=>
          <button key={drink} onClick={()=>{world.servePantry(drink);focusCanvas();}}>
            {[tr('Lấy nước','Pour water'),tr('Pha cà phê','Make coffee'),tr('Rót trà','Pour tea')][i]}</button>)}</div>}
        {surface==='document' && (roleDetails ? <section className="mg-stack">
          <h4>{roleDetails.id} · {pick(lang,roleDetails.department)}</h4>
          <p>{pick(lang,roleDetails.goal)}</p>
          <p>{proposal(roleDetails,lang)}</p>
        </section> : <section className={'mg-stack'+(enlarged?' mg-doc-zoom':'')}>
          <h4>{pick(lang,documents[page])}</h4>
          {page===0 && <p>{tr('Ước tính cho ba tháng nếu duy trì kết quả dự phóng của tháng này','Three-month outlook if the current monthly projection holds')} · {money((projected+metrics.revenue)*3)}</p>}
          {page===5 ? minutes() : chart([1,3,9,6,8,12,11][page])}
          <div className="mg-row">
            <button disabled={page===0} onClick={()=>setPage(page-1)}>{tr('Trang trước','Previous page')}</button>
            <span>{page+1}/{documents.length}</span>
            <button disabled={page===documents.length-1} onClick={()=>setPage(page+1)}>{tr('Trang sau','Next page')}</button>
            <button onClick={()=>setEnlarged(!enlarged)} aria-pressed={enlarged}>{tr('Phóng to','Enlarge')}</button>
          </div>
          {page===6 && <div className="mg-row"><button disabled={!reviewReady(campaign)||campaign.approved}
            onClick={()=>world.setManagementSurface('laptop')}>{tr('Ký duyệt','Approve and sign')}</button>
            <button onClick={()=>{setTab('plan');world.setManagementSurface('laptop');}}>{tr('Yêu cầu sửa đổi','Request changes')}</button>
            <button onClick={close}>{tr('Trả tài liệu','Return document')}</button></div>}
        </section>)}
        {surface === 'inspection' && <section className="mg-stack">
          <p>{state.floor === 5 ? tr('Sân thượng','Rooftop') : tr('Lễ tân','Front Office')} · {tr('Ngày','Day')} {campaign.day}</p>
          {latest && <p>{tr('Khách Rooftop','Rooftop guests')} {latest.roofGuests} · {tr('Chờ','Wait')} {latest.queue} {tr('phút','min')} · {tr('Nguyên liệu','Stock')} {latest.inventory}%</p>}
          {incidents()}
        </section>}
        {surface === 'objectives' && <section className="mg-stack">
          <p>{task}</p>
          <p>{tr('Tăng trưởng 15% · Công suất ≥70% · Hài lòng ≥4,5/5 · Ngân sách ≤300 triệu','15% growth · ≥70% occupancy · ≥4.5/5 satisfaction · ≤VND 300m')}</p>
          <label>{tr('Điều kiện thị trường','Market condition')}<select value={market} onChange={event => restart(event.target.value as Market)}>
            {Object.keys(markets).map((id,i) => <option value={id} key={id}>{[tr('Cơ sở','Base'),tr('Nhu cầu thấp','Soft demand'),tr('Cao điểm','Peak')][i]}</option>)}
          </select></label>
          <label><input type="checkbox" defaultChecked={world.managementBob} onChange={event => { world.managementBob = event.target.checked; }}/> {tr('Nhịp bước camera','Camera bob')}</label>
          <label>{tr('Độ nhạy xoay','Look sensitivity')}<input type="range" min={.4} max={2} step={.1} defaultValue={world.managementSensitivity} onChange={event => { world.managementSensitivity = +event.target.value; }}/></label>
          <label><input type="checkbox" checked={voice} onChange={event => setVoice(event.target.checked)}/> {tr('Đọc thoại bằng giọng cục bộ','Speak with local system voices')}</label>
          {voice && <label>{tr('Âm lượng','Volume')}<input type="range" min={0} max={1} step={.05} value={volume} onChange={event => setVolume(+event.target.value)}/></label>}
          <p>WASD · Shift · E · F · Tab · M · Esc</p>
        </section>}
        {surface === 'laptop' && <>
          <nav className="mg-row mg-tabs">
            <button aria-pressed={tab==='report'} onClick={() => setTab('report')}>{tr('Báo cáo','Report')}</button>
            <button aria-pressed={tab==='plan'} data-mg-action="plan" onClick={() => setTab('plan')}>{tr('Ngân sách','Budget')}</button>
            <button aria-pressed={tab==='review'} data-mg-action="review" onClick={() => setTab('review')}>{tr('Rà soát','Review')}</button>
            <button aria-pressed={tab==='minutes'} onClick={() => setTab('minutes')}>{tr('Biên bản','Minutes')}</button>
          </nav>
          {tab === 'report' && <>{kpis()}<p>{tr('Tháng trước','Previous month')} {money(previous.room+previous.food+previous.roof+previous.other)} · {tr('Chi phí','Costs')} {money(previous.expense)}</p></>}
          {tab === 'plan' && plan()}
          {tab === 'review' && results()}
          {tab === 'minutes' && minutes()}
          {running && <div className="mg-row"><button data-mg-action="day" onClick={() => step(1)}>{tr('Chuyển sang ngày mai','Advance one day')}</button>
            <button data-mg-action="review-next" onClick={() => step(15)}>{tr('Chạy đến kỳ rà soát','Run to next review')}</button></div>}
        </>}
        {surface === 'meeting' && <section className="mg-stack">
          <div className="mg-row"><button disabled={activeSlide===0} onClick={()=>world.setSlide(activeSlide-1)} aria-label={tr('Slide trước','Previous slide')}>‹</button>
            <select aria-label={tr('Slide trình bày','Presentation slide')} value={activeSlide} onChange={event=>world.setSlide(+event.target.value)}>
              {slides.map((item,i)=><option key={item.title} value={i}>{i+1}. {item.title}</option>)}
            </select>
            <button disabled={activeSlide===slides.length-1} onClick={()=>world.setSlide(activeSlide+1)} aria-label={tr('Slide sau','Next slide')}>›</button>
            <button disabled={!speaker} onClick={()=>{world.focusSpeaker();close();}}>{tr('Nhìn người nói','Focus speaker')}</button></div>
          {campaign.status === 'arrival' && <><p>{tr('Mời trưởng bộ phận hoặc mở cuộc họp đã chuẩn bị.','Invite department heads or open a prepared meeting.')}</p>
            <button onClick={() => setCampaign(current => scheduleMeeting(current,'Aurelia · SC01',540))}>{tr('Lịch chuẩn 09:00','Use the 09:00 briefing')}</button></>}
          {campaign.status === 'invited' && <>{invites()}<button data-mg-action="meeting-start" onClick={() => setCampaign(openMeeting)}>{tr('Khai mạc','Open meeting')}</button></>}
          {campaign.status === 'meeting' && <>
            <p>{tr('Gọi báo cáo','Call for reports')} · {campaign.reports.filter(id => requested.includes(id)).length}/4 · {tr('Đã vào chỗ','Seated')} {world.executiveReady.size}/12</p>
            <div className="mg-row">{speaking.map(agent => <button key={agent.id} data-mg-speaker={agent.id}
              disabled={!world.executiveReady.has(agent.id)} aria-pressed={speaker === agent.id} onClick={() => report(agent.id)}>{pick(lang,agent.department)}</button>)}</div>
            <p aria-live="polite">{lastReport ? proposal(speaking.find(item => item.id === lastReport)!,lang) :
              tr('Chọn bộ phận tiếp theo hoặc hỏi Lumi để xem số liệu.','Call the next department or ask Lumi for the numbers.')}</p>
            {lastReport && <div className="mg-row">
              <button aria-pressed={campaign.positions[lastReport] === 'reject'} onClick={() => setCampaign(current => positionOnProposal(current,lastReport,'reject'))}>{tr('Từ chối đề xuất','Reject proposal')}</button>
              <button aria-pressed={campaign.positions[lastReport] === 'revise'} onClick={() => setCampaign(current => positionOnProposal(current,lastReport,'revise'))}>{tr('Yêu cầu chỉnh sửa','Request revision')}</button>
            </div>}
            <div className="mg-row">
              <button onClick={() => { setSpeaker(undefined); if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }}>{tr('Dừng lượt nói','Stop speaker')}</button>
              <button data-mg-action="open-lumi" onClick={() => { setApp('lumi'); world.setManagementSurface('phone'); }}>{tr('Hỏi Lumi / hòa vốn','Ask Lumi / break-even')}</button>
              <button data-mg-action="meeting-plan" disabled={!reviewReady(campaign)} onClick={() => { setTab('plan'); world.setManagementSurface('laptop'); }}>{tr('Mở laptop phân bổ','Open budget laptop')}</button>
            </div>
          </>}
          {campaign.approved && minutes()}
        </section>}
      </div>
    </section>}
  </>;
}
