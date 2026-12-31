import type { Season } from './estate';
import {approach, promenade, site, type Parcel} from './management/simulation/cadastre';

export const CELLS=16;
const clamp=(v:number)=>Math.max(0,Math.min(v,1));
function pulse(t:number,start:number,end:number){
  const u=clamp(Math.min(t-start,end-t)/1.6);
  return u*u*(3-2*u);
}

// Short, unobstructed maintenance lanes in the pedestrian network. The end
// includes the tool's reach; the operator stops short of the collection bay.
function lane(id:string,x:number,z:number,endX:number,endZ:number,y=.096){
  const length=Math.hypot(endX-x,endZ-z);
  return {id,x,z,y,endX,endZ,length,dx:(endX-x)/length,dz:(endZ-z)/length,
    cells:new Float32Array(CELLS),distance:0,returning:false,working:false,
    trim:0,pruned:0,load:0,pile:0,cleared:0,watered:0};
}
export type Lane=ReturnType<typeof lane>;
function routes(s:Season,plots:Parcel[]){
  // Opposite passes meet at a single leaf trap clear of the drop-off lane.
  if(s==='Thu')return [lane('court',-12.9,15.15,-5.9,15.15),lane('east',-3.94,15.15,-5.9,15.15)];
  if(s==='Xuân')return [-1,1].map(k=>lane(k<0?'court':'east',k*10,15.4,k*4.34,15.4));
  if(s==='Hạ')return [-1,1].map(k=>lane(k<0?'court':'east',k*4.4,8.07,k*(k<0?8.66:11.85),8.07));
  return [
    lane('court',-12.9,15.15,-4.9,15.15),
    lane('entry',2,9.6,2,16.5),
    lane('walk',15.26,4,15.26,11.9),
    lane('office',site.x-10,promenade,site.x-2,promenade,.095),
    ...plots.map(p=>{
      const {x,z}=approach(p).at(-1)!;
      return lane(p.id,x,z,x,p.z+p.d/2+.06,.093);
    })
  ];
}

export class WeatherDirector {
  season:Season='Hạ';
  seconds=0;
  snow=0;
  cover=0;
  gust=0;
  spin=0;
  windX=0;
  windZ=0;
  sunlight=0;
  onDuty=false;
  lanes:Lane[]=[];
  private layout?:Parcel[];
  private minute?:number;

  reset(season=this.season){
    this.season=season;
    this.seconds=this.snow=this.cover=this.spin=this.gust=this.windX=this.windZ=this.sunlight=0;
    this.onDuty=false;
    this.lanes=[];
    this.layout=this.minute=undefined;
  }
  change(s:Season){
    if(s===this.season)return;
    const remaining=this.cover;
    this.reset(s);
    this.cover=remaining; // Only the thin surface film survives for the thaw.
  }
  step(delta:number,rate:number,minute:number,plots:Parcel[]){
    if(!Number.isFinite(delta+rate+minute))return;
    const local=((minute%1440)+1440)%1440;
    if(this.minute!==undefined&&local<this.minute-1)this.reset();
    if(!this.layout||this.layout!==plots&&this.season==='Đông'){
      this.layout=plots;
      this.lanes=routes(this.season,plots);
    }
    this.minute=local;
    this.onDuty=local>=480&&local<1080;
    const dt=Math.min(.18,Math.max(0,delta))*Math.max(0,rate);
    const t=this.seconds+=dt;
    const winter=this.season==='Đông', summer=this.season==='Hạ', spring=this.season==='Xuân';
    const phase=(t+3)%42;
    this.snow=winter?pulse(phase,0,16)+.52*pulse(phase,21,35):0;
    this.cover=clamp(this.cover+dt*(winter?this.snow*.11-.009:-.16));
    this.sunlight=summer?clamp(Math.sin((local-330)*Math.PI/780))* (.95+.05*Math.cos(t*.54)):0;
    this.gust=this.season==='Thu'?pulse(t%13,1,6)+.65*pulse((t+4)%19,9,14):0;
    const force=(spring?.27:.53)+this.gust*2.3;
    this.spin+=dt*(1.1+this.gust*.68);
    this.windX+=dt*force*Math.cos(t*.32+Math.sin(t*.84));
    this.windZ+=dt*force*Math.sin(t*.47);
    for(const r of this.lanes){
      for(let i=0;i<CELLS;i++){
        const build=winter?this.snow*.12-.01:summer?-.047:spring?.074:.04+this.gust*.23;
        r.cells[i]=clamp(r.cells[i]+build*dt);
      }
      if(!this.onDuty){
        r.working=false;
        r.trim=0;
        r.distance=local>=1081||local<480?0:Math.max(0,r.distance-dt*Math.max(2.4,r.distance/Math.max(.05,2*(1081-local))));
        r.returning=r.distance>0;
        continue;
      }
      if(!dt)continue;
      if(r.returning){
        r.working=false;
        r.distance=Math.max(0,r.distance-dt*1.52);
        r.returning=r.distance>0;
        continue;
      }
      r.working=true;
      if(r.trim>0){
        r.trim=Math.max(0,r.trim-dt);
        if(!r.trim){r.pruned++;r.returning=true;}
        continue;
      }
      r.distance=Math.min(r.length-.83,r.distance+dt*(summer?.78:1.04));
      // Sweep the footprint of the blade/nozzle, not the whole sidewalk.
      const front=r.distance+.68;
      for(let i=0;i<CELLS;i++){
        const offset=(i+.5)*r.length/CELLS-front;
        if(offset<-.85||offset>.26)continue;
        const amount=Math.min(summer?1-r.cells[i]:r.cells[i],dt*2.7);
        if(summer){r.cells[i]+=amount;r.watered+=amount;}
        else{
          r.cells[i]-=amount;r.cleared+=amount;
          r.load=Math.min(1,r.load+amount/CELLS);
        }
      }
      if(r.distance>=r.length-.83){
        r.pile=Math.min(1,r.pile+r.load);r.load=0;
        if(spring)r.trim=2.6;
        else r.returning=true;
      }
    }
  }
}
