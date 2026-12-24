import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MathUtils, PerspectiveCamera, Ray, Vector3 } from 'three';
import { OrbitControls } from 'three-stdlib';
import { level,storyBuilding } from './building';
import { seatedAt, type CameraMode, type Journey, type Snapshot } from './journey';
import { cameraObstructions, clipCamera } from './cameraCollision';
import { fitHotel, hotelCorners } from './framing';
import { managerEye, planCameraPath, planShot } from './management/executiveCamera';

const orbitModes = new Set<CameraMode>(['overview', 'flythrough', 'cutaway', 'exterior', 'floor', 'rooftop']);
const eye = new Vector3(), aim = new Vector3(), boom = new Vector3(), anchor = new Vector3();
const ray = new Ray(), hit = new Vector3();
const projected = new Vector3();
const reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function CameraRig({ world, state, active, engaged }: { world: Journey; state: Snapshot; active: boolean; engaged: boolean }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const canvas = useThree((s) => s.gl.domElement), invalidate = useThree((s) => s.invalidate), size = useThree((s) => s.size);
  const controls = useMemo(() => new OrbitControls(camera), [camera]);
  const shot = useRef<number | undefined>(undefined);
  const shotRoute = useRef<Vector3[]>([]);
  const shotAim = useRef(new Vector3());
  const settle = useRef(true), manual = useRef(false), begun = useRef(false), transitionAt = useRef(0), following = useRef(false);
  const { camera: mode, close, floor, revision } = state;
  const orbit = orbitModes.has(mode);
  const input = useRef(engaged);
  input.current = engaged&&!state.surface;
  const obstacles = useMemo(() => cameraObstructions(state),
    [state.stage, state.floor, state.lift.phase, state.entrance, state.fixtures.bathdoor]);
  const suiteDoor=level(floor).kind==='room'&&state.stage!=='cabin'?world.suiteDoor:undefined;

  useEffect(() => {
    controls.connect(canvas);
    controls.enableDamping = true; controls.dampingFactor = .16;
    controls.minPolarAngle = .11; controls.maxPolarAngle = Math.PI / 2 - .018;
    controls.maxDistance = 140;
    const changed = () => invalidate();
    const start = () => { manual.current = true; settle.current = false; world.interrupt(); };
    controls.addEventListener('change', changed);
    controls.addEventListener('start', start);
    return () => {
      controls.removeEventListener('change', changed);
      controls.removeEventListener('start', start);
      controls.dispose();
    };
  }, [camera, canvas, controls, invalidate, world]);
  useEffect(() => {
    controls.minDistance = mode === 'exterior' ? 4.2 : mode === 'rooftop' || mode === 'floor' ? 13 : 23;
    controls.maxPolarAngle = mode === 'exterior' ? Math.PI * .53 : Math.PI / 2 - .018;
    settle.current = true;
    manual.current = false;
    transitionAt.current = world.seconds;
    invalidate();
  }, [controls, invalidate, orbit, mode, floor, revision, world]);
  useEffect(() => {
    if (!manual.current) settle.current = true;
    invalidate();
  }, [size.width, size.height, active, invalidate]);
  useEffect(() => { controls.enabled = orbit && active && engaged&&!state.surface; }, [active, controls, engaged, orbit,state.surface]);
  useEffect(()=>{
    if(mode==='exterior'&&state.stage==='arrival'&&state.destination){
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
    const cabinY=state.staffPhase==='IDLE'?world.cabin.y:world.staffCabin.y;
    const frameY = state.stage === 'cabin' || ['boarding', 'leaving'].includes(state.lift.phase) ? cabinY : level(floor).elevation;
    let fov = 41;
    if (mode === 'overview' || mode === 'flythrough') {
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
    } else if (mode === 'floor' || mode === 'rooftop') {
      const y = level(mode === 'rooftop' ? 5 : floor).elevation;
      aim.set(0, y + .65, -.7); eye.set(12, y + 17, 18).sub(aim).multiplyScalar(Math.max(1, 1.05 / aspect)).add(aim);
      fov = 46;
    } else if (mode === 'closeup' && close?.id === 'op-executive') {
      const [deskX, deskY, deskZ] = close.at;
      aim.set(deskX, frameY + deskY, deskZ);
      eye.set(deskX - .67, frameY + deskY + .53, deskZ - .85);
      fov = 54;
    } else if (firstPerson) {
      const sitting = state.management && world.seated;
      const posture=state.management?world.motion():undefined;
      const seatBlend=posture?.state==='SIT_DOWN'?posture.progress ?? 0:
        posture?.state==='STAND_UP'?1-(posture.progress ?? 0):sitting?1:0;
      const headBob = state.management && !reducedMotion && world.managementBob && avatar.speed > .1
        ? Math.sin(world.seconds * 12) * Math.min(.028, avatar.speed * .012) : 0;
      const height = state.management ? MathUtils.lerp(managerEye.standing,managerEye.sitting,seatBlend) + headBob :
        state.water ? 1.13 : state.pose === 'sit' || state.pose === 'tea-sip' ? 1.47 : state.pose === 'rest' ? 1.13 : 1.23;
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
      const horizontal = (cabin ? 1.24 : 3.05+.9*apron) * world.getZoom();
      const offset = cabin ? 0 : .4;
      eye.set(x - Math.sin(direction) * horizontal + Math.cos(direction) * offset,
        aim.y + (cabin ? .58 : MathUtils.clamp(1.2 - avatar.pitch * 2.1, .45, 1.75)),
        z - Math.cos(direction) * horizontal - Math.sin(direction) * offset);
      // Lower the boom smoothly under the lintel and canopy, in either direction.
      if(floor===1&&!cabin&&Math.abs(eye.x)<3.7){
        const dz=eye.z-storyBuilding.entrance.threshold[1];
        const canopy=MathUtils.smoothstep(dz,-1.6,0)*(1-MathUtils.smoothstep(dz,3,4.4));
        eye.y=MathUtils.lerp(eye.y,Math.min(eye.y,y+2.04),canopy);
      }
      clipCamera(aim, eye, obstacles, frameY, ray, hit,suiteDoor);
      fov = 52;
    }
    const dt = Math.min(.23, delta);
    const jump = returned || !begun.current || reducedMotion || local && (!following.current || firstPerson || state.lift.phase === 'travel');
    const rate = jump ? 1 : 1 - Math.exp(-dt * (orbit ? 4.85 : 8.4));
    if (orbit && begun.current && rate < 1 && camera.position.y > 13) {
      // Move the boom around the model through open air instead of through the façade.
      boom.subVectors(camera.position, controls.target); anchor.subVectors(eye, aim);
      const from = Math.atan2(boom.x, boom.z), to = Math.atan2(anchor.x, anchor.z);
      const yaw = from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * rate;
      const radius = MathUtils.lerp(Math.hypot(boom.x, boom.z), Math.hypot(anchor.x, anchor.z), rate);
      camera.position.set(Math.sin(yaw) * radius, MathUtils.lerp(boom.y, anchor.y, rate), Math.cos(yaw) * radius);
      camera.position.addScaledVector(controls.target, 1 - rate).addScaledVector(aim, rate);
    } else camera.position.lerp(eye, rate);
    if(local&&firstPerson){
      // Sweep from the actor's head, never from a look target on the other side of a door.
      anchor.set(x,Math.min(eye.y,y+1.42),z);
      clipCamera(anchor,camera.position,obstacles,frameY,ray,hit,suiteDoor);
    }else if(local)clipCamera(aim,camera.position,obstacles,frameY,ray,hit,suiteDoor);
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
    if (settle.current || !orbit && avatar.speed > 0) invalidate();
  }, -.3);
  return null;
}

