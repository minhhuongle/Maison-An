// The export and the WebGL fallback share the same deterministic six-second timeline.
type Pen = CanvasRenderingContext2D;
const tau=Math.PI*2, gold='#F59E0B', cream='#FFF4D9', brass='#FFDA8C';
function gradient(g:Pen,y:number,h:number,...colors:string[]){
 const ramp=g.createLinearGradient(0,y,0,y+h);
 colors.forEach((c,i)=>ramp.addColorStop(i/(colors.length-1),c));
 return ramp;
}
function glow(g:Pen,x:number,y:number,r:number,color:string){
 const light=g.createRadialGradient(x,y,0,x,y,r);
 light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00');
 g.fillStyle=light;g.fillRect(x-r,y-r,2*r,2*r);
}
function path(g:Pen,ink:string,w:number,...xy:number[]){
 g.beginPath();g.moveTo(xy[0],xy[1]);
 for(let i=2;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);
 if(!w){g.fillStyle=ink;g.fill();return}
 g.strokeStyle=ink;g.lineWidth=w;g.stroke();
}
function disc(g:Pen,x:number,y:number,r:number,ink:string,w=0){
 g.beginPath();g.arc(x,y,r,0,tau);
 if(w){g.lineWidth=w;g.strokeStyle=ink;g.stroke()}else{g.fillStyle=ink;g.fill()}
}
function star(g:Pen,x:number,y:number,r:number,color=cream){
 const a=r*.21;
 path(g,color,0,x,y-r*1.4,x+a,y-a,x+r,y,x+a,y+a,x,y+r*1.4,x-a,y+a,x-r,y,x-a,y-a);
}
function title(g:Pen,str:string,y:number,size:number,paint:string|CanvasGradient,max=875,sans=false){
 g.font=sans?'bold '+size+'px Arial, sans-serif':'bold '+size+'px "Times New Roman", Georgia, serif';
 g.textAlign='center';g.fillStyle=paint;
 g.fillText(str,480,y,max);
}
function wings(g:Pen,y:number,offset:number){
 for(const s of [-1,1]){
  const x=480+offset*s;
  star(g,x,y,6,brass);
  path(g,brass,2,x+10*s,y,x+94*s,y);
  path(g,gold,1,x+13*s,y+6,x+68*s,y+6);
 }
}
function opening(g:Pen,t:number){
 g.fillStyle='#0F172A';g.fillRect(0,0,960,540);
 glow(g,480,205,420,'#2563EB75');
 for(const side of [-1,1]){
  g.save();g.translate(side<0?0:960,0);g.scale(-side,1);
  for(let i=0;i<13;i++){
   path(g,'#2563EB71',1.6,22+i*12,513,22+i*12,164-i*9,220+i*12,18);
   path(g,'#F59E0B44',1,21,454-i*12,170+i*10,522);
  }
  g.restore();
 }
 const y=145+3*Math.sin(t*2);
 for(let i=-17;i<=17;i++){
  const a=i*.09;
  path(g,'#FAD07D',1.6,480+Math.sin(a)*54,y-Math.cos(a)*54,480+Math.sin(a)*86,y-Math.cos(a)*86);
 }
 disc(g,480,y,70,'#F9D586',2);
 disc(g,480,y,60,'#101F40');
 disc(g,480,y,57,'#F6B948',1);
 title(g,'A',y+26,82,brass);
 star(g,480,y-79,11);wings(g,y,104);
 const gleam=1400*t/2-210;
 glow(g,gleam,290,190,'#2563EB77');
 const text=g.createLinearGradient(gleam-235,0,gleam+235,0);
 ['#FFD387','#FFEBC3','#FFFFFF','#FFEBC3','#FFD387'].forEach((c,i)=>text.addColorStop(i/4,c));
 title(g,'AURELIA GRAND SAIGON',311,70,text,865);
 star(g,gleam,258,11);
 for(let i=-2;i<=2;i++)star(g,480+i*33,360,10,brass);
 title(g,'Biểu tượng Nghỉ dưỡng & Thượng lưu',440,44,cream,830,true);
}
function roof(g:Pen,t:number){
 g.fillStyle=gradient(g,0,420,'#061832','#13475E','#278E93','#FEBA73');g.fillRect(0,0,960,540);
 title(g,'Rooftop Hồ Bơi Vô Cực',104,65,cream);
 title(g,'& Nhà Kính Trà Chiều 4 Mùa',165,43,brass,830,true);
 glow(g,250,298,153,'#FFF6C79C');disc(g,250,298,52,'#FFF2BB');
 for(let i=0;i<32;i++){
  const x=i*32-10*t,top=322-39*Math.sin(i*21)**2-(i%7===3?42:0);
  g.fillStyle='#16586B';g.fillRect(x,top,29,360-top);
  for(let k=top+6;k<355;k+=12){g.fillStyle='#FFD383';g.fillRect(x+8,k,6,3)}
 }
 // Three glazed bays with a vaulted central conservatory and pendant lamps.
 for(const k of [-1,1,0]){
  const x=634+110*k,w=k?58:75,y=k?258:197;
  path(g,'#102D3F',0,x-w,360,x-w,y+46,x,y,x+w,y+46,x+w,360);
  path(g,brass,5,x-w,360,x-w,y+46,x,y,x+w,y+46,x+w,360);
  for(let j=-1;j<=1;j++){
   const px=x+j*w*.56;
   path(g,'#D8AF62',2,px,y+Math.abs(j)*26,px,360);
   glow(g,px,y+76,26,'#FF992AAA');disc(g,px,y+76,5,cream);
  }
  path(g,brass,3,x-w,y+46,x+w,y+46);
 }
 path(g,cream,6,14,358,946,358);
 g.fillStyle=gradient(g,360,180,'#31E2D7','#0686A1','#063354');g.fillRect(0,361,960,179);
 for(let i=0;i<12;i++){
  g.beginPath();
  for(let x=0;x<=965;x+=8)g.lineTo(x,370+14*i+Math.sin(x*.018+t*3+i)*5+Math.cos(x*.027-t*4+i)*3);
  g.lineWidth=i%3===0?3:1.5;g.strokeStyle=i%2?'#ABFFF799':'#13ACBF';g.stroke();
  const x=250+32*Math.sin(i*8+t*4);
  path(g,'#FFEAB3BC',3,x-18-i*3,370+i*12,x+21+i*3,370+i*12);
 }
 for(let j=0;j<38;j++)star(g,45+(j*153.2)%870,315+Math.sin(j*1.74+t)*117,2+2*Math.sin(j+t*3),cream);
}
function wedding(g:Pen,t:number){
 g.fillStyle=gradient(g,0,540,'#0F172A','#401D3A','#160F28');g.fillRect(0,0,960,540);
 glow(g,480,175,290,'#F9731638');
 for(let j=0;j<6;j++){
  const x=[155,778,302,853,94,653][j],y=[168,134,90,249,276,74][j];
  const f=(t+.34+j*.68)%1.65/1.65;
  g.save();g.globalAlpha=Math.sin(Math.PI*f)**.65;
  glow(g,x,y,110,'#F9731655');
  for(let i=0;i<40;i++){
   const a=i*tau/40+j, r=(1-(1-f)**3)*(i%2?104:150)*(j<2?1:.56);
   const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
   const color=(i+j)%3===0?'#F97316':brass;
   path(g,color,1.9,x+dx*.65,y+dy*.65+f*f*21,x+dx,y+dy+f*f*50);
   disc(g,x+dx,y+dy+f*f*50,2.1,cream);
  }
  g.restore();
 }
 for(const s of [-1,1]){
  disc(g,480+s*35,176,59,'#E7901E',11);
  disc(g,480+s*35,176,61,cream,3);
 }
 star(g,539,118,12+4*Math.cos(t*5));wings(g,186,119);
 title(g,'Tiệc Cưới Hoàng Gia',335,75,cream,840);
 title(g,'& Lễ Hội Bốn Mùa',406,50,brass,820,true);
 wings(g,467,19);star(g,480,467,7);
}
const scenes=[opening,roof,wedding];
export function paintBillboard(g:Pen,scratch:Pen,seconds:number){
 const time=(seconds+6)%6;
 const i=Math.floor(time/2),t=time-2*i;
 scenes[i](g,t);
 // Cross dissolve into the exact start of the next act, including the loop seam.
 if(t>1.6){
  const u=(t-1.6)/.4;
  scenes[(i+1)%3](scratch,0);
  g.globalAlpha=u*u*(3-2*u);
  g.drawImage(scratch.canvas,0,0,960,540);
  g.globalAlpha=1;
 }
 g.strokeStyle='#0F172A';g.lineWidth=20;g.strokeRect(0,0,960,540);
 g.strokeStyle=gold;g.lineWidth=4;g.strokeRect(12,12,936,516);
 g.strokeStyle='#FADC9B';g.lineWidth=1.5;g.strokeRect(21,21,918,498);
 for(const x of [21,939])for(const y of [21,519])star(g,x,y,8,brass);
}
