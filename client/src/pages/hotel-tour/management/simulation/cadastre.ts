import {ROAD_SPLINES,villas} from '../../civicPlan';
import {precincts,civicZ,TRAFFIC_NODES} from '../../transit';
import {cityBlocks,greenBelts} from '../../urbanFootprints';
import {M,random} from './businessHistory';

// Coordinates are in the same unscaled metres as transit, City and the GM survey.
export const site={x:9,z:68,halfWidth:11,hallX:0,walk:8.5,road:12,trees:-10,gate:2.8};
export const promenade=site.z+site.walk;
export const outerPath=140.3;
const titles=[
 {id:'A',min:9,road:8,ask:34*M,unit:900000,zone:'Dịch vụ',legal:'Hợp lệ',alert:''},
 {id:'B',min:10,road:4,ask:22*M,unit:670000,zone:'Chờ duyệt',legal:'Chờ xác minh',alert:'Lấn ranh phía đông'},
 {id:'C',min:11,road:8,ask:94*M,unit:1600000,zone:'Dịch vụ',legal:'Hợp lệ',alert:''},
 {id:'D',min:8,road:3,ask:56*M,unit:700000,zone:'Hành lang xanh',legal:'Tranh chấp',alert:'Tranh chấp lối đi'}
] as const;
export type Bounds={x:number;z:number;w:number;d:number};
export type Parcel=typeof titles[number]&Bounds&{district:number};
const reserves:Bounds[]=[
 // Hotel gardens and the entire administrative parcel, including verge.
 {x:0,z:-1,w:49,d:61},
 {x:site.x,z:site.z,w:2*site.halfWidth,d:35},
 {x:0,z:promenade+3,w:284,d:8},
 ...ROAD_SPLINES.map(([a,b,c,d])=>({x:(a+c)/2,z:(b+d)/2,w:Math.abs(c-a)+7.6,d:Math.abs(d-b)+7.6})),
 ...cityBlocks().map(({x,z,w,d})=>({x,z,w:w*1.08,d:d+1.2})),
 ...villas.map(({x,z})=>({x,z,w:14,d:12})),
 ...Object.values(precincts).map(x=>({x,z:civicZ,w:23,d:16})),
 ...[-1,1].flatMap(side=>[
  {x:side*35,z:43,w:52,d:17},{x:side*45,z:-10,w:30,d:46},
  {x:side*64,z:-4,w:5,d:56},
  {x:side*(TRAFFIC_NODES[0].x-3.55),z:-64,w:4,d:198},
  {x:side*32,z:-10,w:4,d:41},
 ]),
 ...greenBelts.map(z=>({x:0,z,w:271,d:8})),
 {x:0,z:37,w:132,d:4},{x:0,z:-41.25,w:132,d:4}
];
export function overlaps(a:Bounds,b:Bounds,gap=.65){
 return Math.abs(a.x-b.x)<(a.w+b.w)/2+gap && Math.abs(a.z-b.z)<(a.d+b.d)/2+gap;
}
export function fits(p:Parcel,others:readonly Parcel[]){
 // Include end posts and the status sign, which sits behind the back rail.
 const envelope={x:p.x,z:p.z-.2,w:p.w+.24,d:p.d+.64};
 return Math.abs(p.x)+p.w/2<outerPath-.65&&p.z>=-100&&p.z<=66&&
  !reserves.some(b=>overlaps(envelope,b))&&
  !others.some(b=>b.district===p.district||overlaps(envelope,b,24));
}
export function slots(district:number){
 const side=district%2===0?-1:1;
 const choices=district<2?[[133.6,-67],[133.6,-97],[133.6,-12],[134,-66],[134,-95]]:
  [[39,21],[36,63],[52,64],[76,65],[99,63]];
 return choices.map(([x,z])=>({x:x*side,z,district}));
}
export function layout(seed=314159,day=0,retained:readonly Parcel[]=[]){
 const placed=[...retained];
 const available=[0,1,2,3].filter(k=>!retained.some(p=>p.district===k));
 return titles.map((title,i)=>{
  const fixed=retained.find(p=>p.id===title.id);
  if(fixed)return fixed;
  const pick=(key:number,n:number)=>Math.floor(random(seed,day,900+4*i+key)*n);
  const district=available.splice(pick(0,available.length),1)[0];
  const candidates=slots(district),offset=pick(1,candidates.length),start=pick(2,15);
  for(let j=0;j<candidates.length;j++){
   const slot=candidates[(offset+j)%candidates.length];
   for(let k=0;k<15;k++){
    const index=(start+k)%15;
    const plot={...title,...slot,w:title.min+index%3,d:10+Math.floor(index/3)};
    if(fits(plot,placed)){placed.push(plot);return plot}
   }
  }
  throw Error('Không còn khoảng lùi an toàn cho lô '+title.id);
 });
}

export function approach(p:Parcel){
 // Reach the only gate via the promenade, the inner pavement or the outer ring.
 const side=Math.sign(p.x);
 if(p.z<0)return [{x:side*outerPath,z:promenade},{x:side*outerPath,z:p.z+8.5},{x:p.x,z:p.z+8.5}];
 if(p.z<30)return [{x:-4,z:promenade},{x:-4,z:29.55},{x:p.x,z:29.55}];
 return [{x:p.x,z:promenade}];
}

export function boundary({w,d}:Parcel){
 const side=w/2,back=d/2,gate=site.gate/2;
 // One polyline from jamb to jamb, with exactly one opening on the pavement.
 return [[-gate,back],[-side,back],[-side,-back],[side,-back],[side,back],[gate,back]];
}
export const signs={
 vacant:'CHƯA CÓ CHỦ',sale:'ĐANG BÁN',review:'ĐANG THẨM ĐỊNH',
 owned:'ĐÃ ĐẦU TƯ / MỞ RỘNG',hold:'TẠM DỪNG / CHỜ QUY HOẠCH'
} as const;
export type Status=keyof typeof signs;
