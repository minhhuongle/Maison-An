import { useState } from 'react';
import { useLandingLanguage } from '../../i18n/LandingLanguageContext';
import { X } from 'lucide-react';
import { mayUse, type Journey, type PanelId, type Snapshot } from './journey';
import { guestOutfits, wardrobe } from './wardrobe';
import {GuestVoice} from './GuestVoice';

const dispatch = [
  ['H0 · Assistant', 'Lễ tân tiếp nhận yêu cầu dọn phòng.'],
  ['H7 · Operations', 'Điều phối gửi yêu cầu minh họa tới đội buồng phòng.'],
  ['H7 · Buồng phòng', 'Nhân viên đưa xe đến phòng và chuẩn bị khăn sạch.'],
  ['Hoàn tất', 'Khăn sạch đã được chuyển đến phòng.'],
];
const otherRoles = ['H1 · Forecast', 'H2 · Analytics', 'H3 · Recommendation', 'H4 · Automation', 'H5 · Guest Intelligence', 'H6 · Risk Detection'];
const titles: Record<PanelId, string> = {
  ledger:'Sổ chi tiêu',shop:'Dịch vụ',doorman: 'Nhân viên mở cửa', reception: 'Lễ tân', confirmed: 'Lễ tân', housekeeper: 'Buồng phòng', care: 'Buồng phòng',
  menu: 'Aurelia Sky Bar', attendant: 'Phục vụ hồ bơi', lifeguard: 'Nhân viên cứu hộ', refreshment: 'Đồ uống của quý khách',
  pillow: 'Thực đơn gối', tea: 'Trà cổ thụ Hà Giang', espresso: 'Espresso tại phòng', security: 'An ninh', concierge: 'Lễ tân',
  'day-services': 'Dịch vụ trong ngày', 'day-pass': 'Vé dịch vụ trong ngày', 'roof-welcome': 'Chào mừng lên sân thượng',
  'tea-host': 'Phòng trà Aurelia', 'tea-menu': 'Thực đơn Trà chiều', 'tea-service': 'Trà chiều của quý khách',
  wardrobe: 'Tủ áo', bath: 'Buồng tắm', mirror: 'Gương LED',
  operation: 'Nhiệm vụ',
};
export default function InteractionPanel({ world, state }: { world: Journey; state: Snapshot }) {
  const { t,language } = useLandingLanguage();
  const panel = state.panel;
  if (!panel) return null;
  if (['reception','confirmed','day-pass','day-services','tea-menu','menu','ledger','shop'].includes(panel)) return null;
  const title = t(titles[panel]);
  const en=language==='en';
  function reply(q:string){
    if(/cam on|thank/.test(q))return en?'My pleasure!':'Rất hân hạnh được phục vụ quý khách!';
    if(/\b(khong can|khong muon|dung don|huy|cancel|do not|don t|no thanks)\b/.test(q))return en?'No new request has been sent.':'Em chưa gửi thêm yêu cầu nào ạ.';
    if(panel==='doorman'&&/vao (dai )?sanh|di vao|enter|go inside/.test(q)){world.closePanel();return '';}
    if(panel==='housekeeper'){
      if(/don phong|don dep|clean|khan|towel/.test(q)){world.requestCare();return '';}
      return en?'Would you like housekeeping or fresh towels?':'Quý khách cần dọn phòng hay thêm khăn sạch ạ?';
    }
    if(panel==='attendant'&&/khan|towel/.test(q)){
      world.askPoolItem('Khăn tắm');
      return en?'I’ll bring a towel to you.':'Em sẽ mang khăn tắm đến cho quý khách.';
    }
    if(panel==='tea-host'&&/ngoi|den ban|sit|take a seat/.test(q)){world.sitForTea();return '';}
    if(panel==='tea-service'&&state.teaOrder)return t(state.teaOrder.tea)+' · '+t(state.teaOrder.pastry);
    const pool=/ho boi|be boi|pool|swim/.test(q);
    if(pool&&state.poolClosed)return en?'The pool is closed for winter.':'Không phục vụ dịch vụ hồ bơi vào mùa đông.';
    if(panel==='roof-welcome'&&/dan|den|di toi|take me|guide|go to/.test(q)&&(pool||/tra|tea/.test(q))){
      const to=pool?'pool':'tea';
      if(mayUse(state,to)){world.guideOnRoof(to);return '';}
      return en?'Please see reception for a pass.':'Mời quý khách đến lễ tân để đăng ký vé.';
    }
    if(panel==='lifeguard'||pool||panel==='attendant')return t('Hồ sâu 1,2 m, nước khoảng 28 °C. Hồ mở từ 06:00 đến 21:00.');
    if(panel==='tea-host')return t('Bàn trà của quý khách đã sẵn sàng. Mời quý khách ngồi và xem thực đơn trên bàn.');
    if(panel==='roof-welcome'||/tra chieu|phong tra|tea/.test(q))return en?'The tea lounge and pool are on the rooftop.':'Phòng trà và hồ bơi ở trên sân thượng ạ.';
    return en?'Welcome! Follow the red carpet in the lobby to reception.':'Chào quý khách! Mời quý khách đi theo thảm đỏ trong sảnh đến quầy lễ tân.';
  }
  return <div className="sim-dialogue" role="dialog" aria-label={title} data-panel={panel}
    onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
    <header><strong>{title}</strong><button type="button" aria-label={t('Đóng hội thoại')} onClick={() => world.dismissPanel()}><X size={15} /></button></header>
    {['doorman','roof-welcome','tea-host','tea-service','housekeeper','lifeguard','attendant','concierge','security'].includes(panel)&&
      <GuestVoice key={panel} respond={reply}/>}
    {panel === 'wardrobe' && <>
      <div className="sim-outfits">{guestOutfits.map((id) => <button key={id} type="button" data-outfit={id}
        aria-pressed={(state.previewOutfit ?? state.outfit) === id} onClick={() => world.previewOutfit(id)}>{t(wardrobe[id].label)}</button>)}</div>
      <button className="sim-primary" type="button" data-choice="wear" disabled={!state.previewOutfit} onClick={() => world.confirmOutfit()}>{t('Xác nhận thay đồ')}</button>
    </>}
    {panel === 'bath' && <><p>{t('Vòi sen đang mở.')}</p><button type="button" data-choice="finish-shower" onClick={() => world.closePanel()}>{t('Tắt vòi sen và mặc áo choàng')}</button></>}
    {panel === 'mirror' && <p>{t(state.fixtures.mirror ? 'Gương LED đang bật.' : 'Gương LED đang tắt.')}</p>}
    {panel === 'operation' && state.operations && (() => {
      const session = state.operations, step = session.scenario.steps[session.index];
      if (!step) return null;
      return <>
        <p><strong>{t(step.task)}</strong></p><p>{t(step.dialogue)}</p>
        {session.outcome && <p>{t(session.outcome)}</p>}
        {step.decisions ? step.decisions.map((decision,index) => <button type="button" key={decision.label} data-decision={index}
          onClick={() => world.runOperation(index)}>{t(decision.label)}</button>) : <button className="sim-primary" type="button" data-choice="operation"
          onClick={() => world.runOperation()}>{t('Thực hiện')}</button>}
      </>;
    })()}
    {panel === 'doorman' && <><p>{t('Chào mừng quý khách đến với Aurelia Grand Saigon!')}</p>
      <button className="sim-primary" type="button" data-choice="enter" onClick={() => world.closePanel()}>{t('Vào đại sảnh')}</button></>}
    {panel === 'roof-welcome' && <>
      <p>{t('Chào quý khách! Mời quý khách đến khu vực dịch vụ mình muốn trải nghiệm.')}</p>
      {mayUse(state, 'tea') && <button type="button" data-choice="roof-tea" onClick={() => world.guideOnRoof('tea')}>{t('Đến phòng trà')}</button>}
      {mayUse(state, 'pool') && <button type="button" data-choice="roof-pool" onClick={() => world.guideOnRoof('pool')}>{t('Đến hồ bơi')}</button>}
    </>}
    {panel === 'tea-host' && <><p>{t('Bàn trà của quý khách đã sẵn sàng. Mời quý khách ngồi và xem thực đơn trên bàn.')}</p>
      <button className="sim-primary" type="button" data-choice="tea-sit" onClick={() => world.sitForTea()}>{t('Đến bàn trà và ngồi')}</button></>}

    {panel === 'tea-service' && state.teaOrder && <>
      <p>{t('Trà và bánh của quý khách đã được phục vụ.')}</p>
      <p>{t(state.teaOrder.tea)} · {t(state.teaOrder.pastry)}</p>
      <button type="button" data-choice="tea-taste" onClick={() => world.tasteTea()}>{t('Nâng tách thưởng trà')}</button>
      <button type="button" data-choice="tea-stand" onClick={() => { world.standFromTea(); world.returnToGuest(); }}>{t('Đứng dậy')}</button>
    </>}
    {panel === 'housekeeper' && <><p>{t('Em có thể chuẩn bị khăn sạch và chăm sóc phòng cho quý khách.')}</p>
      <button type="button" data-choice="care" onClick={() => world.requestCare()}>{t('Yêu cầu dọn phòng')}</button></>}
    {panel === 'care' && state.request && <>
      <small>{t('Minh họa điều phối Multi-Agent AI')}</small>
      <div className="sim-dispatch" role="status" aria-live="polite">
        {dispatch.slice(0, state.request.phase + 1).map(([label, text]) => <p key={label}><strong>{t(label)}</strong><br />{t(text)}</p>)}
      </div>
      <details><summary>{t('Các nhóm tác nhân trong Aurelia Grand Saigon')}</summary><p>{otherRoles.join(' · ')}</p></details>
    </>}
    {panel === 'lifeguard' && <>
      <p>{t('Hồ sâu 1,2 m, nước khoảng 28 °C. Hồ mở từ 06:00 đến 21:00.')}</p>
      <p>{t('Quý khách vui lòng dùng thang bên mép hồ để xuống và lên khỏi nước.')}</p>
    </>}
    {panel === 'attendant' && <><button onClick={()=>world.openBill('shop')}>Dịch vụ hồ bơi và Cabana</button><PoolHelp world={world}/></>}
    {panel === 'refreshment' && <><p>{t('Thức uống đã sẵn sàng.')} {t(state.drink?.name ?? '')}</p><button type="button" data-choice="sip" onClick={() => world.sip()}>{t('Thưởng thức')}</button></>}
    {panel === 'pillow' && <><p>{t('Chọn gối êm hoặc gối nâng đỡ để chuẩn bị giường.')}</p><button type="button" onClick={() => world.choosePillow()}>{t('Chọn gối nâng đỡ')}</button></>}
    {panel === 'tea' && <p>{t('Bộ ấm tách sứ và trà cổ thụ Hà Giang được chuẩn bị tại minibar.')}</p>}
    {panel === 'espresso' && <p>{t('Máy espresso đã chuẩn bị một tách cà phê tại minibar.')}</p>}
    {panel === 'concierge' && <p>{t(state.floor === 1 ? 'Lễ tân bên phải thảm đỏ ở T1. Điều hành T2, tiệc cưới T3, phòng nghỉ T4–T7, Gym & Spa T6, Sky Bar T7. Trà chiều và hồ bơi tại RF.' : 'Vui lòng dùng thẻ phòng đã nhận ở Lễ tân. Thang máy đưa quý khách đến đúng tầng trên thẻ.')}</p>}
    {panel === 'security' && <p>{t('Chào quý khách. Khu vực trả khách nằm sát thảm đỏ. Lễ tân ở phía trong đại sảnh.')}</p>}
  </div>;
}

function PoolHelp({ world }: { world: Journey }) {
  const { t } = useLandingLanguage();
  const [response, setResponse] = useState('');
  return <>
    <p>{t('Em có thể mang vật dụng đến ghế nghỉ hoặc cabana.')}</p>
    {['Khăn tắm','Kem chống nắng','Kính bơi','Hỗ trợ cabana','Điều chỉnh ô che'].map((item) =>
      <button key={item} type="button" onClick={() => {
        if (item === 'Điều chỉnh ô che') world.shade();
        else world.askPoolItem(item);
        setResponse(item);
      }}>{t(item)}</button>)}
    {response && <p role="status">{t('Đã ghi nhận yêu cầu')} · {t(response)}</p>}
  </>;
}

