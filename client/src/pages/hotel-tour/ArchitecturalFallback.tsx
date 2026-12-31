import {FLOOR_CONFIG,BUILDING_WIDTH} from './building';
export function ArchitecturalFallback({winter}:{winter:boolean}){
 const ivory='#f6e2ba',navy='#143138',gold='#c49854';
 return <svg className="sim-poster" width="100%" height="100%" viewBox="0 0 980 630" role="img" aria-label="Aurelia Grand Saigon · 7 tầng và sân thượng RF">
  <defs>
   <linearGradient id="ma-dusk" x2="0" y2="1"><stop stopColor="#45617a"/><stop offset="1" stopColor="#f8d59e"/></linearGradient>
   <pattern id="ma-balcony" width="39" height="42" patternUnits="userSpaceOnUse"><rect width="39" height="42" fill={ivory}/><rect x="6" y="5" width="27" height="32" rx="5" fill={navy}/><path stroke={gold} strokeWidth="2" d="M19 5v32M3 26h33M3 34h33"/></pattern>
  </defs>
  <rect width="980" height="630" fill="url(#ma-dusk)"/>
  {Array.from({length:20},(_,i)=><rect key={i} x={i*50} y={220+i*79%160} width="49" height="270" fill="#435964" opacity=".48"/>)}
  <path fill={winter?'#e0e6eb':'#627d56'} d="M0 456h980v174H0z"/>
  <g transform={'translate(490 0) scale('+BUILDING_WIDTH/35.64+' 1)'}>
  {FLOOR_CONFIG.slice(0,7).map((f,i)=><g key={f.id} data-level={f.label} transform={'translate(0 '+(420-i*42)+')'}>
    <rect x="-273" width="546" height="42" fill="url(#ma-balcony)"/><path d="M-281 1H281" stroke={gold} strokeWidth="5"/>
    <path d="M273 0l83 -34v42l-83 34Z" fill="#84644b" stroke={gold}/>
  </g>)}
  <path fill={ivory} d="M-276 168l84 -57H352l-79 57Z"/><path fill={winter?'#29565c':'#3dbfc4'} d="M-215 156l54 -36H49L-3 156Z"/>
  <g fill={navy}><rect x="-161" y="73" width="320" height="40" rx="15"/><rect x="-61" y="411" width="122" height="54"/></g>
  <text x="0" y="101" textAnchor="middle" fill={ivory} fontSize="19" letterSpacing="1.4">AURELIA GRAND SAIGON</text>
  <text x="71" y="144" fill={navy}>RF · {winter?'Hồ bơi phủ bạt':'Hồ bơi vô cực'}</text>
  </g>
  <path fill="none" stroke="#a99981" strokeWidth="62" d="M114 650V557Q114 500 206 500H777Q861 500 861 575V650"/>
  <path fill="#882934" d="M448 454H532L575 500H405Z"/>
  <path fill="#45747c" stroke={gold} strokeWidth="6" d="M363 443Q490 363 617 443v12H363Z"/>
  <ellipse cx="490" cy="575" rx="171" ry="41" fill={navy}/><ellipse cx="490" cy="571" rx="65" ry="24" fill="#8ec6cb"/>
  <path fill={ivory} d="M137 535h75v68h-75Z"/><path stroke={gold} strokeWidth="6" fill={navy} d="M128 535Q172 488 221 535ZM148 546h53v38h-53Z"/>
  <path stroke="#ae4231" strokeWidth="6" d="M137 580H68"/>
 </svg>
}
