import {isRfOpen} from './hotelHours';
import {level} from './building';
import {landScale} from './civicPlan';
import {Custody,dayLength} from './custody';
import {mod,precincts,civicZ,terminals,lanes,vehicleAt} from './transit';
import {type BinRoute,binRoute,sanitationAt,sanitationWorkers,plantPosts,nightShift} from './sanitation';

export const sources=['airport','marina','coach','rail'] as const;
export type Source=typeof sources[number];
export type Destination='hospital'|'market'|'police'|'land'|'rooftop';
type Place=Source|Destination|'roads'|'panorama'|'plant';
const roof=level(5).elevation;
const platforms={...terminals,rail:{x:75,z:-159.8,yaw:0}};
export const anchorFrame=(place:Place)=>{
  if(place in platforms){
    const p=platforms[place as Source];
    return {x:p.x-11.89*Math.sin(p.yaw),z:p.z-11.89*Math.cos(p.yaw),yaw:p.yaw,k:1};
  }
  if(place==='hospital'||place==='market'||place==='police')
    return {x:precincts[place],z:civicZ,yaw:Math.PI,k:landScale(place)};
  return {x:place==='land'?9:0,z:place==='land'?68:0,yaw:0,k:1};
};

// Each segment is a pair of service stations in local plan metres, leaving
// the public aisle, escalators, approach to the lift and cell door clear.
type Segment=[number,number,number,number,number];
export const beats:Record<Place,Segment[]>={
  airport:[[-11,3.12,-4,3.12,.13],[4,-.66,7,-.66,.13],[-10,-1.3,-4,-1.3,4.87]],
  coach:[[-12,1.64,-8.6,1.64,.14],[-7,1.64,-3.6,1.64,.14],[4.6,2.99,9.7,2.99,.14]],
  marina:[[-7,-1.05,-3,-1.05,.15],[3,-1.05,7,-1.05,.15],[2.8,2.99,7.7,2.99,4.45]],
  rail:[[-12,3.47,-7,3.47,1.05],[-5,3.47,-2.13,3.47,1.05],[-11,-1.73,-5,-1.73,5.43]],
  hospital:[[-6,1.61,-3.65,1.61,.13],[3.16,1.61,5.75,1.61,.13],[3,-1.68,5,-1.68,.13]],
  police:[[-5.35,1.45,-3,1.45,.13],[3,1.45,5.74,1.45,.13],[-4.1,-2.52,1.73,-2.52,4.34]],
  market:[[-5.8,1.61,-3,1.61,.13],[3.1,2,6.25,2,.13],[2,-2.46,6.44,-2.46,.13]],
  land:[[-1.69,.1,1.69,.1,.46],[-1.24,-1.45,1.94,-1.45,4.11],[.55,-1.47,4.08,-1.47,7.76]],
  panorama:[[-2,8.47,-2,11,.084],[2.16,8.47,2.16,11,.084],[-1.72,3.8,1.72,3.8,.06]],
  rooftop:[[-10.98,6.3,-10.98,10.5,roof],[10.98,6.3,10.98,10.5,roof],[-1.22,12.06,1.22,12.06,roof]],
  roads:[[-50,30.22,-40,30.22,.03],[47,30.22,56,30.22,.03],[-19,36.04,-6,36.04,.03]],
  plant:plantPosts.map(({from,to,z})=>[from,z,to,z,.13])
};

export type Sprite={
  place:Place;x:number;z:number;y:number;yaw:number;walking:boolean;action:string;id:number;
};
function sprite(place:Place,id:number):Sprite{
  return {place,id,x:0,z:0,y:0,yaw:0,walking:false,action:'duty'};
}
export function placeActor(a:Sprite,place:Place,x:number,z:number,y:number,angle:number){
  const f=frames[place],c=Math.cos(f.yaw),s=Math.sin(f.yaw);
  a.place=place;a.x=f.x+f.k*(x*c+z*s);a.z=f.z+f.k*(z*c-x*s);a.y=y;a.yaw=f.yaw+angle;
}
const places=Object.keys(beats) as Place[];
const frames=Object.fromEntries(places.map(p=>[p,anchorFrame(p)])) as Record<Place,ReturnType<typeof anchorFrame>>;
function patrol(a:Sprite,seconds:number,route:Segment,receiving:boolean){
  const [x,z,u,v,y]=route;
  const duration=Math.hypot(u-x,v-z)/(a.place==='plant'?.79:1.06);
  const leg=duration+1.35;
  const t=mod(seconds+a.id*1.74,2*leg);
  const reverse=t>=leg,progress=Math.min(1,(t%leg)/duration);
  const f=reverse?1-progress:progress;
  a.walking=progress<1;
  const post=a.place==='plant'?plantPosts[beats.plant.indexOf(route)]:undefined;
  a.action=post?.duty==='weigh'&&receiving?'receive':
    a.walking?'patrol':post?(reverse?'inspect':post.duty):'serve';
  placeActor(a,a.place,x+(u-x)*f,z+(v-z)*f,y,a.walking?Math.atan2(u-x,v-z)+(reverse?Math.PI:0):0);
  if(a.action==='receive'){a.walking=false;a.yaw=Math.PI;}
}

const weights:Destination[]=['market','hospital','rooftop','land','market','rooftop','police','hospital','market','land','rooftop'];
const platformStop={airport:5,coach:10,marina:15,rail:10+75/lanes[0].stride};
export type Passenger=Sprite&{from:Source;to:Destination;phase:'platform'|'ride'|'visit'|'custody';ticket:number;car:number;slot:number};
const rider=(id:number):Passenger=>({...sprite('rail',id),from:'rail',to:'market',phase:'platform',ticket:-1,car:0,slot:-1});
const fillOrder:Record<Destination,number>={market:0,hospital:0,land:0,police:0,rooftop:0};
const mix=(x:number,y:number,t:number)=>x+(y-x)*t;
const clamp=(v:number)=>Math.min(1,Math.max(v,0));

// A reserved seat on a ring vehicle, followed by a local pedestrian leg.
// Stagger each cohort. Provide a side queue instead of stacking at a counter.
function routeVisitor(a:Passenger,minute:number,slots:typeof fillOrder,rfOpen:boolean){
  const duration=40,start=minute+a.id*2.5,cycle=Math.floor(start/duration);
  const t=mod(start,duration);
  const prior=a.ticket;
  const from=a.from=sources[mod(cycle+a.id,4)];
  const destination=weights[mod(cycle*5+a.id,weights.length)];
  const to=destination==='rooftop'&&!rfOpen?'land':destination;
  if(a.to!==to)a.slot=-1;
  a.to=to;
  const ready=cycle*duration-a.id*2.5+6;
  const stop=platformStop[from],target=to in precincts?precincts[to as keyof typeof precincts]:to==='land'?9:0;
  // Cars are one schedule minute apart. Board the next crossing, never
  // round to a taxi that has already passed the platform.
  const wait=mod(stop-ready,1),board=6+wait;
  const arrive=board+mod(20-stop-target/lanes[0].stride,20);
  a.ticket=cycle*16+a.id;
  const side=a.id%2?-1:1;
  a.walking=true;
  if(t<board){
    a.phase='platform';a.walking=t<6;a.action=a.walking?'boarding':'waiting';
    const walk=Math.min(t,6);
    placeActor(a,from,side*1.14,from==='rail'?3.32+walk*.38:1+walk*.67,from==='rail'?1.05:.15,0);
  }else if(t<arrive){
    a.phase='ride';a.action='transfer';a.walking=false;
    a.car=mod(Math.floor(stop-ready),20);
    const p=vehicleAt(minute,a.car);
    placeActor(a,'roads',p.x,p.z,.57,p.yaw);
  }else{
    // Hold a lane for the entire visit, including the return journey.
    if(a.phase!=='visit'||a.ticket!==prior||a.slot<0){
      a.slot=0;
      while(slots[to]&(1<<a.slot))a.slot++;
    }
    a.phase='visit';
    const slot=a.slot,elapsed=t-arrive;
    slots[to]|=1<<slot;
    const leg=Math.min(elapsed,duration-t);
    const u=clamp(leg/4);
    a.walking=u<1;
    a.action=a.walking?(elapsed<duration-t?'arrive':'exit'):'visit';
    const face=elapsed<duration-t?Math.PI:0;
    const lane=slot%2===0?1:-1;
    if(to==='rooftop'){
      // The hotel lift transfers the group to RF; the deck promenade
      // stays outside the water, rail, ladders and furniture.
      const column=Math.floor(slot/2);
      const x=column===0?mix(9.75,6.4,u):mix(5.52,2.15,u);
      placeActor(a,to,lane*x,12.06,roof,a.walking?(face?-.5:.5)*Math.PI*lane:Math.PI);
    }else if(to==='land'){
      placeActor(a,to,lane*(.46+.92*Math.floor(slot/2)),mix(6.68,2.83+Math.floor(slot/2)*.93,u),Math.min(.46,.21+u*.81),face);
    }else if(to==='police'){
      placeActor(a,to,mix(lane*1.15,lane*3.83,u),7.07+Math.floor(slot/2)*.95,.13,face+Math.PI*.5);
    }else{
      const x=lane*(.36+.72*Math.floor(slot/2));
      const shopping=to==='market'&&slot===0;
      const z=shopping?mix(6.48,-1.67,clamp(leg/6)):mix(6.48,1.85+Math.floor(slot/2)*.92,u);
      a.walking=shopping?leg<6:a.walking;
      placeActor(a,to,x,z,.15,face);
    }
  }
}

export class CityLife {
  readonly custody=new Custody();
  readonly staff: (Sprite&{route:Segment})[]=[];
  readonly visitors:Passenger[]=[];
  readonly taxiLoads=new Uint8Array(20);
  trafficMinute=0;
  readonly bins:BinRoute[]=[];
  readonly visits={...fillOrder};
  readonly origins={airport:0,marina:0,coach:0,rail:0};
  private slots={...fillOrder};
  private session?:string;
  private since=0;
  seconds=0;
  private weighTime=0;
  minute=0;
  shift=false;
  get plantOperators(){return this.staff.filter(a=>a.place==='plant');}
  get sanitationWorkers(){return this.bins.length;}
  // GPU recovery rebuilds the roster from the calendar, never from old
  // Three objects. Keep only the start day, so overnight sentences survive.
  releaseScene(){
    const session=this.session,first=this.since;
    this.reset();
    this.session=session;this.since=first;
  }
  reset(){
    this.custody.reset();this.bins.length=this.staff.length=this.visitors.length=0;
    this.session=undefined;this.taxiLoads.fill(0);this.trafficMinute=0;
    this.seconds=this.weighTime=this.minute=this.since=0;this.shift=false;
    Object.assign(this.visits,fillOrder);
    for(const s of sources)this.origins[s]=0;
  }
  step(delta:number,speed:number,at:number,session:string,day:number,clock:boolean){
    if(!Number.isFinite(delta+speed+at+day))return;
    if(this.session!==session){
      this.reset();this.session=session;this.since=day;
    }
    if(!this.staff.length){
      for(const place of places)for(const route of beats[place])this.staff.push({...sprite(place,this.staff.length),route});
      for(let i=0;i<16;i++)this.visitors.push(rider(i));
      for(let i=0;i<sanitationWorkers;i++)this.bins.push(binRoute(i));
    }
    const elapsed=Math.min(.18,Math.max(0,delta))*Math.max(0,speed);
    this.seconds+=elapsed;
    const seek=Math.abs(day*dayLength+at-this.minute)>1.1;
    this.minute=day*dayLength+at;
    this.custody.sync(session,this.since,this.minute);
    this.shift=nightShift(at);
    // Fixed lighting previews have no calendar: animate a round only in night presets.
    const round=!clock&&this.shift?1320+mod(at-1320+this.seconds*.5,160):this.minute;
    for(const r of this.bins)sanitationAt(r,round);
    const receiving=this.bins.some(r=>r.load==='DUMPING');
    if(!receiving)this.weighTime+=elapsed;
    for(const a of this.staff)patrol(a,a.route===beats.plant[0]?this.weighTime:this.seconds,a.route,receiving);
    this.trafficMinute=this.minute+(clock?0:(at===480?14:0)+this.seconds*.5);
    this.taxiLoads.fill(0);
    Object.assign(this.slots,fillOrder);
    for(const a of this.visitors){
      if(seek)a.slot=-1;
      else if(a.phase==='visit')this.slots[a.to]|=1<<a.slot;
    }
    for(const a of this.visitors){
      if(this.custody.cases.has(a.id)||this.custody.leaving(a.id,this.minute)){a.phase='custody';continue;}
      const last=a.phase,id=a.ticket;
      routeVisitor(a,this.trafficMinute,this.slots,isRfOpen(this.minute));
      if(a.phase==='ride')this.taxiLoads[a.car]++;
      if(a.phase==='visit'&&(last!=='visit'||id!==a.ticket)){
        this.visits[a.to]++;this.origins[a.from]++;
      }
    }
  }
}
