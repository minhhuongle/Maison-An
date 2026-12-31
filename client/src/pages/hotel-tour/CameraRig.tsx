import {useTourMotion} from './useTourMotion';
import {fitCity,tourLens} from './tourCamera';
import {MOUSE} from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MathUtils, PerspectiveCamera, Ray, Vector3 } from 'three';
import { OrbitControls } from 'three-stdlib';
import { level,storyBuilding } from './building';
import { seatedAt, type CameraMode, type Journey, type Snapshot } from './journey';
import { cameraObstructions, clipCamera } from './cameraCollision';
import { fitHotel, hotelCorners } from './framing';
import { managerEye, planCameraPath, planShot } from './management/executiveCamera';

import {cityCameras,isCityCamera,sectionCameras} from './transit';
const orbitModes = new Set<CameraMode>(['overview', 'flythrough', 'cutaway', 'exterior', 'floor', 'rooftop']);
const eye = new Vector3(), aim = new Vector3(), boom = new Vector3(), anchor = new Vector3();
const ray = new Ray(), hit = new Vector3();
const projected = new Vector3();
const reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function CameraRig({ world, state, active, engaged, tour, inputBlocked }: { tour:boolean;inputBlocked:boolean;world: Journey; state: Snapshot; active: boolean; engaged: boolean }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const canvas = useThree((s) => s.gl.domElement), invalidate = useThree((s) => s.invalidate), size = useThree((s) => s.size);
  // Never carry residual pan, zoom or momentum into another role.
  const controls = useMemo(() => new OrbitControls(camera), [camera,tour]);
  const shot = useRef<number | undefined>(undefined);
  const shotRoute = useRef<Vector3[]>([]);
  const shotAim = useRef(new Vector3());
  const settle = useRef(true), manual = useRef(false), begun = useRef(false), transitionAt = useRef(0), following = useRef(false);
  const { camera: mode, close, floor, revision } = state;
  const orbit = isCityCamera(mode)||orbitModes.has(mode);
  const motion=useTourMotion(tour,orbit&&active&&!inputBlocked,()=>{
    manual.current=true;
    settle.current=false;
  });
  const lastMode=useRef(mode);
  const input = useRef(engaged);
  input.current = engaged&&!state.surface;
  const obstacles = useMemo(() => cameraObstructions(state),
    [state.stage, state.floor, state.lift.phase, state.entrance, state.managementDoor, state.staffPhase, state.roomId, state.suiteId, state.fixtures.bathdoor]);
  const suiteDoor=level(floor).kind==='room'&&state.stage!=='cabin'?world.suiteDoor:undefined;

  useEffect(() => {
    controls.mouseButtons.LEFT=MOUSE.ROTATE;
    controls.mouseButtons.RIGHT=MOUSE.PAN;
    controls.mouseButtons.MIDDLE=tour?MOUSE.PAN:MOUSE.DOLLY;
    controls.screenSpacePanning=!tour;
    const interrupt=()=>{
      manual.current=true;
      settle.current=false;
      if(!tour)world.interrupt();
    };
    // Capture the first drag even after focus was on a menu or outside the stage.
    const arm=(e:PointerEvent)=>{
      if((tour||e.button===0)&&orbit&&active&&!world.get().surface){
        controls.enabled=true;
        if(tour){
          interrupt();
          if(e.button===1)e.preventDefault();
        }
      }
    };
    canvas.addEventListener('pointerdown',arm,true);
    controls.connect(canvas);
    controls.enableDamping = true; controls.dampingFactor = .16;
    controls.minPolarAngle = tour ? .045 : .11; controls.maxPolarAngle = Math.PI / 2 - .018;

    const changed = () => invalidate();
    const start = interrupt;
    controls.addEventListener('change', changed);
    controls.addEventListener('start', start);
    return () => {
      controls.removeEventListener('change', changed);
      controls.removeEventListener('start', start);
      canvas.removeEventListener('pointerdown',arm,true);
      controls.dispose();
    };
  }, [camera, canvas, controls, invalidate, world, orbit, active,tour]);
  useEffect(() => {
    controls.maxDistance = tour?tourLens.maxDistance:mode==='land'?1200:140;
    controls.minDistance = tour?2.5:isCityCamera(mode)?4:mode === 'exterior' ? 4.2 : mode === 'rooftop' || mode === 'floor' ? 13 : 23;
    controls.maxPolarAngle = !tour&&mode === 'exterior' ? Math.PI * .53 : Math.PI / 2 - .018;
    // A lift arrival changes floor, but should not steal an orbit the viewer is controlling.
    if(tour)motion.clear();
    if(world.tour&&orbit&&manual.current&&lastMode.current===mode)return;
    lastMode.current=mode;
    settle.current = true;
    manual.current = false;
    transitionAt.current = world.seconds;
    invalidate();
  }, [controls, invalidate, orbit, mode, floor, revision, world,tour,motion]);
  // Follow the beginning of appraisal only while watching the planning map.
  // Never take over a user-controlled orbit or another destination.
  useEffect(()=>{
    if(mode!=='land'||state.section)return;
    let reviewing=world.expansion.current.reviewing;
    return world.expansion.subscribe(()=>{
      const next=world.expansion.current.reviewing;
      if(next&&!reviewing&&!manual.current&&world.get().camera==='land'&&!world.get().observation)
        world.view('land',undefined,'cut');
      reviewing=next;
    });
  },[world,mode,state.section]);
  const frameSize=useRef({width:0,height:0});
  useEffect(() => {
    // R3F owns the ResizeObserver, gl.setSize and camera.aspect. Refit idle
    // presets on a real frame resize, never on the dock's margin animation.
    const stage=canvas.closest<HTMLElement>('.sim-stage');
    const width=stage?.clientWidth??size.width;
    const resized=width!==frameSize.current.width||size.height!==frameSize.current.height;
    frameSize.current={width,height:size.height};
    if (!manual.current && (resized||!orbit||!begun.current)) settle.current=true;
    invalidate();
  }, [canvas,size.width,size.height,active,invalidate,orbit]);
  useEffect(() => { controls.enabled = orbit && active && engaged&&!state.surface; }, [active, controls, engaged, orbit,state.surface]);
  useEffect(()=>{
    if(!world.tour&&mode==='exterior'&&state.stage==='arrival'&&state.destination){
      manual.current=false;
      settle.current=true;
    }
  },[mode,state.stage,state.destination]);
  useEffect(() => {
    if (orbit || !active || state.surface) return;
    const pointers = new Map<number, [number, number]>();
    let travelled = 0;
    const span = () => {
      const [a, b] = pointers.values();
      return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
    };
    const start = (event: PointerEvent) => {
      if(event.pointerType==='mouse'&&event.button!==0)return;
      canvas.setPointerCapture(event.pointerId);
      if (!pointers.size) { travelled = 0; canvas.dataset.cameraDrag = 'false'; }
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      if (pointers.size > 1) canvas.dataset.cameraDrag = 'true';
    };
    const move = (event: PointerEvent) => {
      const old = pointers.get(event.pointerId);
      if (!old || !input.current) return;
      const dx = event.clientX - old[0], dy = event.clientY - old[1], before = span();
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      if (before > 0) {
        const after = span();
        if (after > 10) world.zoomCamera(before / after);
        invalidate(); return;
      }
      travelled += Math.hypot(dx, dy);
      if (travelled < 6) return;
      canvas.dataset.cameraDrag = 'true';
      if(world.get().cinematicShot!==undefined) world.present();
      world.interrupt();
      world.look(-dx * .007, -dy * .0043);
      invalidate();
    };
    const stop = (event: PointerEvent) => { pointers.delete(event.pointerId); };
    const wheel = (event: WheelEvent) => {
      if (!input.current) return;
      event.preventDefault();
      world.zoomCamera(Math.exp(MathUtils.clamp(event.deltaY, -160, 160) * .0014));
      invalidate();
    };
    canvas.addEventListener('pointerdown', start);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', stop);
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', start);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', stop);
      canvas.removeEventListener('pointerup', stop);
      canvas.removeEventListener('pointercancel', stop);
      canvas.removeEventListener('wheel', wheel);
      delete canvas.dataset.cameraDrag;
    };
  }, [active, canvas, invalidate, orbit, world,state.surface]);

  useFrame((_, delta) => {
    if (!active) return;
    if(tour&&orbit&&!settle.current){
      if(!inputBlocked&&motion.move(camera.position,controls.target,delta))invalidate();
      controls.update();
      motion.constrain(camera.position,controls.target);
      return;
    }
    const promenade = mode==='exterior' && state.stage==='arrival';
    if (!settle.current && orbit && !(promenade && world.actor.speed>0 && !manual.current)) { controls.update(); return; }
    const aspect = size.width / Math.max(size.height, 1), avatar = world.actor;
    const [x, z] = seatedAt(state) ?? avatar.at, y = avatar.y;
    const local = !orbit, firstPerson = mode === 'pov' || mode === 'closeup';
    if(state.cinematicShot!==undefined) {
      if(shot.current!==state.cinematicShot) {
        const next=planShot(state.cinematicShot,world.executiveSlot(state.managementSpeaker));
        if(shot.current===undefined || reducedMotion) {
          camera.position.copy(next.eye);
          shotRoute.current=[];
          controls.target.copy(next.aim);
        } else {
          shotRoute.current=planCameraPath(camera.position,next.eye);
          if(!shotRoute.current.length) {
            camera.position.copy(next.eye);
            controls.target.copy(next.aim);
          }
        }
        shotAim.current.copy(next.aim);
        shot.current=state.cinematicShot;
      }
      const waypoint=shotRoute.current[0];
      if(waypoint) {
        const span=camera.position.distanceTo(waypoint);
        if(span<.045) {camera.position.copy(waypoint);shotRoute.current.shift();}
        else camera.position.lerp(waypoint,Math.min(.84,delta*MathUtils.clamp(span*2.7,.20,4.8)/span));
      }
      controls.target.lerp(shotAim.current,1-Math.exp(-delta*5));
      if(camera.fov!==49) { camera.fov=49; camera.updateProjectionMatrix(); }
      camera.lookAt(controls.target);
      canvas.dataset.cinematicPath=String(shotRoute.current.length);
      return;
    }
    const returned = shot.current!==undefined;
    if(returned) { shot.current=undefined; shotRoute.current=[]; delete canvas.dataset.cinematicPath; }
    // Follow the passenger from inside the lift; floor ceiling clipping applies again on exit.
    if(local && world.visitCabin?.id==='event-player' && z<storyBuilding.lift.doorZ+.12){
      const lift=storyBuilding.lift;
      camera.position.set(lift.x+.68,y+1.91,lift.z-.62);
      controls.target.set(x,y+1.29,z+.46);
      if(camera.fov!==71){camera.fov=71;camera.updateProjectionMatrix();}
      camera.lookAt(controls.target);
      following.current=false;
      return;
    }
    const cabinY=state.staffPhase==='IDLE'?world.cabin.y:world.staffCabin.y;
    const frameY = state.stage === 'cabin' || ['boarding', 'leaving'].includes(state.lift.phase) ? cabinY : level(floor).elevation;
    const stairwell=local&&x>5&&z< -13.35&&z> -19.4;
    let fov = 41;
    if(tour&&mode==='overview'){
      fov=tourLens.fov;
      fitCity(eye,aim,aspect,0);
    }else if(isCityCamera(mode)){
      const preset=state.section&&mode!=='roads'?sectionCameras[mode]:cityCameras[mode];
      aim.fromArray(preset.aim);eye.fromArray(preset.eye);
      const landmark=state.section==='cut'&&['hospital','market','police','airport','coach','marina','rail'].includes(mode);
      // The dock is outside the canvas. R3F already measures the usable width.
      if(mode==='land'||landmark){
        const ratio=mode==='land'?(state.section==='cut'?1.14:1.52):
          ['airport','coach','marina','rail'].includes(mode)?1.43:1.17;
        eye.sub(aim).multiplyScalar(Math.max(1,ratio/aspect)).add(aim);
      }else if(aspect<1.3)eye.sub(aim).multiplyScalar(Math.min(2,1.3/aspect)).add(aim);
      fov=mode==='panorama'?47:53;
    } else if (mode === 'overview' || mode === 'flythrough') {
      const movement = mode === 'flythrough' && !reducedMotion ? Math.max(0, 1 - (world.seconds - transitionAt.current) / 3.65) : 0;
      const yaw = .63 + movement * .25;
      fitHotel(eye,aim,yaw,.344+movement*.07,aspect,fov);
    } else if (mode === 'cutaway') fitHotel(eye,aim,.56,.37,aspect,fov);
    else if (mode === 'exterior') {
      // Keep the entrance and the apron framed above the planted promenade.
      eye.set(6.18, 12.61, 26.12); aim.set(-.46, 1.08, 9.65);
      // Widen the portrait composition without clipping the near tree line.
      const portrait = MathUtils.clamp((1.25-aspect)/.63,0,1);
      aim.x-=portrait*1.36;
      eye.sub(aim).multiplyScalar(1+.27*portrait).add(aim);
      fov = 35+19*portrait;
      if(promenade){
        // Track a stroll above the near tree row. The default street shot stays unchanged.
        const center=MathUtils.clamp(x*(.54+.27*portrait),-10,10);
        aim.set(center,.75,MathUtils.clamp(z-2.55,10.55,12.85));
        eye.set(center+4.8,15.85,aim.z+12.6);
        fov=34+19*portrait;
      }
    } else if(mode==='rooftop'){
      const y=level(5).elevation;
      if(state.section==='cut'){
        aim.set(-3.1,y+.84,-2.8);eye.set(-1.7,y+27,23.7).sub(aim).multiplyScalar(Math.max(1,1.46/aspect)).add(aim);
      }else{
        aim.set(0,y+2.9,-8);eye.set(10,y+18,25).sub(aim).multiplyScalar(Math.max(1,1.31/aspect)).add(aim);
      }
      fov=51;
    } else if (mode === 'floor') {
      const y = level(floor).elevation;
      aim.set(0, y + .65, -.7); eye.set(12, y + 17, 18).sub(aim).multiplyScalar(Math.max(1, 1.05 / aspect)).add(aim);
      fov = 46;
    } else if (mode === 'closeup' && close?.id === 'op-executive') {
      const [deskX, deskY, deskZ] = close.at;
      aim.set(deskX, frameY + deskY, deskZ);
      eye.set(deskX - .67, frameY + deskY + .53, deskZ - .85);
      fov = 54;
    } else if (state.stage==='suite'&&state.fixtures.shower&&!firstPerson) {
      // Inside the bathroom, on the vanity side, looking through the shower screen.
      eye.set(3.36,frameY+1.78,-4.79);
      aim.set(4.96,frameY+1.1,-3.44);
      fov=67;
    } else if (firstPerson) {
      const sitting = state.management && world.seated;
      const posture=state.management?world.motion():undefined;
      const seatBlend=posture?.state==='SIT_DOWN'?posture.progress ?? 0:
        posture?.state==='STAND_UP'?1-(posture.progress ?? 0):sitting?1:0;
      const headBob = state.management && !reducedMotion && world.managementBob && avatar.speed > .1
        ? Math.sin(world.seconds * 12) * Math.min(.028, avatar.speed * .012) : 0;
      const height = state.management ? MathUtils.lerp(managerEye.standing,managerEye.sitting,seatBlend) + headBob :
        state.water ? 1.13 : state.pose === 'sit' || state.pose === 'tea-sip' ? 1.47 : state.pose === 'rest' ? 1.13 : 1.65;
      eye.set(x, y + height, z);
      if (close) {
        const offset = state.stage === 'cabin' ? cabinY : level(floor).elevation;
        aim.set(close.at[0], offset + close.at[1], close.at[2]);
        if (eye.distanceToSquared(aim) < .085) aim.z -= .48;
      } else aim.set(x + Math.sin(avatar.look) * 4, y + height + Math.sin(avatar.pitch) * 4, z + Math.cos(avatar.look) * 4);
      fov = MathUtils.clamp((state.stage === 'cabin' ? 66 : 57) * world.getZoom(), 43, 75);
    } else {
      aim.set(x, y + (state.water ? .97 : state.pose === 'rest' ? .49 : state.pose === 'sit' || state.teaSeated ? .98 : 1.28), z);
      const direction = avatar.look;
      const cabin = state.stage === 'cabin' || ['boarding', 'leaving'].includes(state.lift.phase);
      const apron=floor===1?MathUtils.smoothstep(z,5.6,8.5):0;
      // Centre the boom in the wedding doorway, clear of glass panels and hanging trim.
      const eastDoor=floor===1&&!cabin ? MathUtils.smoothstep(x,10.9,12.6)*
        (1-MathUtils.smoothstep(Math.abs(z-2),.35,1.4)) : 0;
      const horizontal = MathUtils.lerp((cabin ? 1.24 : 3.05+.9*apron) * world.getZoom(),2.12,eastDoor);
      const threshold=level(floor).kind==='executive'&&Math.abs(x-3.74)<1.55&&Math.abs(z-.65)<.91;
      const offset = cabin ? 0 : threshold?.14:.4*(1-eastDoor);
      eye.set(x - Math.sin(direction) * horizontal + Math.cos(direction) * offset,
        aim.y + (cabin ? .58 : MathUtils.clamp(1.2 - avatar.pitch * 2.1, .45, 1.75)),
        z - Math.cos(direction) * horizontal - Math.sin(direction) * offset);
      if(eastDoor)eye.y=MathUtils.lerp(eye.y,y+1.96,eastDoor);
      if(threshold&&!cabin){
        eye.y=Math.max(eye.y,y+2.93);
        aim.y=y+.99;
      }
      // Lower the boom smoothly under the lintel and canopy, in either direction.
      if(floor===1&&!cabin&&Math.abs(eye.x)<3.7){
        const dz=eye.z-storyBuilding.entrance.threshold[1];
        const canopy=MathUtils.smoothstep(dz,-1.6,0)*(1-MathUtils.smoothstep(dz,3,4.4));
        eye.y=MathUtils.lerp(eye.y,Math.min(eye.y,y+2.04),canopy);
      }
      if(stairwell){
        eye.set(MathUtils.clamp(x-Math.sin(direction)*2.15,5.58,12.86),
          y+2.18,MathUtils.clamp(z-Math.cos(direction)*2.15,-19.08,-14.1));
        aim.set(x+Math.sin(direction)*.68,y+.97,z+Math.cos(direction)*.68);
      }else clipCamera(aim, eye, obstacles, frameY, ray, hit,suiteDoor);
      fov = stairwell?65:52;
    }
    const dt = Math.min(.23, delta);
    const jump = returned || !begun.current || reducedMotion || local && (!following.current || firstPerson || state.lift.phase === 'travel');
    const rate = jump ? 1 : 1 - Math.exp(-dt * (tour ? 7.5 : orbit ? 4.85 : 8.4));
    if (orbit && begun.current && rate < 1 && camera.position.y > 13) {
      // Move the boom around the model through open air instead of through the façade.
      boom.subVectors(camera.position, controls.target); anchor.subVectors(eye, aim);
      const from = Math.atan2(boom.x, boom.z), to = Math.atan2(anchor.x, anchor.z);
      const yaw = from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * rate;
      const radius = MathUtils.lerp(Math.hypot(boom.x, boom.z), Math.hypot(anchor.x, anchor.z), rate);
      camera.position.set(Math.sin(yaw) * radius, MathUtils.lerp(boom.y, anchor.y, rate), Math.cos(yaw) * radius);
      camera.position.addScaledVector(controls.target, 1 - rate).addScaledVector(aim, rate);
    } else camera.position.lerp(eye, rate);
    if(stairwell&&!firstPerson){
      // Smooth pursuit must stay on the inner side of the back wall, even
      // when the character changes floors and turns around in one frame.
      camera.position.z=Math.max(camera.position.z,-19.08);
      camera.position.x=MathUtils.clamp(camera.position.x,5.58,12.86);
    }else if(local&&firstPerson){
      // Sweep from the actor's head, never from a look target on the other side of a door.
      anchor.set(x,Math.min(eye.y,y+1.42),z);
      clipCamera(anchor,camera.position,obstacles,frameY,ray,hit,suiteDoor);
    }else if(local)clipCamera(aim,camera.position,obstacles,frameY,ray,hit,suiteDoor);
    if(local&&!firstPerson&&!stairwell&&state.stage!=="cabin"&&floor!==5){
      camera.position.y=Math.min(camera.position.y,frameY+level(floor).height-.45);
    }
    controls.target.lerp(aim, jump && firstPerson && following.current && !returned && state.lift.phase !== 'travel' && !state.management ? 1 - Math.exp(-dt * 16) : rate);
    if (Math.abs(camera.fov - fov) > .06) { camera.fov = MathUtils.lerp(camera.fov, fov, rate); camera.updateProjectionMatrix(); }
    if (orbit) controls.update();
    else camera.lookAt(controls.target);
    begun.current = true; following.current = !orbit;
    if (mode === 'overview' || mode === 'flythrough') {
      camera.updateMatrixWorld();
      let edge = 0;
      for (const corner of hotelCorners) {
        projected.copy(corner).project(camera);
        edge = Math.max(edge,Math.abs(projected.x),Math.abs(projected.y));
      }
      canvas.dataset.frameEdge = edge.toFixed(3);
    }
    settle.current = camera.position.distanceToSquared(eye) + controls.target.distanceToSquared(aim) > .002 || mode === 'flythrough';
    if(tour&&orbit&&!settle.current){
      camera.position.copy(eye);
      controls.target.copy(aim);
      camera.fov=fov;
      camera.updateProjectionMatrix();
      controls.update();
    }
    if (settle.current || !orbit && avatar.speed > 0) invalidate();
  }, -.3);
  return null;
}

