import {fmt,stamp,type Book} from '../../commerce/ledger';
import {totals} from '../../commerce/settlement';

export function emailIntent(text:string){
  const words=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(!/\b(?:e-?mail|mail|thu dien tu)\b|@/.test(words))return;
  if(/\bnhac\b/.test(words))return 'reminder';
  if(/\bbao cao\b/.test(words))return 'report';
}

export const emailPattern=/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
export function localTime(date:Date){
  return new Date(date.getTime()-60000*date.getTimezoneOffset()).toISOString().slice(0,16);
}

// Explicitly use wall-clock time. No simulated minutes are converted into send dates.
export function suggestedTime(text:string,now=new Date()){
  const raw=text.replace(emailPattern,'').toLowerCase();
  const delay=raw.match(/sau\s+(\d{1,4})\s*(phút|giờ)/);
  if(delay)return localTime(new Date(now.getTime()+Number(delay[1])*(delay[2]==='giờ'?3600000:60000)));
  const clock=raw.match(/\b([01]?\d|2[0-3])\s*(?:h|giờ|:)\s*([0-5]\d)?/);
  if(!clock)return '';
  const date=new Date(now);
  if(/mai\b/.test(raw))date.setDate(date.getDate()+1);
  const explicit=raw.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if(explicit){
    date.setFullYear(+explicit[3],+explicit[2]-1,+explicit[1]);
    if(date.getDate()!==+explicit[1]||date.getMonth()+1!==+explicit[2])return '';
  }
  date.setHours(+clock[1],+(clock[2]||0),0,0);
  return localTime(date);
}

export function reportText(book:Book){
  const t=totals(book);
  return ['Aurelia Grand Saigon · Dữ liệu minh họa', 'Chốt số liệu lúc '+stamp(book.now),
    'Công suất phòng: '+t.occupancy,'Nhận phòng: '+t.arrivals+' · Trả phòng: '+t.departures,
    'Doanh thu phòng: '+fmt(t.room)+' VNĐ','Doanh thu dịch vụ: '+fmt(t.services)+' VNĐ',
    'Tổng doanh thu: '+fmt(t.income)+' VNĐ','Thu ròng: '+fmt(t.received)+' VNĐ',
    'Hồ sơ còn mở: '+t.open].join('\n');
}
export function calendar(id:string,body:string,due:number){
  const utc=(t:number)=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const text=body.replace(/\\/g,'\\\\').replace(/[\r\n]+/g,'\\n').replace(/[,;]/g,c=>'\\'+c);
  const encoder=new TextEncoder();
  function fold(line:string){
    let bytes=0,output='';
    for(const c of line){
      const length=encoder.encode(c).length;
      if(bytes+length>75){output+='\r\n ';bytes=1;}
      output+=c;bytes+=length;
    }
    return output;
  }
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Maison An//Reminders//VI','BEGIN:VEVENT',
    'UID:'+id+'@maison-an.local','DTSTAMP:'+utc(Date.now()),'DTSTART:'+utc(due),'DURATION:PT15M',
    'SUMMARY:Aurelia Grand Saigon · '+text.slice(0,64).replace(/\\+$/,''),'DESCRIPTION:'+text,'BEGIN:VALARM',
    'TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+text,'END:VALARM','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
