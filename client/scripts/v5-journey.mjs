// CDP input only. Read DOM telemetry to wait for the real player, never write scene state.
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function journeyDriver({rpc,ev}){
 const canvas='document.querySelector(".sim-stage canvas")';
 const until=async(test,label)=>{
  for(let i=0;i<450;i++){const value=await test();if(value)return value;await sleep(100);}
  throw Error('Timed out: '+label);
 };
 const state=(key,val)=>until(()=>ev('document.querySelector(".sim-stage").dataset.'+key+'==='+JSON.stringify(val)),key+'='+val);
 const mouse=(type,x,y)=>rpc('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',buttons:type==='mousePressed'?1:0,clickCount:1});
 const clickPoint=async(x,y)=>{
   await mouse('mouseMoved',x,y);await sleep(170);
   await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);
 };
 const click=async selector=>{
   const [x,y]=await until(()=>ev('(()=>{const t=document.querySelector('+JSON.stringify(selector)+');if(!t||t.disabled||!t.getClientRects().length)return;t.scrollIntoView({block:"nearest",behavior:"instant"});const b=t.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return t.contains(document.elementFromPoint(x,y))&&[x,y]})()'),selector);
   await clickPoint(x,y);
 };
 const travel=async dest=>{
   await click('[aria-label="Điểm tương tác"]');await click('[data-target="'+dest+'"]');
   await sleep(260);await state('walking','false');await sleep(460);
 };
 async function ride(floor,mesh){
   await state('staffLift','IDLE');await travel('staff-reader');await click('[data-use=staff-reader]');
   await state('stage','cabin');await state('staffLift','OPEN');
   {
     await sleep(1600);
     if(mesh)await mesh('staff-cabin');
     // Project cabin buttons in the standard forward view after the final step.
     const [cx,cy,h]=await ev('(()=>{const b='+canvas+'.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2,b.height]})()');
     const dz=.12-.22*((floor-1)%2),down=.43-.205*Math.floor((floor-1)/2),pitch=.20;
     const scale=h/(2*Math.tan(33*Math.PI/180)*(.865*Math.cos(pitch)+down*Math.sin(pitch)));
     const x=Math.round(cx+dz*scale),y=Math.round(cy+(down*Math.cos(pitch)-.865*Math.sin(pitch))*scale);
     if(!await ev('document.elementFromPoint('+x+','+y+')==='+canvas))throw Error('Staff button is covered');
     console.log('Staff cabin mesh click',floor,x,y);
     await clickPoint(x,y);
   }
   await state('floor',String([1,6,7,2,3,8,4,5][floor-1]));
   await state('staffLift','IDLE');
 }
 const leaf=async()=>{
   const [x,y]=await until(()=>ev('(()=>{const c='+canvas+',b=c.getBoundingClientRect(),pt=c.dataset.doorLeaf;return pt?JSON.parse(pt).map((v,i)=>Math.round(i?v+b.top:v+b.left)):c.dataset.doorPhase==="CLOSED"&&[b.left+b.width*.58,b.top+b.height*.65]})()'),'target leaf');
   await clickPoint(x,y);
 };
 async function forward(ms){
   const key=type=>rpc('Input.dispatchKeyEvent',{type,key:'w',code:'KeyW',windowsVirtualKeyCode:87});
   await key('keyDown');
   await ev('new Promise(resolve=>{let prev=performance.now(),elapsed=0;function step(t){elapsed+=Math.min(Math.max(t-prev,0),180);prev=t;if(elapsed<'+Number(ms)+')requestAnimationFrame(step);else resolve(true)}requestAnimationFrame(step)})');
   await key('keyUp');
 }
 return {click,clickPoint,state,travel,ride,leaf,forward};
}
export async function enterBoardroom({rpc,ev,snapshot=async()=>{}}){
 const {click,state,travel,ride,leaf,forward}=journeyDriver({rpc,ev});
 await ev('document.querySelector(".sim-stage").scrollIntoView({block:"center",behavior:"instant"})');
 if(await ev('!!document.querySelector("[data-return]")'))await click('[data-return]');
 await travel('doors');await snapshot('bellboy');
 await state('stage','lobby');await state('walking','false');await snapshot('lobby');
 if(process.argv.includes('--all-staff-stops')){
   for(const floor of [3,4,5,6,7,8,1])await ride(floor,name=>snapshot(name+'-'+floor));
 }
 await ride(2,process.argv.includes('--mesh-lift')?snapshot:undefined);await travel('mg-entry');await snapshot('glass');
 await leaf();await state('executiveDoor','true');await sleep(420);
 await forward(805);await state('inside','true');await snapshot('entered');
}
