import {memo} from 'react';
import {SetPieces,type Pieces} from './SetPieces';
import {level} from './building';
import {staffBlock} from './pa01';

const sandstone='#d8ba8a',ivory='#f7e6c9',bronze='#8c6240',slate='#334746';
const [cx,cz,width,depth]=staffBlock;
const west=cx-width/2,back=cz-depth/2;
const roof=level(6).elevation;

function buildWing(p:Pieces){
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>
    p.add('box',[x,y,z],[w,h,d],color);
  // Cover the entire staff slab plus the projecting service-lift landing.
  box(cx,roof-.09,cz,width+.36,.24,depth+.38,ivory);
  box(cx,roof+.045,cz,width+.15,.065,depth+.08,slate);
  box(8.92,roof-.08,-9.31,3.85,.23,8.94,ivory);
  box(8.92,roof+.05,-9.31,3.77,.065,8.86,slate);
  for(const sign of [-1,1]){
    const z=cz+sign*(depth/2+.13),x=cx+sign*(width/2+.11);
    box(cx,roof+.25,z,width+.42,.42,.21,sandstone);
    box(cx,roof+.49,z,width+.48,.07,.28,ivory);
    box(x,roof+.25,cz,.22,.42,depth+.16,sandstone);
    box(x,roof+.49,cz,.28,.07,depth+.13,ivory);
    // Windows are proud of the real perimeter. Keep the connection to the lobby open.
    const span=sign>0?12.8:width;
    const mid=west+span/2;
    box(mid,1.52,z,span,3.07,.21,sandstone);
    box(mid,.32,z+sign*.13,span,.59,.12,bronze);
    box(mid,2.7,z+sign*.16,span,.16,.23,ivory);
    const bays=sign>0?5:12;
    for(let i=0;i<bays;i++){
      const u=west+(i+.5)*span/bays;
      box(u,1.55,z+sign*.13,1.89,1.7,.1,slate);
      box(u,1.55,z+sign*.195,1.69,1.5,.045,i%3?'#73969a':'#f4ce8b');
      box(u,1.55,z+sign*.235,.075,1.54,.07,bronze);
      box(u,2.46,z+sign*.28,2.1,.1,.48,ivory);
      box(u,.76,z+sign*.24,2,.09,.32,ivory);
    }
    const sideDepth=sign<0?depth:5.62;
    box(x,1.52,back+sideDepth/2,.21,3.06,sideDepth,sandstone);
    for(let i=0;i<(sign<0?6:2);i++){
      const v=back+(i+.5)*sideDepth/(sign<0?6:2);
      box(x+sign*.13,1.52,v,.09,1.74,1.77,slate);
      box(x+sign*.19,1.52,v,.055,1.54,1.55,'#829da1');
      box(x+sign*.28,2.44,v,.54,.14,1.97,ivory);
    }
  }
  // Glazed monitors, planted roof borders, vents and service paths.
  box(cx,roof+.095,-12.13,width-.52,.046,1.22,'#b2a186');
  for(const x of [-20,-13,-6,1]){
    box(x,roof+.27,-15.65,5.25,.39,2.87,'#976e48');
    for(let i=0;i<4;i++)box(x+(i-1.5)*1.25,roof+.48,-15.65,1.16,.085,2.59,'#658991');
  }
  for(const x of [-21.6,-18.6,-15.6,-12.6]){
    box(x,roof+.52,-8.17,2.07,.87,1.64,'#bcc0b8');
    for(const k of [-1,1]){
      p.add('drum',[x+k*.47,roof+.98,-8.17],[.77,.08,.77],slate);
      p.add('drum',[x+k*.47,roof+1.04,-8.17],[.24,.07,.24],'#929995');
    }
  }
  for(const x of [-21,-16,-11,-6,-1,4]){
    box(x,roof+.23,-18.43,4.56,.37,.73,bronze);
    for(let i=-2;i<=2;i++)p.add('ball',[x+i*.85,roof+.55,-18.43],[1.28,.79,.83],i%2?'#417659':'#67854e');
  }
  // The eastern receiving entrance leads to the existing loading ramp.
  box(8.91,1.5,-13.68,3.64,3.1,.16,sandstone);
  box(10.68,1.5,-11.78,.19,3.1,3.93,sandstone);
  box(10.68,1.5,-6.49,.19,3.1,3.13,sandstone);
  box(10.74,2.68,-8.95,.36,.67,2.16,bronze);
  box(11.45,2.8,-8.95,2.13,.18,2.78,slate);
}

export const StaffWing=memo(function StaffWing({walkThrough}:{walkThrough:boolean}){
  return <group name="Staff wing">
    <SetPieces name="Staff roof and windows" build={buildWing}/>
    {!walkThrough&&<SetPieces name="Receiving dock" build={dock}/>}
  </group>;
});
function dock(p:Pieces){
  p.add('box',[10.68,1.18,-8.95],[.16,2.36,2.16],'#566360');
  for(let i=0;i<8;i++)p.add('box',[10.79,.15+i*.28,-8.95],[.09,.03,2.12],'#a5a99c');
}
