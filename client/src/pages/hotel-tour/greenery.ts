import type {Pieces} from './SetPieces';
import type {Season} from './estate';
// Segmented branches, clustered foliage and ground cover share instance buffers.
export function tree(p:Pieces,x:number,z:number,s:Season,k:number){
 const winter=s==='Đông',seed=x*11+z*43;
 const bark='#6e4a33';
 const palette=s==='Xuân'?['#f5a7b3','#fec3cf','#fff2e1']:s==='Thu'?['#ae3924','#e77927','#efb133']:['#27684b','#428353','#81a64e'];
 const limb=(a:number,y:number,r:number,w:number,h:number,tilt:number)=>{
  p.add('drum',[x+Math.cos(a)*r*k,y*k,z+Math.sin(a)*r*k],[w*k,h*k,w*k],bark,[0,-a,-tilt]);
 };
 limb(0,1.06,0,.23,2.12,.04);
 const pine=winter&&Math.cos(seed)>.05;
 for(let i=0;i<5;i++){
  const a=i*2.4+seed,c=Math.cos(a),d=Math.sin(a);
  limb(a,.19,.22,.105,.67,1.13);
  const y=1.68+i*.19;
  limb(a,y,.35,.102,1.16,.82);
  limb(a+.18,y+.52,.73,.057,.84,.36);
  if(!winter){
   for(let j=0;j<(Math.abs(x)>40||Math.abs(z)>42?1:3);j++){
    const u=a+j*2.1;
    p.add('leaf',[x+(c*.65+.31*Math.cos(u))*k,(y+.49+j*.19)*k,z+(d*.65+.31*Math.sin(u))*k],
     [1.19*k,.92*k,1.02*k],palette[(i+j)%3],[0,u,.24*j]);
   }
   if(s!=='Hạ')p.add('box',[x+c*1.28,.09,z+d*1.15],[.23,.02,.15],palette[i%3],[0,a,0]);
   else p.ball(x+c*.61,.21,z+d*.61,.29,i%2?'#e7b545':'#d05553');
  }else if(pine){
   const r=1.17-i*.16;
   p.add('cone',[x,(1.36+i*.5)*k,z],[r*2*k,1.61*k,r*2*k],'#19523c');
   p.add('cone',[x,(1.57+i*.5)*k,z],[r*1.63*k,1.37*k,r*1.63*k],'#edf5fa');
   for(let j=0;j<2;j++)p.ball(x+Math.cos(a+j*1.25)*r*k,(.62+i*.5)*k,z+Math.sin(a+j*1.25)*r*k,.105*k,'#ffcf62',true);
  }else p.add('leaf',[x+c*.71*k,(y+.88)*k,z+d*.71*k],[.45*k,.16*k,.31*k],'#f5fbff');
 }
}
