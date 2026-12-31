import {neighbours} from './festival';

// Keep the meshes and the cadastral setbacks on the same city plan.
export function cityBlocks(){
 const blocks=neighbours().map(home=>({...home,close:true}));
 for(let i=0;i<30;i++)for(const side of [-1,1]){
  blocks.push({x:side*(16+i%10*12),z:-128+Math.floor(i/10)*31,seed:i+7,close:false});
  blocks.push({x:side*(75+i%5*12),z:-24+Math.floor(i/5)*9,seed:i+11,close:true});
 }
 return blocks.map(b=>({...b,w:(b.close?3.6:2.1)+b.seed%8*.42,d:2.3+b.seed%5*.55}));
}

export const greenBelts=[-53,-81,-114,-142];
