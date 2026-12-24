import type {Visit} from './arrivals';
import {rooms,tickets} from './ledger';

type Voice=Pick<SpeechSynthesisVoice,'lang'|'name'|'localService'>;
const vietnamese=(voice:Voice)=>/^vi([-_]|$)/i.test(voice.lang);

export function guestVoice<T extends Voice>(voices:readonly T[]):T|undefined{
 let best:T|undefined,rank=-1;
 for(const voice of voices){
  if(!/^(vi|en)([-_]|$)/i.test(voice.lang))continue;
  const score=Number(vietnamese(voice))*8+Number(/natural|neural/i.test(voice.name))*4+
   Number(voice.localService)*2+Number(/^(vi-VN|en-US)$/i.test(voice.lang));
  if(score>rank){rank=score;best=voice;}
 }
 return best;
}

const price=(amount:number)=>amount.toLocaleString('en-US')+' Vietnamese dong';
// Keep the Vietnamese captions and journal untouched, including visits saved before voice fallback.
export function guestNarration(v:Visit,voice:Voice):string|undefined{
 if(vietnamese(voice))return v.line.replace(/ · /g,', ').replace(/(\d+) đ(?=[.,!? ]|$)/g,'$1 đồng');
 const {room,slot}=v;
 switch(v.phase){
  case 'welcome':return 'Welcome to Aurelia Grand Saigon!';
  case 'farewell':return 'Thank you for visiting. See you again!';
  case 'enter':return slot?"Hello, I'd like to have afternoon tea.":
   "Hello, I'd like a room for "+(v.people===1?'one guest.':v.people+' guests.');
  case 'consult':return 'Welcome, '+v.name+'! Let me check '+(slot?'table':'room')+' availability for you.';
  case 'offer':{
   if(slot)return 'Afternoon tea is available at '+slot+', for '+price(tickets.tea)+' per person.';
   const r=rooms.find(item=>item.roomId===room);
   if(!r)return;
   return 'May I suggest '+(r.grade==='Suite'?'suite':r.grade+' room')+' '+room+', for '+price(r.price)+'?';
  }
  case 'return':return v.actor==='Lễ tân'?'Welcome back!':"I'll take room "+room+'. Thank you!';
  case 'waitLift':return 'Here is your key card for room '+room+'. The elevators are just ahead.';
  case 'escort':return v.solo?'Thank you, I can find room '+room+' myself.':"I'll take your luggage to room "+room+'. Please follow me.';
  case 'ride':return v.solo?'Floor '+room?.[0]+', please.':'The tea lounge and pool are on the rooftop.';
  case 'hall':return 'Room '+room+' is just ahead.';
  case 'deliver':return v.solo?'This is my room, '+room+'.':'Your luggage is in room '+room+'. Enjoy your stay!';
  case 'stay':return v.solo?'What a lovely room!':'Thank you. What a lovely room!';
  case 'outHall':return "I'm heading to the lobby to check out.";
  case 'down':return 'First floor, please.';
  case 'checkout':return 'May I have your key card? Let me check your bill.';
  case 'verify':return 'Housekeeping, please check room '+room+' for departure.';
  case 'release':return "I've checked the bill for room "+room+". You've already paid in full.";
  case 'teaWalk':return 'Your rooftop table is reserved for '+slot+'. Your booking code is '+v.line.split(' · ')[0]+'.';
  case 'teaServe':return "Please have a seat. I'll bring your tea and pastries shortly.";
  case 'teaSit':return 'Your tea is ready. Enjoy!';
  case 'teaReturn':return 'Thank you, the tea was delicious. See you again!';
  case 'exit':
   if(v.actor===v.name)return 'See you again!';
   if(v.line.startsWith('Đã tất toán'))return 'Room '+room+' is all settled. Thank you for staying with us!';
   if(v.line.startsWith('Đã quá ngày'))return 'The check-in date has passed. Please review booking '+v.line.split(' ').at(-1);
   if(v.line.startsWith('Vé'))return 'Your pass has expired. Please check with reception.';
   return "I'm sorry, we have no availability. We hope to welcome you another time.";
 }
}
