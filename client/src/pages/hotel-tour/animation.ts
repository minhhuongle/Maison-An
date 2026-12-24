export const guestScale = .84;
export const pelvisHeight = .49;
export const legLength = .208;
export const backDepth = .21;
export const hairDepth = .38;
export const headDistance = .984;

export type AnimationState = 'IDLE' | 'WALK' | 'RUN' | 'TURN' | 'TALK' | 'WAVE' | 'BOW' | 'SIT_DOWN' | 'SITTING' | 'STAND_UP' |
  'LIE_DOWN' | 'LYING' | 'SLEEPING' | 'WAKE_UP' | 'OPEN_DOOR' | 'CLOSE_DOOR' | 'CHANGE_CLOTHES' | 'SHOWER' | 'ENTER_POOL' |
  'SWIM' | 'BREASTSTROKE' | 'TREAD_WATER' | 'FLOAT' | 'EXIT_POOL' | 'DRY_OFF' | 'DRINK' | 'EAT' | 'CARRY_LUGGAGE' | 'PUSH_CART' |
  'CLEAN_ROOM' | 'SERVE_GUEST' | 'PRESENT_REPORT' | 'TAKE_NOTES' | 'USE_COMPUTER';
export type SeatStyle = 'upright' | 'relaxed' | 'desk' | 'stool' | 'sofa' | 'recline' | 'sunbathe';
export type Motion = { state: AnimationState; progress?: number; speed?: number; seat?: SeatStyle; pillowLift?: number };

export const joints = ['pelvis', 'spine', 'chest', 'neck', 'head', 'leftArm', 'rightArm', 'leftForearm', 'rightForearm',
  'leftHand', 'rightHand', 'leftThigh', 'rightThigh', 'leftShin', 'rightShin', 'leftFoot', 'rightFoot'] as const;
export type Joint = typeof joints[number];
type Rotation = [number, number, number];
type Rotations = Partial<Record<Joint, Rotation>>;
const angle = (x: number, y = 0, z = 0): Rotation => [x, y, z];
export const ease = (p: number) => { const t = Math.max(0, Math.min(1, p)); return t * t * (3 - 2 * t); };

function sit(style: SeatStyle, amount: number): Rotations {
  const reclined = style === 'recline' || style === 'sunbathe';
  const thigh = style === 'stool' ? -1.2 : reclined ? -1.43 : -1.51;
  const knee = style === 'stool' ? 1.92 : reclined ? .17 : 1.49;
  return { spine: angle(amount * (reclined ? -.78 : style === 'desk' ? .17 : style === 'sofa' ? -.15 : -.045)),
    chest: angle(reclined ? -.21 * amount : 0), head: angle(reclined ? .26 * amount : 0),
    leftThigh: angle(thigh * amount), rightThigh: angle(thigh * amount), leftShin: angle(knee * amount), rightShin: angle(knee * amount),
    leftArm: angle(-.42 * amount, 0, -.21 * amount), rightArm: angle(-.42 * amount, 0, .21 * amount),
    leftForearm: angle(-.55 * amount), rightForearm: angle(-.55 * amount) };
}

// The foot stays at a fixed world position during the stance portion of each distance-driven stride.
function stride(distance: number, running: boolean) {
  const length = running ? .86 : .58;
  const phase = (distance / length) % 1;
  const stance = .59;
  const z = ((phase < stance ? stance / 2 - phase : -stance / 2 + stance * ease((phase - stance) / (1 - stance))) * length) / guestScale;
  const lift = phase < stance ? 0 : Math.sin((phase - stance) / (1 - stance) * Math.PI) * (running ? .12 : .086);
  const vertical = pelvisHeight - .075 - lift;
  const span = Math.min(legLength * 1.996, Math.hypot(z, vertical));
  const flex = 2 * Math.acos(span / (2 * legLength));
  const hip = -Math.atan2(z, vertical) - flex / 2;
  return { hip, knee: flex, foot: -hip - flex };
}

export function animationSample(motion: Motion, time: number, travelled: number): { rotations: Rotations; eyesClosed: boolean; headLift: number } {
  const p = ease(motion.progress ?? 1);
  const state = motion.state;
  const breath = Math.sin(time * 2.6) * .022;
  const rotation: Rotations = { chest: angle(breath), head: angle(.08 * Math.sin(time * 1.3), .06 * Math.sin(time * .8)) };
  let eyesClosed = false, headLift = 0;
  if (state === 'WALK' || state === 'RUN' || state === 'CARRY_LUGGAGE' || state === 'PUSH_CART') {
    const left = stride(travelled, state === 'RUN'), right = stride(travelled + (state === 'RUN' ? .43 : .29), state === 'RUN');
    Object.assign(rotation, { leftThigh: angle(left.hip), rightThigh: angle(right.hip), leftShin: angle(left.knee), rightShin: angle(right.knee),
      leftFoot: angle(left.foot), rightFoot: angle(right.foot), spine: angle(state === 'RUN' ? .24 : .08),
      leftArm: angle(state === 'PUSH_CART' ? -.78 : -right.hip * .72), rightArm: angle(state === 'PUSH_CART' ? -.78 : state === 'CARRY_LUGGAGE' ? -.15 : -left.hip * .72),
      leftForearm: angle(-.36), rightForearm: angle(-.36) });
  } else if (['SITTING', 'SIT_DOWN', 'STAND_UP', 'LIE_DOWN', 'LYING', 'SLEEPING', 'WAKE_UP'].includes(state) || motion.seat) {
    const seat = motion.seat ?? 'upright';
    const amount = state === 'SIT_DOWN' ? p : state === 'STAND_UP' ? 1 - p : 1;
    Object.assign(rotation, sit(seat, amount));
    if (['LIE_DOWN', 'LYING', 'SLEEPING', 'WAKE_UP'].includes(state)) {
      const lean = state === 'LIE_DOWN' ? p : state === 'WAKE_UP' ? 1 - p : 1;
      // Rotate the torso at the pelvis while the knees unfold onto the mattress.
      Object.assign(rotation, { pelvis: angle(-Math.PI / 2 * lean), spine: angle(breath + .12 * lean), chest: angle(.05 * lean), neck: angle(.1 * lean),
        head: angle(.14 * lean), leftThigh: angle(-1.52 * (1 - lean) + .14*lean), rightThigh: angle(-1.52 * (1 - lean) + .14*lean),
        leftShin: angle(1.46 * (1 - lean) + .08*lean), rightShin: angle(1.46 * (1 - lean) + .08*lean),
        leftArm: angle(-.17, 0, -.19), rightArm: angle(-.17, 0, .19), leftForearm: angle(-.28), rightForearm: angle(-.28) });
      headLift = (motion.pillowLift ?? 0) * lean * .49;
      eyesClosed = state === 'SLEEPING';
    }
  }
  if (state === 'SWIM' || state === 'BREASTSTROKE') {
    const cycle = time * (state === 'SWIM' ? 5.3 : 3.9);
    const front = Math.sin(cycle);
    rotation.pelvis = angle(Math.PI / 2 * .94, 0, state === 'SWIM' ? front * .13 : 0);
    rotation.head = angle(-.53 + (state === 'SWIM' ? .14 * front : -.29 * Math.max(0, front)), state === 'SWIM' ? front * .51 : 0);
    rotation.neck = angle(-.19);
    rotation.leftArm = state === 'SWIM' ? angle(-1.5 + 1.38 * front, 0, -.27) : angle(-1.78 + .8 * front, 0, -.73 - front * .54);
    rotation.rightArm = state === 'SWIM' ? angle(-1.5 - 1.38 * front, 0, .27) : angle(-1.78 + .8 * front, 0, .73 + front * .54);
    rotation.leftForearm = angle(-.55 - Math.max(0, front) * .52);
    rotation.rightForearm = angle(-.55 - Math.max(0, state === 'SWIM' ? -front : front) * .52);
    rotation.leftThigh = angle(.31 * Math.sin(cycle * 2), 0, state === 'SWIM' ? 0 : -.25 * (1 + front));
    rotation.rightThigh = angle(.31 * Math.sin(cycle * 2 + Math.PI), 0, state === 'SWIM' ? 0 : .25 * (1 + front));
    rotation.leftShin = angle(.24 + .22 * (1 + Math.sin(cycle * 2)));
    rotation.rightShin = angle(.24 + .22 * (1 - Math.sin(cycle * 2)));
  } else if (state === 'FLOAT' || state === 'TREAD_WATER') {
    const floating = state === 'FLOAT', wave = Math.sin(time * 5.1);
    rotation.pelvis = angle(floating ? -Math.PI * .465 : .065);
    rotation.leftArm = angle(floating ? -.39 : -.55 + wave * .19, 0, floating ? -.83 : -.69 - wave * .26);
    rotation.rightArm = angle(floating ? -.39 : -.55 - wave * .19, 0, floating ? .83 : .69 + wave * .26);
    rotation.leftThigh = angle(.31 * wave); rotation.rightThigh = angle(-.31 * wave);
    rotation.leftShin = angle(.35 + wave * .24); rotation.rightShin = angle(.35 - wave * .24);
  } else if (state === 'ENTER_POOL' || state === 'EXIT_POOL') {
    const wave = Math.sin(p * 4 * Math.PI);
    rotation.spine = angle(-.09);
    rotation.leftArm = angle(-1.63, 0, -.14); rotation.rightArm = angle(-1.63, 0, .14);
    rotation.leftForearm = angle(-.6 + .28 * wave); rotation.rightForearm = angle(-.6 - .28 * wave);
    rotation.leftThigh = angle(-.44 + wave * .39); rotation.rightThigh = angle(-.44 - wave * .39);
    rotation.leftShin = angle(.48 + .36 * wave); rotation.rightShin = angle(.48 - .36 * wave);
  } else if (state === 'OPEN_DOOR' || state === 'CLOSE_DOOR' || state === 'USE_COMPUTER' || state === 'TAKE_NOTES') {
    const typing = state === 'USE_COMPUTER' || state === 'TAKE_NOTES';
    rotation.rightArm = angle(typing ? -.67 : -.92, 0, .08);
    rotation.rightForearm = angle(typing ? -.33 + .1 * Math.sin(time * 15) : -.34);
    rotation.rightHand = angle(typing ? .18 * Math.sin(time * 13) : -.22);
    rotation.leftArm = angle(typing ? -.62 : -.22);
    rotation.leftForearm = angle(typing ? -.39 + .08 * Math.cos(time * 11) : -.1);
    rotation.head = angle(typing ? .28 : .06);
  } else if (state === 'DRINK' || state === 'EAT' || state === 'SERVE_GUEST') {
    rotation.rightArm = angle(state === 'SERVE_GUEST' ? -.75 : -1.22);
    rotation.rightForearm = angle(state === 'SERVE_GUEST' ? -.46 : -.93);
    rotation.head = angle(state === 'DRINK' ? -.19 : .14);
    if (state === 'SERVE_GUEST') { rotation.leftArm = angle(-.74); rotation.leftForearm = angle(-.42); }
  } else if (['TALK', 'WAVE', 'BOW', 'PRESENT_REPORT', 'CHANGE_CLOTHES', 'SHOWER', 'DRY_OFF', 'CLEAN_ROOM'].includes(state)) {
    const gesture = Math.sin(time * (state === 'CLEAN_ROOM' ? 9 : 5.7));
    if (state === 'BOW') { rotation.spine = angle(.36); rotation.head = angle(.16); }
    else if (state === 'WAVE' || state === 'PRESENT_REPORT') {
      rotation.rightArm = angle(state === 'WAVE' ? -1.62 : -1.09, 0, .23 + .21 * gesture);
      rotation.rightForearm = angle(-.47 + .27 * gesture); rotation.rightHand = angle(.28 * gesture);
    } else {
      const reach = state === 'TALK' ? -.38 : state === 'CLEAN_ROOM' ? -.88 : -1.16;
      rotation.leftArm = angle(reach + .25 * gesture, 0, -.19); rotation.rightArm = angle(reach - .25 * gesture, 0, .19);
      rotation.leftForearm = angle(-.56 - gesture * .25); rotation.rightForearm = angle(-.55 + gesture * .28);
      rotation.spine = angle(state === 'CLEAN_ROOM' ? .38 + .15 * gesture : 0);
      rotation.chest = angle(breath, .09 * gesture);
    }
  } else if (state === 'TURN') rotation.spine = angle(.03, .19 * Math.sin(p * Math.PI));
  return { rotations: rotation, eyesClosed, headLift };
}
