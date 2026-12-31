import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Group } from 'three';
import { guestScale, pelvisHeight } from './animation';
import { Label } from './BuildingInterior';
import { briefingSeats, executivePartition, playerMeetingSeat, stations } from './operationsLayout';
import { walkable } from './building';
import { Chibi, SoftBox as Box, Tube, type StaffLook } from './Shapes';
import type { Journey, Snapshot } from './journey';

const navy = '#26364a', walnut = '#694836', brass = '#b69461', cream = '#e7d8bc', green = '#607d75';
const names = ['Mai · Buồng phòng','Huy · Lễ tân','Lâm · Kỹ thuật'];
const agents = ['H0 · Lumi','H1 · Forecast','H2 · Analytics','H3 · Recommendation','H4 · Automation','H5 · Guest Intelligence','H6 · Risk Detection','H7 · Operations'];
function Desk({ x,z,width=1.15 }: { x:number; z:number; width?:number }) {
  return <>
    <Box at={[x,.77,z]} size={[width,.09,.66]} color={walnut}/>
    {[-1,1].map(side => <Box key={side} at={[x+side*(width/2-.1),.38,z]} size={[.105,.76,.56]} color={brass}/>)}
  </>;
}
function Chair({ x,z,y=.48,yaw=0 }: { x:number; z:number; y?:number; yaw?:number }) {
  return <group position={[x,0,z]} rotation={[0,yaw,0]}>
    <Box at={[0,y-.056,0]} size={[.61,.112,.62]} color={green}/>
    <Box at={[0,y+.24,-.276]} size={[.6,.49,.087]} color={navy}/>
    {[-.24,.24].flatMap(x => [-.23,.23].map(z => <Box key={x+'/'+z} at={[x,(y-.09)/2,z]} size={[.056,y-.09,.056]} color={brass}/>))}
  </group>;
}
function OfficeScreen({ x,y,z,width,slide,body,yaw=0 }: { x:number;y:number;z:number;width:number;slide:string;body:string;yaw?:number }) {
  return <group position={[x,y,z]} rotation={[0,yaw,0]}>
    <Box at={[0,0,0]} size={[width,width*.61,.077]} color={navy}/>
    <Box at={[0,0,.045]} size={[width*.94,width*.54,.021]} color="#203d56" glow={.19}/>
    <Label text={slide} at={[0,width*.111,.061]} width={width*.86} height={width*.136}/>
    <Label text={body} at={[0,-width*.015,.062]} width={width*.84} height={width*.113}/>
    {[.48,.78,.64].map((value,i) => <Box key={i} at={[-width*.27 + i*width*.26,-width*.15,.061]} size={[width*.21*value,width*.032,.018]} color={i%2?'#9dafb5':brass} glow={.38}/>)}
  </group>;
}
function Cupboard({ x,z,yaw=0,label }: { x:number;z:number;yaw?:number;label:string }) {
  return <group position={[x,0,z]} rotation={[0,yaw,0]}>
    <Box at={[0,.89,0]} size={[1.2,1.78,.39]} color={walnut}/>
    {[-.29,.29].map(k => <group key={k}><Box at={[k,.83,.215]} size={[.53,1.35,.04]} color="#916b4d"/><Box at={[k+.15,.76,.247]} size={[.037,.19,.04]} color={brass}/></group>)}
    <Label text={label} at={[0,1.65,.22]} width={1.11} height={.14}/>
  </group>;
}
function BriefingAttendee({ index, state, world }: { index:number; state:Snapshot; world:Journey }) {
  const puppet = useRef<Group>(null);
  const participant = ['house','desk','technician'][index] as StaffLook;
  const seat = briefingSeats[index];
  const session = state.operations!;
  const arrive = Math.max(0, world.seconds - session.elapsed);
  const chairY = seat[1] - (pelvisHeight-.075)*guestScale;
  useFrame(() => {
    if(!puppet.current) return;
    const now = Math.max(0,world.seconds-session.elapsed-index*.21);
    const entry = session.index < 2 ? 0 : session.index === 2 ? Math.min(1,now/1.25) : 1;
    const sat = session.index === 2 ? Math.max(0,Math.min(1,(now-1.22)/.73)) : entry;
    const leave = session.index >= 6 ? Math.min(1,now/2.12) : 0;
    puppet.current.position.set(seat[0]+(1-entry)*.36+leave*.36,chairY*sat*(1-leave),seat[2]+(1-entry)*1.6+leave*1.63);
    puppet.current.rotation.y = index === 2 ? -Math.PI/2 : Math.PI;
  });
  return <group ref={puppet} position={seat} scale={guestScale} name={'briefing-'+names[index]}>
    <Chibi role={participant} animation={() => {
      const tick = Math.max(0,world.seconds-session.elapsed-index*.21);
      if (session.index < 2 || session.index === 2 && tick < 1.22) return { state:session.index < 2 ? 'IDLE' : 'WALK', speed:session.index < 2 ? 0 : 1.21 };
      if (session.index === 2 && tick < 1.95) return { state:'SIT_DOWN', seat:'upright', progress:(tick-1.22)/.73 };
      if (session.index >= 6) return tick < .8 ? { state:'STAND_UP', seat:'upright',progress:tick/.8 } : { state:tick < 2.12?'WALK':'IDLE',speed:tick < 2.12?1:0 };
      return { state:session.index === 4 && index === Math.floor(tick/1.3)%3 ? 'TALK' : session.index === 3 ? 'TAKE_NOTES' : 'SITTING', seat:'upright' };
    }}/>
    {!arrive && <Label text={names[index]} at={[0,1.95,0]} width={1.13} height={.13}/>}
  </group>;
}

const executives = [
  { id:'SIM-H8', name:'Mai An', role:'desk', x:6.23, z:.22, seatYaw:Math.PI },
  { id:'SIM-H9', name:'Tú Vân', role:'manager', x:7.12, z:.22, seatYaw:Math.PI },
  { id:'SIM-H6', name:'Bảo Khoa', role:'manager', x:8.06, z:.22, seatYaw:Math.PI },
  { id:'SIM-H3', name:'Linh Đan', role:'bartender', x:6.21, z:-1.72, seatYaw:0 },
  { id:'SIM-H2', name:'Hoài My', role:'house', x:7.12, z:-1.72, seatYaw:0 },
  { id:'SIM-H10', name:'Nam Phong', role:'desk', x:8.04, z:-1.72, seatYaw:0 },
] as const;
function Executive({ member, world, index }: { member: typeof executives[number]; world: Journey; index: number }) {
  const ref = useRef<Group>(null);
  const elapsed = useRef(0);
  const activity = useRef<string | undefined>(undefined);
  const motion = useRef<'WALK'|'SITTING'|'IDLE'|'SIT_DOWN'|'STAND_UP'|'TALK'|'TAKE_NOTES'>('IDLE');
  const phase = useRef(0);
  const startX = member.z > 0 ? 5 + index*.8 : 5.5 + (index - 3)*.8;
  const startZ = member.z > 0 ? 1.35 : -2.58;
  const seatY = .48 - (pelvisHeight-.075)*guestScale;
  useFrame((_, delta) => {
    const node = ref.current;
    if (!node) return;
    const { meetingActivity, managementSpeaker } = world.get();
    if (activity.current !== meetingActivity) { activity.current = meetingActivity; elapsed.current = 0; }
    elapsed.current += Math.min(.08,delta);
    const t = Math.max(0, elapsed.current - index * .28);
    const reverse = meetingActivity === 'depart';
    const p = !meetingActivity ? 0 : reverse ? Math.max(0, 1 - Math.max(0,t-.7)/1.55) : meetingActivity === 'report' ? 1 : Math.min(1,t/1.55);
    const sit = !meetingActivity ? 0 : reverse ? Math.max(0,1-t/.7) : meetingActivity === 'report' ? 1 : Math.min(1, Math.max(0,t-1.55)/.7);
    phase.current = reverse ? 1-sit : sit;
    const x = startX + (member.x-startX)*p, z = startZ + (member.z-startZ)*p;
    if (walkable(x,z,1,{entrance:true,room:false,bath:false,lift:false},false,true)) node.position.set(x, seatY*sit, z);
    const walking = p > 0 && p < 1;
    node.rotation.y = walking ? Math.atan2((member.x-startX)*(reverse ? -1 : 1),(member.z-startZ)*(reverse ? -1 : 1)) : member.seatYaw;
    const speaker = executives.find(item => item.id === managementSpeaker);
    if (sit === 1 && speaker && speaker !== member) {
      node.rotation.y += Math.sin(Math.atan2(speaker.x-member.x,speaker.z-member.z)-member.seatYaw)*.25;
    }
    motion.current = walking ? 'WALK' : sit > 0 && sit < 1 ? reverse ? 'STAND_UP' : 'SIT_DOWN' :
      sit === 1 ? managementSpeaker === member.id ? 'TALK' : Math.floor(elapsed.current + index * .7) % 7 === 0 ? 'TAKE_NOTES' : 'SITTING' : 'IDLE';
  });
  return <group ref={ref} position={[startX,0,startZ]} scale={guestScale}>
    <Chibi role={member.role} animation={() => ({state:motion.current, progress:phase.current,
      speed:motion.current === 'WALK' ? .85 : 0, seat:['WALK','IDLE'].includes(motion.current) ? undefined : 'upright'})} />
  </group>;
}
function MeetingDoor({ open }: { open?: boolean }) {
  const pivot = useRef<Group>(null);
  useFrame((_, delta) => {
    if (pivot.current) pivot.current.rotation.y += ((open ? Math.PI * .49 : 0) - pivot.current.rotation.y) * Math.min(1, delta * 8);
  });
  return <group ref={pivot} position={[4.94,0,.07]}>
    <Box at={[0,1.02,.51]} size={[.087,2,.99]} color={walnut}/>
    <Box at={[-.05,1.32,.53]} size={[.018,1.16,.77]} color="#ab9c80"/>
    <Tube at={[-.096,1.06,.88]} size={[.045,.29,.041]} color={brass}/>
  </group>;
}
export default function BackOffice({ state, world }: { state: Snapshot; world: Journey }) {
  const operations = state.operations;
  if (!operations && !state.management) return null;
  const scene = operations?.scenario.steps[operations.index];
  const activeAgent = agents.find((label) => scene?.agent && label.startsWith(scene.agent)) ?? agents[0];
  const meeting = operations?.scenario.id === 'SC01';
  const [wallX,wallZ,wallWidth,wallDepth] = executivePartition;
  return <group name="aurelia-back-office">
    <Box at={[6.9,.046,1.75]} size={[6.29,.05,6.4]} color="#b6a17f"/>
    <Box at={[6.98,.069,-.83]} size={[4.47,.03,3.21]} color="#b3987b"/>
    <Box at={[9.98,1.16,1.89]} size={[.14,2.3,6.6]} color={cream}/>
    <Box at={[wallX,1.05,wallZ]} size={[wallWidth,2.06,wallDepth]} color="#d4c4a5"/>
    <Label text="LỐI NHÂN VIÊN" at={[9.75,1.9,4.94]} width={1.24} height={.17}/>
    <Box at={stations.clock.at} size={[.36,.87,.078]} color={navy}/>
    <Label text="CHẤM CÔNG" at={[9.62,1.31,3.60]} width={.32} height={.15}/>
    <Cupboard x={9.72} z={1.78} yaw={-Math.PI/2} label="ĐỒNG PHỤC"/>
    <Cupboard x={4.18} z={2.57} yaw={Math.PI/2} label="BUỒNG PHÒNG · KHO VẢI"/>
    <Cupboard x={3.87} z={-.13} yaw={Math.PI/2} label="KỸ THUẬT · VẬT TƯ"/>
    <Box at={[7.04,.74,-.77]} size={[2.35,.15,1.03]} color={walnut}/>
    {[-.98,.98].map(n => <Box key={n} at={[7.04+n,.35,-.77]} size={[.108,.71,.76]} color={brass}/>)}
    {[playerMeetingSeat,...(state.management ? [] : briefingSeats)].map(([x,y,z],i) => <Chair key={i} {...{x,y,z}} yaw={i === 0 ? state.management ? Math.PI/2 : Math.PI : i === 3 ? -Math.PI/2 : Math.PI}/>)}
    <OfficeScreen x={7.04} y={1.51} z={-2.50} width={1.91} slide={state.management ? state.managementSpeaker ?? 'Aurelia Group' : activeAgent}
      body={state.management ? 'Executive Meeting Room' : scene?.agent === 'H2' ? 'Doanh thu · 186 triệu' : 'Công suất · 82%'}/>
    <Label text="PHÒNG GIAO BAN" at={[7.04,2.22,-2.48]} width={1.65} height={.19}/>
    <Desk x={9.14} z={-3.77}/><Chair x={9.19} z={-4.23} yaw={0}/>
    <OfficeScreen x={stations.executive.at[0]} y={stations.executive.at[1]} z={stations.executive.at[2]} width={.68} yaw={Math.PI}
      slide={state.management ? 'Aurelia Grand Saigon' : operations?.scenario.id === 'SC02' ? 'Phản ánh · P305' : 'Lumi · Điều hành'}
      body={state.management ? 'Revenue Growth' : operations?.outcome ? 'Đã có kết quả' : 'Đang theo dõi nhiệm vụ'} />
    <Label text="GIÁM ĐỐC" at={[9.14,.57,-3.415]} width={.84} height={.15}/>
    <Desk x={5.15} z={-3.79}/><Chair x={5.15} z={-4.18}/><Label text="NHÂN SỰ" at={[5.15,.54,-3.435]} width={.8} height={.14}/>
    <group position={[9.58,0,-.37]} rotation={[0,-Math.PI/2,0]}><Desk x={0} z={0} width={.99}/><Label text="KẾ TOÁN" at={[0,.54,.35]} width={.8} height={.14}/></group>
    <Desk x={6.11} z={4.22} width={1.28}/><Label text="BÀN GIAO CA" at={[6.11,.54,4.56]} width={1.04} height={.14}/>
    <Label text="KHU NGHỈ CA" at={[7.94,1.05,4.93]} width={1.06} height={.15}/><Chair x={7.7} z={4.46} yaw={Math.PI}/>
    <Tube at={[7.93,.35,3.93]} size={[.34,.7,.34]} color={brass}/>
    {state.management && <>
      <Box at={[9.06,.831,-3.79]} size={[.69,.035,.34]} color={navy}/>
      <Tube at={[9.51,.879,-3.83]} size={[.13,.12,.13]} color="#efe3cc"/>
      <Box at={[8.74,.832,-3.75]} size={[.17,.028,.21]} color={cream}/>
      <Box at={[4.94,1.04,1.12]} size={[.13,2.08,.14]} color={walnut}/>
      <Box at={[4.94,1.04,-.03]} size={[.13,2.08,.14]} color={walnut}/>
      <Box at={[4.94,2.02,.55]} size={[.15,.13,1.24]} color={brass}/>
      <MeetingDoor open={state.managementDoor}/>
      {executives.map((member,index) => <group key={member.id}>
        <Chair x={member.x} z={member.z} yaw={member.seatYaw}/>
        <Box at={[member.x,.838,member.z > 0 ? -.36 : -1.09]} size={[.23,.022,.16]} color={index % 2 ? cream : navy}/>
        <Tube at={[member.x+.16,.864,member.z > 0 ? -.39 : -1.05]} size={[.067,.085,.067]} color="#bdcbd1"/>
        <Executive {...{member,index,world}} />
      </group>)}
    </>}
    {meeting && operations && <>
      {briefingSeats.map((_,index) => <BriefingAttendee key={index} {...{index,state,world}}/>) }
      {operations.role !== 'manager' && <group position={[7.86,0,-2.02]} scale={guestScale}><Chibi role="manager" animation={() => ({state:operations.index >= 2 && operations.index <= 5 ? 'PRESENT_REPORT' : 'IDLE'})}/></group>}
    </>}
  </group>;
}
