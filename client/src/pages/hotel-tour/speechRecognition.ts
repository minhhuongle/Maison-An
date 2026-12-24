export interface Recognition {
  lang:string;interimResults:boolean;continuous:boolean;
  onstart:()=>void;onend:()=>void;onspeechend:()=>void;
  onresult:(e:{results:ArrayLike<{isFinal:boolean;0:{transcript:string}} >})=>void;
  onerror:(e:{error:string})=>void;
  start:()=>void;stop:()=>void;abort:()=>void;
}
const api=window as Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export const STT=api.SpeechRecognition??api.webkitSpeechRecognition;
