import {staff,newGait,travel,foot} from './staffGait';
import { createContext,useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import { Box3, CapsuleGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { ActorPose } from './journey';
import { animationSample, joints, legLength, pelvisHeight, type Joint, type Motion } from './animation';
import { wardrobe, type Clothes, type Outfit } from './wardrobe';

export const FreezeContext=createContext(false);
const rounded = new RoundedBoxGeometry(1, 1, 1, 2, .115);
const sphere = new SphereGeometry(.5, 16, 10);
const capsule = new CapsuleGeometry(.5, .5, 5, 10);
const cylinder = new CylinderGeometry(.5, .5, 1, 18);
const materials = new Map<string, MeshStandardMaterial>();
function material(color: string, glow = 0, opacity = 1) {
  const key = color + '/' + glow + '/' + opacity;
  let existing = materials.get(key);
  if (!existing) {
    existing = new MeshStandardMaterial({ color, roughness: .83, emissive: color, emissiveIntensity: glow,
      opacity, transparent: opacity < 1, depthWrite: opacity === 1 });
    materials.set(key, existing);
  }
  return existing;
}
type Vector = [number, number, number];
type Shape = { name?:string; visible?:boolean; at: Vector; size: Vector; color: string; glow?: number; opacity?: number; rotation?: Vector };
export const SoftBox = ({ at, size, color, glow, opacity, rotation, visible=true, name }: Shape) =>
  <mesh name={name} visible={visible} geometry={rounded} material={material(color, glow, opacity)} position={at} scale={size} rotation={rotation} dispose={null} />;
export const Orb = ({ at, size, color, glow, rotation }: Shape) =>
  <mesh geometry={sphere} material={material(color, glow)} position={at} scale={size} rotation={rotation} dispose={null} />;
export const Tube = ({ at, size, color, glow, rotation }: Shape) =>
  <mesh geometry={cylinder} material={material(color, glow)} position={at} scale={size} rotation={rotation} dispose={null} />;
const Pill = ({ at, size, color, rotation }: Shape) =>
  <mesh geometry={capsule} material={material(color)} position={at} scale={size} rotation={rotation} dispose={null} />;

// For immutable fittings only. Keep labels, lit trim, glass and imported props separate.
// The caller remounts the group when the furniture layout changes.
export function StaticFittings({ children }: { children: ReactNode }) {
  const root = useRef<Group>(null);
  useLayoutEffect(() => {
    const group = root.current!;
    group.updateWorldMatrix(true, true);
    const inverse = group.matrixWorld.clone().invert();
    const transform = new Matrix4();
    const batches: InstancedMesh[] = [];
    const originals: Mesh[] = [];
    for (const shape of [rounded, sphere, cylinder]) {
      const meshes: Mesh[] = [];
      group.traverseVisible(node => {
        if (!(node instanceof Mesh) || node.geometry !== shape || node instanceof InstancedMesh) return;
        const m = node.material;
        if (m instanceof MeshStandardMaterial && !m.map && !m.transparent && !m.emissiveIntensity) meshes.push(node);
      });
      if (meshes.length < 2) continue;
      const batch = new InstancedMesh(shape, material('#ffffff'), meshes.length);
      meshes.forEach((mesh, i) => {
        batch.setMatrixAt(i, transform.multiplyMatrices(inverse, mesh.matrixWorld));
        batch.setColorAt(i, (mesh.material as MeshStandardMaterial).color);
        mesh.visible = false;
      });
      originals.push(...meshes);
      batches.push(batch);
      group.add(batch);
    }
    return () => {
      for (const mesh of originals) mesh.visible = true;
      for (const batch of batches) {
        group.remove(batch);
        batch.dispose();
      }
    };
  }, []);
  return <group ref={root}>{children}</group>;
}

export function Model({ model, at, height, yaw = 0 }: { model: string; at: Vector; height: number; yaw?: number }) {
  const { scene } = useGLTF(import.meta.env.BASE_URL + 'models/' + model + '.glb', false, true);
  const fitted = useMemo(() => {
    const copy = scene.clone(true);
    const bounds = new Box3().setFromObject(copy);
    const center = bounds.getCenter(new Vector3()), factor = height / Math.max(.001, bounds.max.y - bounds.min.y);
    copy.scale.setScalar(factor);
    copy.position.set(-center.x * factor, -bounds.min.y * factor, -center.z * factor);
    return copy;
  }, [scene, height]);
  return <group position={at} rotation={[0, yaw, 0]}><primitive object={fitted} dispose={null} /></group>;
}
export function Marker({ at, name, line, onClick }: { at: Vector; name: string; line?: string; onClick?: () => void }) {
  return <Html position={at} center zIndexRange={[6, 2]} pointerEvents={onClick ? 'auto' : 'none'} className="ht-marker">
    {line ? <div className="ht-speech"><small>{name}</small><p>{line}</p></div> :
      onClick ? <button type="button" className="ht-pin" onClick={onClick}>{name}</button> : <span className="ht-you">{name}</span>}
  </Html>;
}
export function HitArea({ at, size, onClick }: { at: Vector; size: Vector; onClick: () => void }) {
  function hit(event: ThreeEvent<MouseEvent>) { if (event.delta < 6) { event.stopPropagation(); onClick(); } }
  return <mesh position={at} scale={size} geometry={rounded} onClick={hit} dispose={null}>
    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
  </mesh>;
}

export type StaffLook = 'chef' | 'guest' | 'door' | 'desk' | 'bell' | 'house' | 'bartender' | 'lifeguard' | 'attendant' | 'security' | 'manager' | 'technician';
const look: Record<StaffLook, { coat: string; hair: string; skin: string }> = {
  guest: { coat: '#a36c91', hair: '#482c38', skin: '#e4a982' },
  door: { coat: '#284955', hair: '#352f37', skin: '#d99b71' },
  desk: { coat: '#427b73', hair: '#402d37', skin: '#f1b88c' },
  bell: { coat: '#873d51', hair: '#342a34', skin: '#dca47d' },
  house: { coat: '#678e8c', hair: '#48343a', skin: '#edba98' },
  bartender: { coat: '#53413b', hair: '#26252c', skin: '#da9e79' },
  lifeguard: { coat: '#a63f34', hair: '#352221', skin: '#d39368' },
  attendant: { coat: '#65869a', hair: '#382c39', skin: '#e6ac83' },
  chef: {coat:'#fffdf1',hair:'#342229',skin:'#f2bd93'},
  security: { coat: '#243342', hair: '#28272e', skin: '#d39b72' },
  manager: { coat: '#22324a', hair: '#322932', skin: '#dfa783' },
  technician: { coat: '#626742', hair: '#372e32', skin: '#dfab8a' },
};
export const PeopleLayer=createContext(true);
export const WheelDrive=createContext<{distance:number}|undefined>(undefined);
export const guestFabrics=['#244259','#93576f','#83bdb3','#aa7342','#5a3149','#33736c','#27314c','#c79187'];
import {SITE_SCALE} from './building';
export function Chibi({ role, styleId=0, ceremony, ritual, luggage, grip, motion, bow, pose, gesture, animation, playbackRate=1, idleSeed, outfit, shadow = true, children }: {
  role: StaffLook; styleId?:number; ceremony?:'bride'|'groom'; ritual?:()=>number; luggage?:boolean; grip?: "cart" | "laptop"; motion?: () => boolean; bow?: () => boolean; pose?: () => ActorPose;
  gesture?: () => 'mix' | 'greet' | 'speak' | 'carry' | 'card' | undefined; animation?: () => Motion; playbackRate?:number|(()=>number); idleSeed?:number;
  outfit?: Outfit; shadow?: boolean; children?: ReactNode;
}) {
  const showPeople=useContext(PeopleLayer);
  const root=useRef<Group>(null);
  const team=role!=='guest'&&!outfit;
  const leg=team?staff.segment:legLength;
  const gait=useRef(newGait());
  const rig = useRef<Partial<Record<Joint, Group>>>({});
  const eyes = useRef<Group>(null);
  const card=useRef<Group>(null);
  const frozen=useContext(FreezeContext);
  const phase = useRef({ distance: 0, clock: 0, frames: 0, dt: 0 });
  const jointPosition = useMemo(() => new Vector3(), []);
  const base=look[role],variant=styleId%guestFabrics.length;
  const styled=role==='guest'&&(styleId>0||!!ceremony)&&outfit!=='swimwear';
  const bride=ceremony==='bride',suit=ceremony==='groom'||styled&&!bride&&variant%3===0;
  const dress=bride||styled&&!suit&&variant%2===1;
  const hair=styled?['#27212b','#6a3b28','#34262b','#975637'][variant%4]:base.hair;
  const skin=styled?['#db9971','#f4c69d','#bf835f','#f3b993','#ebba8e'][styleId%5]:base.skin;
  const clothes: Clothes | undefined = outfit ? wardrobe[outfit] : undefined;
  const coat = bride?'#fff9ed':ceremony?'#152238':styled?guestFabrics[variant]:clothes?.coat??base.coat;
  const trousers = suit?coat:dress?skin:clothes?.trousers ?? '#283745';
  const bind = (joint: Joint) => (object: Group | null) => { if (object) rig.current[joint] = object; };
  useFrame(({ camera }, delta) => {
    const frame = phase.current;
    const rate=typeof playbackRate==='number'?playbackRate:playbackRate();
    if((frozen||!rate)&&frame.frames)return;
    frame.frames++;
    frame.dt += Math.min(delta,rate===1?.12:.18)*rate;
    const pelvis = rig.current.pelvis;
    // A time-picker seek may mount a frozen worker. Solve its initial pose before LOD.
    const firstPose=team&&idleSeed!==undefined&&frame.frames===1;
    if (!firstPose && pelvis && pelvis.getWorldPosition(jointPosition).distanceToSquared(camera.position) > 320 && frame.frames % 3) return;
    const dt = frame.dt, blend = firstPose?1:1 - Math.exp(-dt * 14);
    frame.dt = 0;
    const oldPose = pose?.(), hands = gesture?.();
    if(card.current)card.current.visible=hands==='card';
    const fallback: Motion = {
      state: oldPose === 'tea-sip' || oldPose === 'sip' ? 'DRINK' : oldPose === 'sit' ? 'SITTING' : oldPose === 'rest' ? 'LYING' :
        oldPose === 'press' ? 'OPEN_DOOR' : oldPose === 'swim' ? 'SWIM' : bow?.() ? 'BOW' :
        hands === 'greet' ? 'WAVE' : hands === 'mix' ? 'SERVE_GUEST' : hands === 'speak' ? 'TALK' :
        motion?.() ? (hands === 'carry' ? 'CARRY_LUGGAGE' : 'WALK') : 'IDLE',
      speed: motion?.() ? 1.65 : 0, seat: oldPose === 'tea-sip' ? 'upright' : undefined,
    };
    const current = animation?.() ?? fallback;
    if(!team)phase.current.distance += (current.speed ?? 0) * dt;
    phase.current.clock += dt;
    const tick=phase.current.clock+(idleSeed??0)*1.939;
    const { rotations, eyesClosed, headLift } = animationSample(current, tick, phase.current.distance);
    if(idleSeed!==undefined&&!motion?.()){
      const rest=current.state==='LYING'||current.state==='SLEEPING';
      const glance=Math.sin(tick*.84)*Math.pow(Math.max(0,Math.cos(tick*.63)),3);
      rotations.head=[(rotations.head?.[0]??0)+.026*Math.sin(tick*1.9),glance*(rest?.09:.41),.035*Math.sin(tick)];
      if(current.state==='USE_COMPUTER'){
        rotations.rightForearm=[-.72+.11*Math.sin(14*tick),0,0];
        rotations.leftForearm=[-.72+.11*Math.cos(12*tick),0,0];
      }
    }
    const seated=!!current.seat || ['SITTING','STAND_UP','SIT_DOWN','USE_COMPUTER'].includes(current.state);
    const solve=team&&!seated;
    if(team&&pelvis&&root.current) {
      const obj=root.current, g=gait.current;
      obj.getWorldPosition(jointPosition);
      const m=obj.matrixWorld.elements;
      const scale=Math.hypot(m[0],m[1],m[2]);
      if(!Number.isFinite(g.x))g.phase=Math.abs(jointPosition.x*.31+jointPosition.z*.7)%1;
      travel(g,jointPosition.x,jointPosition.z,Math.atan2(m[8],m[10]),scale,dt,seated);
      pelvis.position.y=solve?g.hip:staff.hip;
      pelvis.position.x=g.shift;
      if(solve) {
        const left=foot(g,false),right=foot(g,true);
        rotations.leftThigh=[left.thigh,0,0];rotations.leftShin=[left.knee,0,0];rotations.leftFoot=[left.ankle,0,0];
        rotations.rightThigh=[right.thigh,0,0];rotations.rightShin=[right.knee,0,0];rotations.rightFoot=[right.ankle,0,0];
        if(['IDLE','CARRY_LUGGAGE','WALK','RUN','PUSH_CART'].includes(current.state)){
          rotations.leftArm=[-right.z*1.57,0,0];rotations.rightArm=[-left.z*1.57,0,0];
          rotations.leftForearm=rotations.rightForearm=[-.16,0,0];
          rotations.spine=[.045*g.effort,0,0];
        }
        if(hands==='card'){
          rotations.rightArm=[-1.22,0,.07];rotations.rightForearm=[-.54,0,0];
          rotations.rightHand=[1.76,0,0];rotations.spine=[.16,0,0];
        }
        if(grip==='laptop'){rotations.rightArm=[-.1,0,.11];rotations.rightForearm=[-.21,0,0];}
        if(grip==='cart'||hands==='carry'||current.state==='PUSH_CART'){
          const cart=grip==='cart'||current.state==='PUSH_CART';
          rotations.leftArm=rotations.rightArm=[cart?-1.26:-.49,0,0];
          rotations.leftForearm=rotations.rightForearm=[cart?-.38:-1.09,0,0];
          rotations.spine=[0,0,0];
        }
      }
    }
    if(ritual){
      const t=ritual();
      if(t>=7&&t<10){
        rotations.leftArm=[-1.26,0,.67];rotations.rightArm=[-1.26,0,-.67];
        rotations.leftForearm=rotations.rightForearm=[-.6,0,0];
      }else if(t>=12&&t<17){
        rotations[bride?'leftArm':'rightArm']=[-2.05,0,0];
        rotations[bride?'leftForearm':'rightForearm']=[-.58,0,0];
      }
    }
    for (const key of joints) {
      const joint = rig.current[key];
      if (!joint) continue;
      const target = rotations[key];
      const planted=solve&&(key.endsWith('Thigh')||key.endsWith('Shin')||key.endsWith('Foot'));
      joint.rotation.x += ((target?.[0] ?? 0) - joint.rotation.x) * (planted?1:blend);
      joint.rotation.y += ((target?.[1] ?? 0) - joint.rotation.y) * blend;
      joint.rotation.z += ((target?.[2] ?? 0) - joint.rotation.z) * blend;
    }
    const neck = rig.current.neck;
    if (neck) neck.position.z += (headLift - neck.position.z) * blend;
    if (eyes.current) {
      const closed = eyesClosed || phase.current.clock % 6.4 > 6.22;
      eyes.current.scale.y += ((closed ? .11 : 1) - eyes.current.scale.y) * blend;
    }
  });
  return <group scale={[1/SITE_SCALE,1,1/SITE_SCALE]} name="chibi-root" visible={showPeople} ref={root}>
    {shadow && team && <mesh position={[0,.007,0]} rotation={[-Math.PI/2,0,0]} scale={[.41,.29,1]}><circleGeometry args={[1,20]}/><meshBasicMaterial transparent opacity={.13} depthWrite={false} color="#332134"/></mesh>}
    {shadow && !team && <Tube at={[0, .043, 0]} size={[.87, .017, .79]} color="#b0937c" />}
    <group name="pelvis" ref={bind('pelvis')} position={[0, team?staff.hip:pelvisHeight, 0]}>
      <Pill at={[0, .014, 0]} size={[.55, .22, .39]} color={trousers} />
      {(['left', 'right'] as const).map((side, i) => <group key={side} name={side+'-thigh'} ref={bind(side === 'left' ? 'leftThigh' : 'rightThigh')} position={[(i ? 1 : -1) * .166, 0, 0]}>
        <Pill at={[0, team?-leg/2:-.096, 0]} size={[.224, team?.298:.241, .216]} color={trousers} />
        <group name={side+'-knee'} ref={bind(side === 'left' ? 'leftShin' : 'rightShin')} position={[0, -leg, 0]}>
          <Pill at={[0, team?-leg/2:-.092, 0]} size={[.183, team?.287:.216, .185]} color={outfit === 'swimwear' ? skin : trousers} />
          <group name={side+'-foot'} ref={bind(side === 'left' ? 'leftFoot' : 'rightFoot')} position={[0, -leg, 0]}>
            <SoftBox at={[0, -.006, .064]} size={[.238, .132, .336]} color={outfit === 'swimwear' ? '#487a81' : '#42303e'} />
          </group>
        </group>
      </group>)}
      <group name="spine" ref={bind('spine')} position={[0, .1, 0]}>
        <Pill at={[0, .139, 0]} size={[.59, clothes?.long ? .44 : .315, .413]} color={coat} />
        {dress&&<Orb at={[0,-.12,-.03]} size={bride?[1.09,1.19,1.16]:[.65,.59,.58]} color={coat}/>}
        <group name="chest" ref={bind('chest')} position={[0, .183, 0]}>
          <Pill at={[0, .095, 0]} size={[.62, .36, .44]} color={coat} />
          {suit?<><SoftBox at={[0,.14,.216]} size={[.21,.28,.048]} color="#fffcf1"/>
            {[-1,1].map(k=><group key={k}><SoftBox at={[k*.13,.125,.236]} size={[.078,.32,.046]} rotation={[0,0,-k*.43]} color="#30364b"/>
              <Orb at={[k*.049,.23,.268]} size={[.13,.09,.055]} color="#19172a"/></group>)}
            <Orb at={[.18,.171,.243]} size={[.1,.105,.08]} color="#ffb1af"/></>:dress?
            <SoftBox at={[0,-.089,.22]} size={[.44,.041,.036]} color="#e9c171"/>:clothes?.long ? <SoftBox at={[0, -.085, .217]} size={[.379, .065, .033]} color={clothes.accent} /> : <>
            <SoftBox at={[0, .152, .214]} size={[.126, .211, .033]} color={clothes?.accent ?? '#fff0da'} />
            {outfit !== 'swimwear' && <SoftBox at={[0, .224, .237]} size={[.152, .055, .025]} color="#d5a463" />}
          </>}
          {role !== 'guest' && <Orb at={[.185, .135, .203]} size={[.095, .075, .035]} color="#e9bc7e" />}
          {(['left', 'right'] as const).map((side, i) => <group key={side} name={side+'-shoulder'} ref={bind(side === 'left' ? 'leftArm' : 'rightArm')} position={[(i ? 1 : -1) * .344, .218, 0]}>
            <Pill at={[0, team?-.132:-.086, 0]} size={[.17, team?.256:.205, .17]} color={coat} />
            <group name={side+'-elbow'} ref={bind(side === 'left' ? 'leftForearm' : 'rightForearm')} position={[0, team?-staff.arm:-.17, 0]}>
              <Pill at={[0, team?-.12:-.073, 0]} size={[.141, team?.246:.168, .148]} color={clothes?.shortSleeves ? skin : coat} />
              <group name={side+'-hand'} ref={bind(side === 'left' ? 'leftHand' : 'rightHand')} position={[0,team?-.249:-.146, .018]}>
                {role==='desk'&&i===1&&<group ref={card} visible={false} position={[0,.019,.083]}>
                  <SoftBox at={[0,0,0]} size={[.225,.015,.154]} color="#0f172a"/>
                  <SoftBox at={[0,.009,.018]} size={[.203,.005,.021]} color="#e6c27a"/>
                </group>}
                <Orb at={[0,-.031,.006]} size={[.143,.158,.143]} color={skin} />
              </group>
            </group>
          </group>)}
          <group name="neck" ref={bind('neck')} position={[0, .39, 0]}>
            <Tube at={[0, .034, 0]} size={[.154,.16,.16]} color={skin} />
            <group name="head" scale={team?staff.head:1} ref={bind('head')} position={[0, .084, 0]}>
              <Orb at={[0, .227, -.035]} size={[.89, .84, .76]} color={hair} />
              <Orb at={[0, .187, .052]} size={[.83, .742, .691]} color={skin} />
              {[-.395, .395].map((x) => <Orb key={x} at={[x, .207, .037]} size={[.17, .22, .16]} color={skin} />)}
              <Orb at={[.19, .469, .142]} size={[.47, .188, .43]} color={hair} rotation={[0, 0, -.4]} />
              <Orb at={[-.15, .507, .08]} size={[.48, .16, .44]} color={hair} rotation={[0, 0, .29]} />
              {dress&&<Orb at={[-.13,.56,-.17]} size={[.5,.4,.5]} color={hair}/>}
              {bride&&<><Orb at={[0,-.04,-.4]} size={[.95,1.51,.33]} opacity={.57} color="#ffffff"/>
                <SoftBox at={[0,.57,.114]} size={[.54,.084,.16]} color="#fff6cc"/></>}
              {styled&&variant%4===2&&!ceremony&&<>
                <SoftBox at={[0,.23,.413]} size={[.58,.05,.042]} color="#d7a854"/>
                {[-1,1].map(k=><Orb key={k} at={[k*.166,.201,.42]} size={[.29,.197,.069]} color="#162334"/>)}</>}
              {role==='chef'&&<>
                <SoftBox at={[0,.59,0]} size={[.77,.24,.67]} color="#fffdf4"/>
                {[-.25,0,.25].map(u=><Orb key={u} at={[u,.77,.01]} size={[.48,.41,.72]} color="#ffffff"/>)}
              </>}
              {(['door', 'bell', 'lifeguard', 'security'] as StaffLook[]).includes(role) && <>
                <SoftBox at={[0, .629, -.04]} size={[.73, .185, .6]} color={coat} />
                <SoftBox at={[0, .567, .232]} size={[.68, .049, .102]} color="#d8aa66" />
              </>}
              <group position={[0, .216, .363]} ref={eyes}>{[-.147, .147].map((x) => <group key={x}>
                <Orb at={[x, 0, -.007]} size={[.109, .132, .098]} color="#382e3c" />
                <Orb at={[x + .015, .023, .039]} size={[.033, .036, .018]} color="#fff7ec" />
              </group>)}</group>
              {[-.235, .235].map((x) => <Orb key={x} at={[x, .124, .345]} size={[.156, .08, .038]} color="#df8680" />)}
              <Orb at={[0, .117, .403]} size={[.074, .047, .04]} color="#a85d60" />
              <Orb at={[0, .176, .406]} size={[.073, .079, .066]} color={skin} />
            </group>
          </group>
        </group>
      </group>
    </group>
    {styled&&dress&&!bride&&<><SoftBox at={[-.46,.5,.07]} size={[.16,.26,.37]} color="#6c372c"/>
      <SoftBox at={[-.46,.664,.07]} size={[.051,.12,.17]} color="#d2a364"/></>}
    {styled&&luggage&&<group position={[.49,.35,-.33]} rotation={[-.18,0,0]}>
      <SoftBox at={[0,0,0]} size={[.37,.52,.26]} color={suit?'#67362b':'#bf8a49'}/>
      {[-1,1].map(k=><group key={k}><SoftBox at={[k*.102,.19,0]} size={[.025,.71,.04]} color="#353544"/>
      <Orb at={[k*.13,-.29,0]} size={[.095,.111,.1]} color="#191e2a"/></group>)}
      <SoftBox at={[0,.55,0]} size={[.24,.05,.059]} color="#2a2b31"/>
    </group>}
    <WheelDrive.Provider value={team?gait.current:phase.current}>{children}</WheelDrive.Provider>
  </group>;
}

