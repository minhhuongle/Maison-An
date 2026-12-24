import {counter} from './commerce/store';
import {cardValid,validPass} from './commerce/ledger';
import {available,roofSchedule} from './roofCapacity';
import {Delivery} from './delivery';
import {apronEdge,gardenStop,inGarden,promenade} from './gardenLayout';
import {cabinLeg} from './management/simulation/officeWork';
import {offices,passage,rearWalkable,paRooms,roomById} from './pa01';
import { contained, facingRoom, executiveFloor, guestLevels, level, physicalFloor, roomLevel, storyBuilding as building, walkable, type Floor, type XY, type XYZ } from './building';
import { boardroom, canUseStaffLift, deskItems, executiveWalkable, gmSeat, staffDestinations, seats, staffLift, liftCrewTrip, type Seat, type StaffFloor, type StaffPhase, type StaffRole } from './executiveLayout';
import { ease, type AnimationState, type Motion } from './animation';
import { interactionsOn, poolDepth, poolEntry, poolSteps, type InteractionAnchor } from './interactions';
import { guestOutfits, type Outfit } from './wardrobe';
import { executiveSeat, playerMeetingSeat, staffEntry, stations, type StationId } from './operationsLayout';
import type { OperationsSession } from './operationsScenarios';
import { guestScale, pelvisHeight } from './animation';
import { DoorMotor, facingLeaf, boardLeaves, officeDoors, suiteLeaf } from './doors';

export type CameraMode = 'overview' | 'flythrough' | 'exterior' | 'follow' | 'pov' | 'closeup' | 'cutaway' | 'floor' | 'rooftop';
export type ActorPose = 'stand' | 'sit' | 'rest' | 'swim' | 'sip' | 'tea-sip' | 'press';
export type DayService = 'tea' | 'pool' | 'both';
export type ManagementSurface = 'phone' | 'laptop' | 'meeting' | 'objectives' | 'map' | 'inspection' | 'document' | 'pantry';
type JourneyStage = 'architecture' | 'arrival' | 'lobby' | 'reception' | 'assigned' | 'cabin' | 'corridor' | 'suite' | 'roof';
type LiftPhase = 'idle' | 'calling' | 'opening' | 'boarding' | 'ready' | 'closing' | 'travel' | 'arriving' | 'leaving';
import {RoomFixtures} from './roomFixtures';

export type Fixture = 'curtain' | 'lamp' | 'tv' | 'wardrobe' | 'minibar' | 'fridge' | 'tea' | 'espresso' | 'pillow' | 'sofa' | 'bed' | 'bathdoor' | 'tap' | 'shower' | 'umbrella' | 'bath-light' | 'mirror';
export type PanelId = 'ledger'|'shop'|'doorman' | 'reception' | 'confirmed' | 'housekeeper' | 'lifeguard' | 'attendant' | 'menu' | 'refreshment' | 'pillow' | 'tea' | 'espresso' | 'care' | 'concierge' | 'security' |
  'day-services' | 'day-pass' | 'roof-welcome' | 'tea-host' | 'tea-menu' | 'tea-service' | 'wardrobe' | 'bath' | 'mirror' | 'operation';
export type Target = `room-key-${string}` | 'entry' | 'doors' | 'desk' | 'lift-call' | 'lift-open' | 'lift-close' | 'locker' | 'facing-lock' | 'house' |
  'ladder' | 'lifeguard' | 'attendant' | 'bartender' | 'menu' | 'drink' | 'concierge' | 'security' |
  'tea-host' | 'tea-seat' | 'tea-menu' | 'tea-service' | 'sink' | 'towel' | Fixture | `lift-${Floor}` | `seat-${string}` | `op-${StationId}` |
  'mg-desk' | 'mg-room' | 'mg-entry' | 'mg-pool' | 'mg-lobby' | 'mg-coffee' | 'mg-curtain' |
  'mg-document' | 'mg-tablet' | 'mg-mic' | 'mg-remote' | 'mg-phone' | `mg-name-${number}` |
  `mg-seat-${string}` |
  'staff-reader' | 'staff-board' | 'staff-exit' | 'staff-floor' | typeof officeDoors[number]['id'];
export interface Spot { id: Target; label: string; at: XYZ; size: XYZ; approach: XY; auto?: boolean }
export interface View {
  visit?:string;
  station?:{x:number;z:number;floor:Floor;label:string};
  floor:Floor|0; local?:boolean; full?:boolean; top?:boolean; close?:boolean; room?:number; person?:string; job?:string; labels?:boolean; revision?:number;
}
export interface Snapshot {
  observation?:View;
  returnStage?: 'lobby'|'assigned'|'reception';
  roomId?:string; suiteId?:string;
  stage: JourneyStage; floor: Floor; camera: CameraMode; revision: number; focus?: Target; close?: Spot; panel?: PanelId;
  scenario?: 'reserved' | 'walk-in' | 'day'; preference: { floor?: Floor; outlook?: 'city' | 'river'; feature?: 'bath' | 'desk' };
  assigned?: Floor; keycard: boolean; entrance: boolean; door: boolean; fixtures: Partial<Record<Fixture, boolean>>;
  checkedIn: boolean; bell: boolean; lift: { phase: LiftPhase; displayed: Floor; to?: Floor };
  drink?: { name: string; phase: 'mixing' | 'ready' | 'held' | 'finished' }; request?: { phase: 0 | 1 | 2 | 3 };
  poolItem?: { name: string; served: boolean };
  dayPass?: { service: DayService; people: number; time: string };
  teaOrder?: { tea: string; pastry: string; phase: 'preparing' | 'serving' | 'pouring' | 'served' };
  teaSeated?: boolean;
  poseAnchor?: XY;
  destination?: XY;
  water: boolean; pose: ActorPose;
  outfit: Outfit; previewOutfit?: Outfit; privacy?: boolean; action?: AnimationState; interaction?: string;
  swimStyle: 'freestyle' | 'breaststroke' | 'float';
  operations?: OperationsSession;
  management?: true;
  managementDoor?: boolean;
  boardroomVisited?: boolean;
  boardroomInside?: boolean;
  offices?: Record<string,boolean>;
  surface?: ManagementSurface;
  meetingActivity?: 'prepare' | 'report' | 'depart';
  managementSpeaker?: string;
  managementTraffic?: number;
  staffRole?: StaffRole;
  staffPhase: StaffPhase;
  staffDenied?: boolean;
  queuedStaffCall?: boolean;
  staffFloor: StaffFloor;
  staffTarget?: StaffFloor;
  greeting?: 'bow'|'welcome'|'lobby'|'reception'|'done';
  managementCurtain?: boolean;
  managementSlide?: number;
  managementRoleCard?: string;
  cinematicShot?: number;
  executiveSeated?: boolean;
  executiveSeatId?: string;
  executiveMeetingOpen?: boolean;
  executiveRoster?: string[];
  executiveNoShows?: string[];
  pantryDrink?: 'water' | 'coffee' | 'tea';
}

const initial = (): Snapshot => ({
  stage: 'architecture', floor: 1, camera: 'flythrough', revision: 0, preference: {}, keycard: false, entrance: false,
  door: false, fixtures: {}, checkedIn: false, bell: false, lift: { phase: 'idle', displayed: 1 }, water: false, pose: 'stand',
  outfit: 'casual', swimStyle: 'freestyle', staffPhase:'IDLE', staffFloor:1,
});
export const initialHeading = Math.PI;
export function assignedExecutive(state:Snapshot,slot:string) {
  return state.executiveRoster ? state.executiveRoster[Number(slot.slice(5))-1] : slot;
}
const movement: Record<string, XY> = {
  w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0],
};
export const controlKeys = [...Object.keys(movement), 'shift'];
export const distance = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const angle = (from: XY, to: XY) => Math.atan2(to[0] - from[0], to[1] - from[1]);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const floorTarget = (value: Target): Floor | undefined =>
  /^lift-[1-6]$/.test(value) ? Number(value.at(-1)) as Floor : undefined;

function spot(id: Target, label: string, at: XYZ, approach: XY, size: XYZ = [.62, .62, .58], auto = true): Spot {
  return { id, label, at, size, approach, auto };
}
const { lift, reception, rooftop, entrance } = building;
const teaLounge = rooftop.tea;
export const dayServices = ['tea', 'pool', 'both'] as const;
export const teaChoices = ['Trà cổ thụ Hà Giang', 'Earl Grey', 'Trà nhài', 'Trà hoa cúc', 'English Breakfast'] as const;
export const pastryChoices = ['Bánh scone', 'Macaron', 'Sandwich nhỏ', 'Bánh ngọt theo mùa'] as const;
export const passTimes = { tea: ['14:00', '15:00', '16:00', '17:00'], pool: ['10:00', '12:00', '14:00', '16:00'],
  both: ['14:00', '15:00', '16:00'] };
const teaSpots = [
  spot('tea-host', 'Trao đổi với nhân viên Trà chiều', [teaLounge.host[0], 1.05, teaLounge.host[1]], teaLounge.hostApproach, [.78, 1.64, .64]),
  spot('tea-seat', 'Ngồi vào bàn trà', [teaLounge.seat[0], .57, -1.03], teaLounge.approach, [1.63, .83, 1.33]),
  spot('tea-menu', 'Xem thực đơn Trà chiều', [teaLounge.table[0] - .36, .85, teaLounge.table[1] + .20], teaLounge.approach, [.44, .28, .38], false),
  spot('tea-service', 'Thưởng thức trà', [teaLounge.table[0] + .22, .94, teaLounge.table[1] + .10], teaLounge.approach, [.47, .31, .4], false),
];
export const mayUse = (state: Snapshot, service: 'tea' | 'pool') =>
  !state.dayPass || state.dayPass.service === 'both' || state.dayPass.service === service;
export const seatedAt = (state: Snapshot) => state.interaction ? undefined : state.poseAnchor;
const entry = spot('entry', 'Bắt đầu tại lối vào', [0, 2.1, 8.1], entrance.outside, [5, 3, 1.8]);
const groundSpots = [
  spot('doors', 'Nhân viên mở cửa', [1.6, 1.03, 6.45], entrance.outside, [1.05, 1.85, .65]),
  spot('desk', 'Trao đổi với lễ tân', [reception.staff[0], 1.05, reception.counter[1]], reception.approach, [4.2, 1.75, 1.14]),
  spot('concierge', 'Hỏi Concierge', [1.64, 1.05, -2.81], [1.64, -2.23], [2.53, 1.56, .85]),
  spot('security', 'Hỏi nhân viên an ninh', [8.06, 1.1, 3.63], [7, 4.19], [.88, 1.65, .74]),
];
const roomSpots: Spot[] = [
  spot('curtain', 'Mở hoặc đóng rèm', [-1.48, 1.52, -6.46], [-1.42, -6.06], [2.16, 2.22, .34]),
  spot('lamp', 'Bật hoặc tắt đèn', [-.61, .9, -4.89], [-.67, -3.88], [.54, .8, .51]),
  spot('tv', 'Bật hoặc tắt Smart TV', [-4.99, 1.14, -.2], [-3.96, .27], [.38, 1.14, 1.89]),
  spot('wardrobe', 'Mở tủ áo', [2.42, 1.12, .09], [2.41, -.85], [2.24, 1.95, .46]),
  spot('minibar', 'Mở minibar', [-.05, .47, -.06], [-.18, -.98], [.89, .57, .47]),
  spot('fridge', 'Mở tủ lạnh', [.57, .45, -.07], [.58, -.97], [.42, .61, .42]),
  spot('tea', 'Xem bộ trà', [-.34, .97, -.08], [-.46, -.98], [.43, .29, .39]),
  spot('espresso', 'Pha espresso', [.46, 1.03, -.13], [.56, -.98], [.43, .37, .37]),
  spot('pillow', 'Chọn gối', [-1.82, .94, -5.49], [-1.11, -5.67], [.55, .34, .5]),
  spot('sofa', 'Ngồi sofa', [-3.76, .64, -1.66], [-3.02, -1.68], [.8, .8, .75]),
  spot('bed', 'Nằm nghỉ', [-2.71, .68, -3.6], [-2.71, -2.59], [2.01, .55, .59]),
  spot('bathdoor', 'Mở cửa phòng tắm', [3.67, 1.02, -2.5], [3.72, -1.74], [1.22, 1.98, .22]),
  spot('tap', 'Bật vòi bồn tắm', [5.01, .95, -6.1], [3.98, -5.93], [.55, .9, .58]),
  spot('shower', 'Bật vòi sen', [5.04, 1.44, -3.95], [4.03, -3.65], [.68, 1.4, .55]),
];
const terraceSpots = [
  spot('ladder', 'Xuống hoặc lên hồ bơi', [rooftop.ladder[0], .32, rooftop.ladder[1]], rooftop.deck, [.54, 1.14, .74]),
  spot('lifeguard', 'Hỏi nhân viên cứu hộ', [8.74, 1.35, .08], [8.33, -.75], [.73, 1.58, .78]),
  spot('attendant', 'Hỏi nhân viên hồ bơi', [-3.94, 1.13, 3.65], [-3.09, 3.21], [.82, 1.62, .77]),
  spot('umbrella', 'Điều chỉnh ô che', [-6.32, 1.06, 3.07], [-6.54, 2.27], [.52, 1.06, .61]),
  spot('sofa', 'Nghỉ trên ghế tắm nắng', [-6.91, .47, 3.28], [-6.66, 2.28], [1.22, .75, .89]),
  spot('bartender', 'Trao đổi với bartender', [rooftop.bar[0], 1.34, -3.69], rooftop.barGuest, [1.98, 1.26, .66]),
  spot('menu', 'Mở menu Sky Bar', [-3.0, 1.08, -2.61], [-3.0, -1.62], [.52, .31, .39]),
  spot('drink', 'Nhận đồ uống', [-4.58, 1.12, -2.63], [-4.56, -1.63], [.55, .41, .48]),
];
export const liftButtons = guestLevels.map(({ id, name }, i) => spot(`lift-${id}`, `Tầng ${physicalFloor[id]} · ${name}`,
  [lift.x + .86, 1.3 + Math.floor(i / 2) * .19, lift.z + .05 - (i % 2) * .245], lift.cabin, [.16, .166, .168], false));
const floorButtons = [
  ...liftButtons,
  spot('lift-open', 'Mở cửa cabin', [lift.x + .86, 1.11, lift.z + .05], lift.cabin, [.16, .166, .166], false),
  spot('lift-close', 'Đóng cửa cabin', [lift.x + .86, 1.11, lift.z - .195], lift.cabin, [.16, .166, .166], false),
];
const roomFixtures = new Set<Target>(roomSpots.map((item) => item.id));
export const drinks = ['Saigon Sunset Cocktail', 'Lemongrass Peach Tea', 'Tropical Mocktail', 'Iced Espresso'] as const;

function anchorSpots(state: Snapshot) {
  return interactionsOn(state.floor).filter((entry) => {
    if (state.water) return entry.type === 'ladder';
    if (state.floor === 5) return entry.id.startsWith('tea-seat') || entry.id.startsWith('seat-tea') ? mayUse(state, 'tea') : mayUse(state, 'pool');
    if (state.floor === 1 || state.fixtures.bathdoor) return true;
    return !['shower','sink','mirror','bath-light','towel'].includes(entry.type);
  }).map((entry) => {
    const at: XYZ = [entry.hit[0], entry.hit[1] - level(state.floor).elevation, entry.hit[2]];
    const land = entry.approach[0].at, point = state.water ? entry.contact.at : land;
    return spot(entry.id as Target, state.interaction === entry.id && ['seat','bed'].includes(entry.type) ? 'Rời vị trí' : entry.label,
      at, [point[0],point[2]], entry.size);
  });
}

export function spots(state: Snapshot): Spot[] {
  if(state.cinematicShot !== undefined) return [];
  if (state.stage === 'architecture') return [entry];
  if (state.stage === 'arrival') return state.returnStage?[]:[groundSpots[0]];
  if (state.stage === 'cabin' && state.staffPhase !== 'IDLE') return state.staffPhase === 'OPEN'
    ? [spot('staff-exit','Bước ra khỏi thang',[staffLift.x,1.2,staffLift.doorZ],staffLift.cabin,[1.45,2,.24],false)] : [];
  if (state.stage === 'cabin') return ['ready','closing','travel'].includes(state.lift.phase)
    ? floorButtons.filter((item) => {
      const floor = floorTarget(item.id);
      return !floor || (!state.dayPass || floor === 1 || floor === 5) && (!state.operations || [1,3,5].includes(floor));
    }) : [];
  const anchored = anchorSpots(state);
  const isIndependent = (item: Spot) => !interactionsOn(state.floor).some((entry) => entry.id === item.id);
  if (state.water) return anchored;
  const canLift = (state.checkedIn || state.dayPass || state.operations || state.management) && state.lift.phase === 'idle';
  const elevator = canLift ? [spot('lift-call', state.floor === 5 ? 'Gọi thang xuống' : 'Gọi thang',
    [lift.callX, 1.39, lift.doorZ + .13], lift.hall, [.31, .43, .26])] : [];
  const staff = (state.floor === 1 || state.management) && state.lift.phase === 'idle'
    ? state.staffPhase === 'OPEN'
      ? [spot('staff-board','Bước vào thang nội bộ',[staffLift.x,1.22,staffLift.doorZ+.06],staffLift.hall,[1.65,1.5,.25],false)]
      : state.staffPhase === 'IDLE'
        ? [spot('staff-reader','Đầu đọc thẻ nhân viên',staffLift.reader,staffLift.hall,[.72,.86,.53])] : []
    : [];
  if (state.management) {
    if (state.floor === 5) return [...staff, spot('mg-pool','Kiểm tra sân thượng',stations['pool-work'].at, stations['pool-work'].approach,[.75,.8,.5])];
    if (state.floor === executiveFloor) return [...staff,
      spot('mg-entry',state.managementDoor?'Đóng cửa phòng họp':'Cửa Executive Boardroom',boardroom.door,
        state.boardroomInside?[2.45,.65]:boardroom.doorHall,[.22,2.21,boardroom.doorSpan]),
      ...officeDoors.map(({room,side,id})=>spot(id,(state.offices?.[id]?'Đóng · ':'Mở · ')+room.vi,
        [room.open[0],1.1,room.open[1]],side?[room.open[0]-.61,room.open[1]]:[room.open[0],room.open[1]-.63])),
      ...(state.managementDoor||state.boardroomInside ? [
        spot('mg-room','Ghế chủ trì',gmSeat.anchor,gmSeat.approach,[.52,.8,.57]),
        ...Object.entries(deskItems).map(([id,at],i) => spot(id as Target,
          ['Laptop giám đốc','Hồ sơ cuộc họp','Tablet phê duyệt','Micro chủ tọa','Điều khiển màn hình','Điện thoại'][i],
          at,gmSeat.approach,i===0?[.16,.45,.55]:[.17,.14,.24])),
        ...seats.flatMap((item,i) => item.agent && assignedExecutive(state,item.agent) ? [spot(`mg-name-${i}`,assignedExecutive(state,item.agent)!,
          [item.anchor[0],.94,item.anchor[2]+Math.cos(item.yaw)*.95],item.approach,[.27,.14,.13])] : []),
        ...seats.filter(item=>!item.agent&&item!==gmSeat).map(item=>spot(`mg-seat-${item.id}`,'Ghế dự phòng '+item.id,
          item.anchor,item.approach,[.52,.73,.55])),
        spot('mg-curtain','Rèm cửa',[-2.4,1.2,boardroom.windowWall+.15],[-2.4,-6.69],[.36,.6,.15]),
      ] : []),
      ];
    if (state.floor !== 1) return [...staff,...elevator,
      spot('locker','Kiểm tra phòng · '+roomLevel(state.floor)?.room,[-1.59,1.1,1.34],state.stage==='suite'?[-2.05,-.49]:[-2.05,2.12],[.46,1.52,.47]),
      spot('facing-lock','Kiểm tra phòng · '+facingRoom(state.floor),[-1.62,1.1,3.28],[-2.05,2.61],[.46,1.52,.32])];
    return [...staff,...elevator,spot('mg-lobby','Kiểm tra lễ tân',stations['reception-work'].at,stations['reception-work'].approach,[.75,.85,.55])];
  }
  if (state.operations) {
    const id = currentStation(state.operations), station = id && stations[id];
    if (!id || !station) return elevator;
    if (station.floor === 3 && state.floor === 3 && !state.door) {
      const room = roomLevel(3)!;
      return [...elevator, spot('locker','Mở cửa phòng '+room.room,[room.roomDoor[0]+.46,1.1,1.34],[room.roomDoor[0],2.12],[.46,1.52,.47])];
    }
    return [...elevator, ...(station.floor === state.floor ? [spot(`op-${id}`,station.label,station.at,station.approach,[.61,.94,.55])] : [])];
  }
  if (state.floor === 1) return [...groundSpots.slice(1), ...anchored, ...elevator,...staff];
  if (state.floor === 5) return [
    ...(mayUse(state, 'pool') ? terraceSpots.filter((item) => isIndependent(item) && (item.id !== 'drink' || state.drink?.phase === 'ready' || state.drink?.phase === 'held')) : []),
    ...(mayUse(state, 'tea') ? teaSpots.filter((item) => isIndependent(item) && (item.id === 'tea-host' ||
      (state.teaSeated ? item.id === 'tea-menu' || item.id === 'tea-service' && state.teaOrder?.phase === 'served' : item.id === 'tea-seat'))) : []),
    ...anchored, ...elevator,
  ];
  if(state.floor===executiveFloor)return elevator;
  if(state.roomId&&!state.suiteId){
    const card=roomById(state.roomId);
    const locks=paRooms.filter(r=>r.floor===state.floor).map(r=>spot(r.roomId===card?.roomId?'locker':`room-key-`+r.roomId as Target,
      (r.roomId===card?.roomId?'Chạm thẻ vào khóa phòng ':'Phòng ')+r.roomId,
      [r.x-r.side*.44,1.05,r.door[1]-r.side*.14],r.approach,[.56,1.5,.31]));
    return [...elevator,...locks,spot('house','Trao đổi với buồng phòng',[-7.25,1.06,1.79],[-7.58,1.04],[.82,1.55,.81])];
  }
  const assignedRoom = roomLevel(state.floor)!;
  const lock = spot('locker', state.door ? 'Cửa phòng ' + (state.roomId??assignedRoom.room) : 'Chạm thẻ vào khóa phòng ' + (state.roomId??assignedRoom.room),
    [assignedRoom.roomDoor[0] + .46, 1.1, 1.34], [assignedRoom.roomDoor[0], state.stage==='suite'?-.49:2.12], [.46, 1.52, .47]);
  return [...elevator, lock, spot('house', 'Trao đổi với buồng phòng', [-7.25, 1.06, 1.79], [-6.76, 2.64], [.82, 1.55, .81]),
    ...(state.door||state.stage==='suite' ? [...roomSpots.filter(isIndependent), ...anchored] : [])];
}
export function currentStation(session: OperationsSession) {
  return session.index === 3 && session.scenario.id === 'SC02' && session.branch || session.scenario.steps[session.index]?.station;
}
const gridStep = .34;
function segmentClear(a: XY, b: XY, free: (p: XY) => boolean, spacing=.009) {
    const count = Math.max(1, Math.ceil(distance(a, b) / spacing));
    for (let i = 1; i <= count; i++) if (!free([lerp(a[0], b[0], i / count), lerp(a[1], b[1], i / count)])) return false;
    return true;
}
export function routeBetween(start: XY, finish: XY, free: (p: XY) => boolean): XY[] {
  const gardenRoute = Math.max(start[1],finish[1])>=apronEdge;
  const gridHeight = gardenRoute ? 114 : 101, pitch = gardenRoute ? 114 : 111;
  const point = (key: number): XY => [-24.08 + (key % pitch) * gridStep, -20.67 + Math.floor(key / pitch) * gridStep];
  const clear = (a: XY, b: XY) => segmentClear(a,b,free,gardenRoute ? .009 : .002);
  if (free(finish) && clear(start, finish)) return [finish];
  if(gardenRoute && free(finish)){
    // Try the actual paved junctions before searching the whole floor. Check
    // every leg against the same obstacles and spacing as a moving person.
    const cross = ([x,z]:XY):XY=>[z>=apronEdge?x:0,promenade];
    const path:XY[]=[];
    let at=start;
    for(const stop of [cross(start),cross(finish),finish]){
      if(distance(at,stop)<.001)continue;
      if(!clear(at,stop))break;
      path.push(stop);
      at=stop;
    }
    if(path.length&&distance(at,finish)<.001)return path;
  }
  const closest = (target: XY, requireLine: boolean) => {
    let id = -1, min = Infinity;
    for (let key = 0; key < pitch * gridHeight; key++) {
      const p = point(key), d = distance(target, p);
      if (d < min && free(p) && (!requireLine || clear(target, p))) { id = key; min = d; }
    }
    return id;
  };
  const begin = closest(start, true), end = closest(finish, false);
  if (begin < 0 || end < 0) return [];
  const frontier = new Set([begin]), cost = new Map([[begin, 0]]), parent = new Map<number, number>();
  const endPoint = point(end);
  while (frontier.size) {
    let node = -1, best = Infinity;
    for (const key of frontier) {
      const rank = cost.get(key)! + distance(point(key), endPoint);
      if (rank < best) { node = key; best = rank; }
    }
    if (node === end) {
      const path = [endPoint];
      while (node !== begin) { node = parent.get(node)!; path.unshift(point(node)); }
      if (free(finish) && clear(endPoint, finish)) path.push(finish);
      const result: XY[] = [];
      for (let i = 0, at = start; i < path.length;) {
        let last = path.length - 1;
        while (last > i && !clear(at, path[last])) last--;
        at = path[last]; result.push(at); i = last + 1;
      }
      return result;
    }
    frontier.delete(node);
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const x = node % pitch + dx, z = Math.floor(node / pitch) + dz;
      if (x < 0 || x >= pitch || z < 0 || z >= gridHeight) continue;
      const next = z * pitch + x, nextCost = cost.get(node)! + Math.hypot(dx, dz) * gridStep;
      if (nextCost >= (cost.get(next) ?? Infinity) || !clear(point(node), point(next))) continue;
      cost.set(next, nextCost); parent.set(next, node); frontier.add(next);
    }
  }
  return [];
}

type MovingCharacter = { at: XY; y: number; heading: number; speed: number };
type Clip = { state: AnimationState; from: XYZ; to: XYZ; yaw: number; look: number; pitch: number; facing: number; time: number; duration: number; complete: () => void };
type Held = { anchor: InteractionAnchor; exit: InteractionAnchor['exit']; seated?: boolean; sleeping?: boolean };

export class Journey {
  constructor(private readonly equipment=new RoomFixtures()) {}
  slots=roofSchedule();
  serviceCapacity(service:DayService,time:string){return available(this.slots[time],service);}
  setLifeguards(time:string,guards:number){
    if(!this.slots[time]||!Number.isSafeInteger(guards)||guards<0||guards>2)return;
    this.slots[time].guards=guards;
    if(!guards&&this.data.water&&this.data.dayPass?.time===time)this.interact('ladder');
    this.patch({});
  }
  delivery?:Delivery;
  liftInUse(){
    return this.data.staffPhase!=='IDLE'||!!this.delivery?.busy||
      this.data.meetingActivity==='prepare'&&this.executiveCrewClock<liftCrewTrip*Math.ceil((this.data.executiveRoster?.length??12)/4);
  }
  private staffTransfer(){
    return this.data.management&&this.work?.trips.find(t=>!t.finished&&cabinLeg(t));
  }
  private returningCabin=false;
  receiveDelivery(){
    const s=this.data;
    if(!s.management||s.floor!==1||s.stage!=='lobby'||!canUseStaffLift(s.staffRole,1)||this.delivery?.active)return false;
    if(this.data.staffFloor!==1||this.data.staffPhase!=='IDLE'||this.staffTransfer())return false;
    this.delivery=new Delivery();
    this.walk([8.17,-8.12]);
    this.patch({});
    return true;
  }
  private waypoint?:{floor:Floor;target:Target};
  planTrip(floor:Floor,target:Target){
    const s=this.data;
    if(s.surface||s.stage==='cabin'||s.stage==='arrival'||s.water||s.operations||s.panel)return false;
    if(floor===s.floor){this.guideTo(target);return true;}
    if(s.management?!canUseStaffLift(s.staffRole,floor):!(floor===1||floor===5&&(s.dayPass||s.checkedIn)||s.keycard&&floor===s.assigned))return false;
    const liftId=s.management?'staff-reader':'lift-call';
    if(!spots(s).some(item=>item.id===liftId))return false;
    this.guideTo(liftId);
    this.waypoint={floor,target};
    this.patch({});
    return true;
  }
  get trip(){return this.waypoint;}
  stopTrip(){this.waypoint=undefined;this.cancelWalk();this.patch({});}
  private resumeTrip(){
    const next=this.waypoint;
    if(!next||this.data.panel||this.data.stage==='cabin'||this.boarding||this.data.staffPhase!=='IDLE'||this.data.lift.phase!=='idle'||this.data.floor!==next.floor)return;
    this.waypoint=undefined;
    if(spots(this.data).some(x=>x.id===next.target))this.guideTo(next.target);
    this.patch({});
  }
  readonly facingDoor=new DoorMotor([facingLeaf]);
  paused=false;
  staffSeconds=0;
  readonly slides=new Map<string,number>();
  readonly watchCamera={x:0,z:0,look:0};
  localView():View{
    const [x,z]=this.actor.at, floor=this.data.floor;
    const room=offices.find(o=>o.floor===floor&&(contained(x,z,o.rect,0)||
      Math.hypot(x-o.door[0],z-o.door[1])<1.1&&Math.cos(this.actor.look)*o.side<0));
    return {floor,room:room?.index,local:true};
  }
  simulationMinute=0;
  serviceTime=0;
  work?:import('./management/simulation/officeWork').Workflow;
  // Defaults to closed until both simulated ledgers agree. No guest details cross into the scene.
  canInspectEmptyRoom?: (id:string)=>boolean;
  observe(view?:View){
    const a=this.data;
    if(!a.management||a.staffRole!=='GENERAL_MANAGER'||a.surface||a.panel||a.stage==='cabin'||
      this.boarding||this.threshold||this.clip||a.cinematicShot!==undefined)return false;
    if(view&&!a.observation)this.keys.clear();
    this.patch({observation:view});
    return true;
  }
  refreshView(){
    if(this.data.observation||this.data.management&&this.data.stage!=='arrival')this.patch({});
  }
  serviceJournal:import('./management/simulation/autonomy').ShiftEvent[]=[];
  private staffCorrection?:StaffFloor;
  private guestCorrection?:Floor;
  readonly suiteDoor=new DoorMotor([suiteLeaf]);
  readonly meetingDoor=new DoorMotor(boardLeaves);
  readonly officeDoors=new Map<string,DoorMotor>(officeDoors.map(({id,leaf})=>[id,new DoorMotor([leaf])]));
  private passWhenOpen?:{door:DoorMotor; next:()=>void};
  private data: Snapshot = initial();
  private readonly listeners = new Set<() => void>();
  private route: XY[] = [];
  private done?: () => void;
  private liftTime = 0;
  private liftStart = 0;
  private liftDoors = 0;
  private drinkSeconds = 0;
  private careSeconds = 0;
  private followTime = 0;
  private turnTimer = 0;
  private pressTimer = 0;
  private poolTimer = 0;
  private clip?: Clip;
  private held?: Held;
  private afterRelease?: () => void;
  private readonly occupied = new Set<string>();
  private officeSeated?: 'brief-seat' | 'executive';
  private bellPath: XY[] = [];
  private bellTimer = 0;
  private boarding = false;
  private teaSeconds = 0;
  private tasteSeconds = 0;
  private zoom = 1;
  private directedLookUntil = 0;
  private stalledFor = 0;
  private threshold?: { time: number; next: () => void };
  private pendingTarget?: Target;
  private soundContext?: AudioContext;
  private foleyNoise?: AudioBuffer;
  private nextStepSound=0;
  private waterSound?: AudioBufferSourceNode;
  sound = false;
  visitMuted=false;
  visitRate=1;
  visitCabin?:{id:string;y:number;open:number};
  managementBob = false;
  managementSensitivity = 1;
  seconds = 0;
  actor: MovingCharacter & { look: number; pitch: number } =
    { at: [...building.arrival], y: level(1).elevation, heading: initialHeading, look: initialHeading, pitch: 0, speed: 0 };
  bellboy: MovingCharacter = { at: [2.45, -2.41], y: level(1).elevation, heading: 0, speed: 0 };
  cabin: { y: number; open: number } = { y: level(1).elevation, open: 0 };
  staffCabin = { y: level(1).elevation, open: 0, elapsed:0, from:1 as StaffFloor };
  executiveBoard?: import('./management/presentation').Slide;
  managementGreeting='Giám đốc';
  speechBubble?:{id:string;text:string};
  private greetingTime=0;
  executiveMotionAt = 0;
  executiveCrewClock = 0;
  executiveSeatingAt = 0;
  readonly executiveReady=new Set<string>();
  readonly executiveWalkers=new Map<string,XY>();
  private staffCallY=0;
  private dispatcherOrigin=level(1).elevation;
  keys = new Set<string>();
  get = () => this.data;
  motion = (): Motion => {
    const { actor, data, held, clip } = this;
    if (clip) return { state: clip.state, progress: clip.time / clip.duration, seat: held?.anchor.seat ?? (this.officeSeated ? 'desk' : undefined), pillowLift: held?.anchor.bed?.support };
    if (this.officeSeated) return { state: data.action ?? 'SITTING', seat: 'desk' };
    if (data.water) return { state: actor.speed > .06 ? data.swimStyle === 'breaststroke' ? 'BREASTSTROKE' : 'SWIM' :
      data.swimStyle === 'float' ? 'FLOAT' : 'TREAD_WATER', speed: actor.speed };
    if (data.pose === 'tea-sip' || data.pose === 'sip') return { state: 'DRINK', seat: held?.anchor.seat };
    if (held) return { state: data.action ?? 'IDLE', seat: held.anchor.seat, pillowLift: held.anchor.bed?.support };
    if (data.action) return { state: data.action, speed: actor.speed };
    if (data.pose === 'press') return { state: 'OPEN_DOOR' };
    return { state: actor.speed > .06 ? this.keys.has('shift') ? 'RUN' : 'WALK' : 'IDLE', speed: actor.speed };
  };
  setSwimStyle = (style: Snapshot['swimStyle']) => { if (this.data.water && !this.clip) this.patch({ swimStyle: style }); };
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private patch(next: Partial<Snapshot>) {
    if(next.suiteId && next.suiteId!==this.data.suiteId){
      next.fixtures=this.equipment.read(next.suiteId);
    }else if(next.fixtures && this.data.suiteId && this.data.stage==='suite' &&
      this.data.keycard && this.data.roomId===this.data.suiteId && !next.stage && !next.floor && !('suiteId' in next)){
      this.equipment.write(this.data.suiteId,next.fixtures);
    }
    this.data = { ...this.data, ...next };
    this.listeners.forEach((callback) => callback());
  }
  reset() {
    this.waypoint=undefined;
    this.delivery=undefined;this.slots=roofSchedule();
    this.returningCabin=false;this.work=undefined;this.paused=false;this.slides.clear();this.staffSeconds=0;
    this.guestCorrection=undefined;this.staffCorrection=undefined;
    this.facingDoor.reset();this.suiteDoor.reset();this.meetingDoor.reset();
    for(const door of this.officeDoors.values())door.reset();
    this.passWhenOpen=undefined;
    this.route = []; this.done = undefined; this.boarding = false; this.bellPath = []; this.bellTimer = 0;
    this.pressTimer = 0; this.poolTimer = 0;
    this.clip = undefined; this.held = undefined; this.afterRelease = undefined; this.occupied.clear(); this.officeSeated = undefined;
    this.stopWaterSound();
    this.teaSeconds = 0; this.tasteSeconds = 0; this.threshold = undefined; this.zoom = 1; this.directedLookUntil = 0;
    this.pendingTarget = undefined;
    this.seconds = 0; this.liftTime = 0; this.liftDoors = 0; this.drinkSeconds = 0; this.careSeconds = 0;
    this.actor = { at: [...building.arrival], y: level(1).elevation, heading: initialHeading, look: initialHeading, pitch: 0, speed: 0 };
    this.bellboy = { at: [2.45, -2.41], y: level(1).elevation, heading: 0, speed: 0 };
    this.cabin = { y: level(1).elevation, open: 0 };
    this.staffCabin = { y: level(1).elevation, open: 0, elapsed:0, from:1 };
    this.executiveBoard = undefined;
    this.executiveMotionAt = 0;
    this.executiveCrewClock = 0;
    this.executiveSeatingAt = 0;
    this.executiveReady.clear();
    this.executiveWalkers.clear();
    this.nextStepSound=0;
    this.staffCallY=0;
    this.keys.clear();
    this.patch({ ...initial(),observation:undefined,roomId:undefined,suiteId:undefined, close: undefined, focus: undefined, panel: undefined, assigned: undefined, scenario: undefined,
      drink: undefined, request: undefined, poolItem: undefined, dayPass: undefined, teaOrder: undefined, teaSeated: undefined,
      destination: undefined, poseAnchor: undefined, action: undefined, interaction: undefined, previewOutfit: undefined, privacy: undefined, operations: undefined,
      management: undefined, returnStage:undefined, managementDoor: undefined, boardroomVisited:undefined,boardroomInside:undefined,offices:undefined,
      surface: undefined, meetingActivity: undefined, managementSpeaker: undefined, managementTraffic: undefined,
      staffRole:undefined, staffDenied:undefined, queuedStaffCall:undefined, staffPhase:'IDLE', staffFloor:1, staffTarget:undefined,greeting:undefined, cinematicShot:undefined,
      managementCurtain:undefined, managementSlide:undefined, managementRoleCard:undefined, executiveSeated:undefined,
      executiveSeatId:undefined,executiveMeetingOpen:undefined,pantryDrink:undefined,executiveRoster:undefined,executiveNoShows:undefined,
      revision: this.data.revision + 1 });
  }
  view(camera: CameraMode, close?: Spot) {
    if (this.data.management && camera!=='follow' && camera!=='exterior') camera='pov';
    if (camera === 'cutaway' || camera === 'floor' || camera === 'rooftop' || camera === 'overview' || camera === 'exterior') this.keys.clear();
    this.patch({ camera, close, revision: this.data.revision + 1 });
  }
  returnToGuest() { this.view(this.data.stage === 'architecture' ? 'overview' : 'follow'); }
  resetCamera() {
    this.actor.look = this.actor.heading;
    this.actor.pitch = 0;
    this.zoom = 1;
    this.returnToGuest();
  }
  toggleCamera() {
    if (this.data.stage !== 'architecture') this.view(this.data.camera === 'pov' || this.data.camera === 'closeup' ? 'follow' : 'pov');
  }
  zoomCamera(scale: number) { this.zoom = Math.max(.62, Math.min(1.52, this.zoom * scale)); }
  getZoom() { return this.zoom; }
  interrupt() {
    if (this.data.camera === 'flythrough') this.view('overview');
    else if (this.data.camera === 'closeup' && !this.data.panel) this.view('pov');
  }
  look(yaw: number, pitch: number) {
    if (this.data.surface) return;
    if (this.data.management) { yaw *= this.managementSensitivity; pitch *= this.managementSensitivity; }
    this.actor.look += yaw;
    this.actor.pitch = Math.max(-.62, Math.min(.53, this.actor.pitch + pitch));
    this.directedLookUntil = this.seconds + 1.2;
  }
  canWalk = (x: number, z: number, swim = this.data.water) => {
    const state = this.data;
    if(state.floor===1&&z>=apronEdge&&(state.stage==='arrival'||this.canCrossEntrance()))return inGarden(x,z);
    const staffBoarding = state.staffPhase === 'BOARDING' || state.staffPhase === 'EXITING';
    if (state.floor === executiveFloor) {
      if(!state.management)return false;
      if(!canUseStaffLift(state.staffRole,state.floor)||!executiveWalkable(x,z,this.meetingDoor.open,staffBoarding)||
        this.meetingDoor.touches(x,z))return false;
      for(const door of this.officeDoors.values())if(door.touches(x,z))return false;
      return true;
    }
    if(roomLevel(state.floor)&&state.roomId&&!state.suiteId){
      if(Math.abs(x)>9.45||Math.abs(z)>5.52)return false;
      if(Math.abs(z)>.835&&x> -6.9&&x<7.9)return false;
      if(contained(x,z,[-7.25,1.79,.5,.5],.2))return false;
      return !contained(x,z,[lift.x,lift.z,lift.w,lift.d],.25)||this.boarding||state.stage==='cabin';
    }
    if(roomLevel(state.floor)){
      if(this.suiteDoor.touches(x,z)||this.facingDoor.touches(x,z))return false;
      if(Math.abs(z-3.39)<.23&&x>-6.25&&x<2.28&&!(state.management&&this.facingDoor.open&&Math.abs(x+2.05)<.54))return false;
      if(z>3.36&&x>-6.25&&x<2.28){
        if(!state.management||!this.facingDoor.open||x<-5.87||x>1.9||z>4.78)return false;
        if(x<-3.3||x>1.08)return false;
      }
    }
    if ((state.floor===1||state.management) && contained(x,z,staffLift.restricted,.21)) return staffBoarding &&
      canUseStaffLift(state.staffRole,1) && Math.abs(x-staffLift.x)<.75 && z>staffLift.z-.76;
    if(state.floor===1&&this.delivery?.active&&this.delivery.y<1.7&&distance([x,z],this.delivery.cart)<.72)return false;
    if(state.floor===1&&z< -4.54)return rearWalkable(x,z,Boolean(state.management&&canUseStaffLift(state.staffRole,1)));
    if(state.floor===1&&state.management&&contained(x,z,[3.44,3.63,.43,.46],.2))return false;
    if(state.management&&state.floor!==1&&passage(x,z))return true;
    if (state.dayPass && state.floor === 5) {
      if (!mayUse(state, 'pool') && (z > .66 || (x < -.48&&z>-.62))) return false;
      if (!mayUse(state, 'tea') && contained(x, z, teaLounge.zone)) return false;
    }
    return walkable(x, z, state.floor, {
      entrance: state.entrance, room: this.suiteDoor.open, bath: Boolean(state.fixtures.bathdoor), lift: this.boarding || state.stage === 'cabin',
    }, swim, Boolean(state.operations));
  };
  startOperations(session: OperationsSession) {
    this.reset();
    this.actor.at = [...staffEntry];
    this.actor.heading = -Math.PI; this.actor.look = -Math.PI;
    this.patch({ stage:'lobby', operations:session, camera:'follow', revision:this.data.revision+1, outfit:session.mode === 'management' ? 'manager' : 'casual' });
  }
  startManagement() {
    this.reset();
    this.patch({ stage:'arrival', management:true, staffRole:'GENERAL_MANAGER', camera:'pov', outfit:'manager', revision:this.data.revision+1 });
  }
  canReachLift(){
    return distance(this.actor.at,staffLift.hall)<1.24&&this.data.stage!=='cabin'&&this.data.stage!=='arrival';
  }
  chooseStaffFloor(physical:number){
    const to=staffDestinations[physical-1];
    const s=this.data;
    if(!Number.isInteger(physical)||!to||s.surface||s.stage!=='cabin'||!canUseStaffLift(s.staffRole,to))return false;
    if(s.staffPhase==='MOVING'){
      if(to===(this.staffCorrection??s.staffTarget))return false;
      this.staffCorrection=to===s.staffTarget?undefined:to;
      this.patch({});return true;
    }
    if(s.staffPhase==='CLOSING'&&to!==s.staffTarget){
      if(to===s.floor){this.patch({staffTarget:undefined});this.setStaffPhase('OPENING');}
      else this.patch({staffTarget:to});
      return true;
    }
    if(to===s.floor||s.stage!=='cabin'||s.staffPhase!=='OPEN'||s.surface||this.boarding||
      !canUseStaffLift(s.staffRole,to)||s.staffFloor!==s.floor||this.staffCabin.open<.99||distance(this.actor.at,staffLift.cabin)>.29)return false;
    this.staffCabin.from=s.staffFloor;
    this.pressTimer=.65;
    this.patch({pose:'press',staffTarget:to});
    this.setStaffPhase('CLOSING');
    return true;
  }
  guideTo(id:Target){
    this.waypoint=undefined;
    const item=spots(this.data).find(p=>p.id===id);
    if(!item||this.data.surface||this.boarding||this.clip||this.data.stage==='cabin'||this.held||this.officeSeated)return;
    this.cancelWalk();
    this.go(item.approach,()=>{this.actor.look=angle(this.actor.at,[item.at[0],item.at[2]]);});
  }
  get selectedStop(){return this.staffCorrection??this.data.staffTarget;}
  approachTarget(id:Target){
    const spot=spots(this.data).find(s=>s.id===id);
    if(!spot||this.data.surface||this.boarding||this.clip)return;
    if(id==='doors'||id==='staff-reader'||id==='mg-entry'){
      const move=()=>{
        this.cancelWalk();
        this.go(spot.approach,()=>{
          this.actor.look=angle(this.actor.at,[spot.at[0],spot.at[2]]);
          this.actor.pitch=-.12;
        });
      };
      if(this.officeSeated)this.leaveOfficeSeat(move);else move();
    }else this.interact(id);
  }
  get seated() { return Boolean(this.officeSeated); }
  setManagementSurface(surface?: ManagementSurface) {
    if (!this.data.management) return;
    this.keys.clear();
    this.passWhenOpen=undefined;
    this.pendingTarget=undefined;
    if(surface&&this.data.greeting!=='lobby')this.cancelWalk();
    this.patch({ surface });
  }
  setManagementScene(meetingActivity: Snapshot['meetingActivity'], managementSpeaker?: string, managementTraffic?: number, executiveMeetingOpen=false) {
    if (!this.data.management) return;
    if (this.data.meetingActivity!==meetingActivity) {
      this.executiveMotionAt=this.seconds;
      if(meetingActivity==='prepare') {this.executiveCrewClock=0;this.executiveSeatingAt=this.seconds;this.dispatcherOrigin=this.staffCabin.y;}
    }
    this.patch({ meetingActivity, managementSpeaker, managementTraffic, executiveMeetingOpen });
  }
  setExecutiveRoster(roster:string[],noShows:string[]) {
    const previous=this.data.executiveRoster;
    const append=previous?.length && previous.length<roster.length && previous.every((id,i)=>id===roster[i]);
    if(!append && roster.join(',')!==previous?.join(',')) {
      this.executiveReady.clear();
      this.executiveWalkers.clear();
      this.executiveCrewClock=0;
      this.executiveSeatingAt=this.seconds;
    }
    this.patch({executiveRoster:roster,executiveNoShows:noShows});
  }
  executiveSlot(id?:string) {
    return seats.find(seat=>seat.agent&&assignedExecutive(this.data,seat.agent)===id)?.agent;
  }
  setExecutiveBoard(slide: NonNullable<Journey['executiveBoard']>) {
    if(this.executiveBoard===slide) return;
    this.executiveBoard=slide;
    this.patch({});
  }
  markExecutiveSeated(id:string) {
    if(this.executiveReady.has(id)) return;
    this.executiveReady.add(id);
    this.patch({});
  }
  present(shot?:number) {
    if (shot !== undefined && (!this.data.management || this.data.floor !== executiveFloor || !(this.data.managementDoor||this.data.boardroomInside) || this.clip || this.data.stage === 'cabin')) return;
    this.keys.clear();
    this.cancelWalk();
    this.patch({ cinematicShot:shot, surface:undefined });
  }
  setSlide(index: number) { this.patch({managementSlide:(index+13)%13}); }
  focusSpeaker() {
    const item = seats.find(seat => seat.agent && assignedExecutive(this.data,seat.agent) === this.data.managementSpeaker);
    if (!item || this.data.floor !== executiveFloor) return;
    this.actor.look = angle(this.actor.at,item.standing);
    this.actor.pitch = -.035;
    this.directedLookUntil=this.seconds+1;
  }
  servePantry(drink: NonNullable<Snapshot['pantryDrink']>) {
    this.patch({pantryDrink:drink,surface:undefined});
    this.play('DRINK',1.15,[this.actor.at[0],this.actor.y,this.actor.at[1]],this.actor.heading,
      () => this.patch({action:undefined}));
  }
  private managementStation(id: Target) {
    const office=this.officeDoors.get(id);
    if(office){this.executiveSound('door');office.toggle();return;}
    if (id === 'mg-entry') {
      this.actor.look = this.data.boardroomInside?Math.PI/2:-Math.PI/2; this.actor.pitch=0;
      if(!this.data.boardroomVisited&&this.data.meetingActivity==='prepare') this.executiveSeatingAt=this.seconds;
      this.executiveSound('door');
      this.meetingDoor.toggle();
      this.play('OPEN_DOOR', .45, [this.actor.at[0],this.actor.y,this.actor.at[1]], this.actor.heading,
        () => this.patch({ action:undefined }));
      return;
    }
    if (id === 'mg-coffee') { this.setManagementSurface('pantry'); return; }
    if (id === 'mg-curtain') { this.patch({managementCurtain:!this.data.managementCurtain}); return; }
    if (id === 'mg-remote') { this.setSlide((this.data.managementSlide ?? 0)+1); return; }
    if (id === 'mg-phone') { this.setManagementSurface('phone'); return; }
    if (id === 'mg-mic') { this.setManagementSurface('meeting'); return; }
    if (id === 'mg-document') { this.executiveSound('paper');this.patch({managementRoleCard:undefined,surface:'document'}); return; }
    if (id.startsWith('mg-name-')) {
      const slot=seats[Number(id.slice(8))]?.agent;
      this.patch({managementRoleCard:slot?assignedExecutive(this.data,slot):undefined,surface:'document'}); return;
    }
    if (id === 'mg-lobby' || id === 'mg-pool') {
      this.patch({ surface:'inspection', focus:id });
      return;
    }
    if (id.startsWith('mg-seat-')) {
      const target=seats.find(item=>item.id===id.slice(8)&&!item.agent);
      if(target) this.sitAtExecutiveSeat(target);
      return;
    }
    if (id !== 'mg-room' && id !== 'mg-desk' && id !== 'mg-tablet') return;
    const surface = id === 'mg-room' ? 'meeting' : 'laptop';
    if (this.officeSeated) { this.setManagementSurface(surface); return; }
    this.sitAtExecutiveSeat(gmSeat,surface);
  }
  private sitAtExecutiveSeat(target:Seat,surface?:ManagementSurface) {
    const [x,height,z]=target.anchor;
    this.officeSeated='brief-seat';
    this.executiveSound('chair');
    this.play('SIT_DOWN',.74,[x,level(executiveFloor).elevation+height-(pelvisHeight-.075)*guestScale,z],target.yaw,
      ()=>this.patch({action:undefined,surface,executiveSeated:true,executiveSeatId:target.id}));
  }
  goToOperation() {
    const state = this.data, session = state.operations;
    if (!session || session.status === 'complete' || session.status === 'playing') return;
    const station = currentStation(session);
    if (!station) return;
    const to = stations[station].floor;
    if (state.stage === 'cabin') { this.interact(`lift-${to}`); return; }
    if (to !== state.floor) { this.interact('lift-call'); return; }
    if (to === 3 && !state.door) { this.interact('locker'); return; }
    this.interact(`op-${station}`);
  }
  runOperation(choice?: number) {
    const session = this.data.operations, id = session && currentStation(session);
    if (!session || !id || session.status !== 'ready' || this.clip || this.data.panel !== 'operation') return;
    const step = session.scenario.steps[session.index];
    if (step.decisions && (choice === undefined || !step.decisions[choice])) return;
    const selected = choice === undefined ? undefined : step.decisions?.[choice];
    const playing: OperationsSession = { ...session, status:'playing', outcome:selected?.outcome ?? session.outcome,
      branch:selected?.branch ?? session.branch, elapsed:this.seconds };
    this.patch({ operations:playing, panel:undefined, privacy:step.cue === 'CHANGE_CLOTHES' });
    const seat = id === 'brief-seat' ? playerMeetingSeat : id === 'executive' ? executiveSeat : undefined;
    const at: XYZ = seat ? [seat[0],level(1).elevation + seat[1] - (pelvisHeight-.075)*guestScale,seat[2]] : [this.actor.at[0],this.actor.y,this.actor.at[1]];
    const firstExecutiveSit = id === 'executive' && !this.officeSeated;
    if (id === 'brief-seat' || id === 'executive') this.officeSeated = id;
    const aim = stations[id].at;
    const facing = id === 'brief-seat' ? Math.PI : id === 'executive' ? 0 : angle(this.actor.at,[aim[0],aim[2]]);
    const perform = () => this.play(step.cue, ['PRESENT_REPORT','CLEAN_ROOM','TAKE_NOTES'].includes(step.cue) ? 2.2 : 1.22, at,facing, () => {
        const index = playing.index + 1, complete = index >= session.scenario.steps.length;
        this.patch({ operations:{...playing,index,status:complete ? 'complete' : 'route'}, action:undefined, privacy:false,
          outfit:step.cue === 'CHANGE_CLOTHES' ? session.uniform : this.data.outfit });
      });
    if (firstExecutiveSit) this.play('SIT_DOWN',.8,at,facing,perform);
    else perform();
    if (id === 'brief-screen' || id === 'executive') this.view('closeup',spot(`op-${id}`,stations[id].label,aim,stations[id].approach));
    else this.view('follow');
  }
  private leaveOfficeSeat(next: () => void) {
    if (!this.officeSeated) { next(); return; }
    const [x,z] = this.data.management ? (seats.find(item=>item.id===this.data.executiveSeatId) ?? gmSeat).exit : stations[this.officeSeated].approach;
    this.play('STAND_UP',.76,[x,level(this.data.floor).elevation,z],this.actor.heading,() => {
      this.officeSeated = undefined; this.patch({ action:undefined, executiveSeated:false, executiveSeatId:undefined }); next();
    });
  }
  routeGuide() { return this.route; }
  cancelWalk() {
    if (this.boarding || this.clip) return;
    this.route = []; this.done = undefined;
    if (this.data.destination) this.patch({ destination: undefined });
  }
  private playerCanWalk = (x: number, z: number) => {
    if(this.data.floor===executiveFloor && this.data.meetingActivity==='prepare' && this.data.managementSpeaker &&
      seats.some(seat=>seat.agent&&assignedExecutive(this.data,seat.agent)===this.data.managementSpeaker &&
        distance([x,z],seat.standing)<.43 && distance(this.actor.at,seat.standing)>=distance([x,z],seat.standing))) return false;
    const separation = distance(this.bellboy.at, [x, z]);
    return this.canWalk(x, z) && (!this.data.bell || this.data.stage === 'suite' || this.boarding || separation >= .44 ||
      separation > distance(this.bellboy.at, this.actor.at));
  };
  private play(state: AnimationState, duration: number, destination: XYZ, facing: number, complete: () => void) {
    this.route = []; this.done = undefined; this.actor.speed = 0;
    this.clip = { state, duration, from: [this.actor.at[0],this.actor.y,this.actor.at[1]], to: destination,
      yaw: this.actor.heading, look:this.actor.look, pitch:this.actor.pitch, facing, time: 0, complete };
    this.patch({ action: state, destination: undefined });
  }
  private approach(anchor: InteractionAnchor) {
    if (anchor.occupiedBy || this.occupied.has(anchor.id) || this.data.water && anchor.allowed !== 'either') return;
    const approaches = this.data.water ? [anchor.contact] : anchor.approach;
    const points = approaches.filter(({ at }) => this.playerCanWalk(at[0],at[2])).sort((a,b) =>
      distance(this.actor.at,[a.at[0],a.at[2]]) - distance(this.actor.at,[b.at[0],b.at[2]]));
    for (const position of points) {
      const at: XY = [position.at[0], position.at[2]];
      const arrive = () => {
        if (distance(this.actor.at, at) > anchor.radius) return;
        if (anchor.type === 'ladder') { this.useLadder(anchor); return; }
        this.occupied.add(anchor.id);
        const facing = position.yaw ?? 0;
        let exit = position;
        if (anchor.type === 'bed' && position === anchor.approach[0]) exit = anchor.exit;
        this.held = { anchor, exit };
        this.patch({ interaction: anchor.id, panel: undefined, poseAnchor: undefined });
        if (anchor.type === 'bed' && anchor.bed) {
          const mattress = anchor.bed.mattress, atEdge = anchor.bed.edge.at;
          const side = position !== anchor.approach[0];
          const edge: XYZ = side ? [position.at[0] + (mattress.at[0] - position.at[0]) * .34, atEdge[1],position.at[2]] : atEdge;
          this.held.exit = {...exit, yaw: side ? angle([edge[0],edge[2]],at) : anchor.bed.edge.yaw};
          this.held.seated = true;
          this.view('follow');
          this.play('SIT_DOWN', .78, edge, this.held.exit.yaw ?? 0, () => {
            this.patch({ pose:'sit' });
            this.play('LIE_DOWN', 1.48, mattress.at, mattress.yaw ?? 0, () => {
              if (this.held) this.held.sleeping = true;
              this.patch({ action:'LYING', pose:'rest' });
            });
          });
        } else if (anchor.type === 'seat') {
          this.held.seated = true;
          this.view('follow');
          this.play('SIT_DOWN', .82, anchor.contact.at, anchor.contact.yaw ?? 0, () => {
            this.patch({ action:'SITTING', pose:'sit', teaSeated: anchor.id === 'tea-seat' });
            if(anchor.id==='seat-cabana')this.openBill('shop');
          });
        } else {
          this.useFixture(anchor, facing);
        }
      };
      this.view('follow');
      if (distance(this.actor.at,at) <= anchor.radius * .48) { this.cancelWalk(); arrive(); return; }
      if (this.go(at, arrive)) return;
    }
  }
  private release(next?: () => void) {
    if (this.clip) { if (this.held) this.afterRelease = () => this.release(next); return; }
    const held = this.held;
    if (!held) { next?.(); return; }
    const finish = () => {
      this.occupied.delete(held.anchor.id);
      this.held = undefined;
      this.patch({ interaction: undefined, action: undefined, pose: 'stand', teaSeated: false, poseAnchor: undefined, panel: undefined, previewOutfit: undefined });
      next?.();
    };
    const { anchor, exit } = held;
    if (anchor.type === 'shower') {
      this.patch({ fixtures: { ...this.data.fixtures, shower: false }, outfit: 'bathrobe', panel: undefined });
      this.stopWaterSound();
      this.play('DRY_OFF', 1, exit.at, exit.yaw ?? this.actor.heading, finish);
    } else if (anchor.type === 'wardrobe') {
      this.patch({ fixtures: { ...this.data.fixtures, wardrobe: false }, panel: undefined });
      this.play('CLOSE_DOOR', .62, exit.at, exit.yaw ?? this.actor.heading, finish);
    } else if (held.sleeping && anchor.bed) {
      const edge: XYZ = distance([exit.at[0],exit.at[2]],[anchor.exit.at[0],anchor.exit.at[2]]) < .4 ? anchor.bed.edge.at :
        [exit.at[0] + (anchor.bed.mattress.at[0] - exit.at[0]) * .34, anchor.bed.edge.at[1], exit.at[2]];
      this.play('WAKE_UP', 1.23, edge, exit.yaw ?? 0, () => this.play('STAND_UP', .75, exit.at, exit.yaw ?? 0, finish));
    } else if (held.seated) this.play('STAND_UP', .75, exit.at, anchor.contact.yaw ?? this.actor.heading, finish);
    else finish();
  }
  endActivity() { this.release(); }
  sleep() { if (this.held?.sleeping && !this.clip) this.patch({ action: this.data.action === 'SLEEPING' ? 'LYING' : 'SLEEPING' }); }
  previewOutfit(outfit: Outfit) {
    if (this.data.panel === 'wardrobe' && guestOutfits.includes(outfit)) this.patch({ previewOutfit: outfit });
  }
  confirmOutfit() {
    const outfit = this.data.previewOutfit;
    if (!outfit || this.held?.anchor.type !== 'wardrobe' || this.clip) return;
    this.patch({ panel: undefined, privacy: true });
    const { at, yaw } = this.held.exit;
    this.play('CHANGE_CLOTHES', .93, at, yaw ?? 0, () => { this.patch({ outfit, privacy: false, previewOutfit: undefined }); this.release(); });
  }
  private useFixture(anchor: InteractionAnchor, facing: number) {
    const location = anchor.contact.at;
    if (anchor.type === 'wardrobe') {
      this.patch({ fixtures:{ ...this.data.fixtures, wardrobe:true } });
      this.play('OPEN_DOOR', .72, location, facing, () => {
        this.patch({ panel:'wardrobe', action:'IDLE' });
        this.view('closeup', { ...spot('wardrobe','Tủ áo',[anchor.hit[0],anchor.hit[1]-level(this.data.floor).elevation,anchor.hit[2]],this.actor.at) });
      });
    } else if (anchor.type === 'shower') {
      this.patch({ fixtures:{ ...this.data.fixtures, shower:true, 'bath-light':true }, outfit:'bathrobe' });
      this.startWaterSound();
      this.play('OPEN_DOOR', .71, location, facing, () => this.patch({ panel:'bath', action:'SHOWER' }));
    } else if (anchor.type === 'mirror') {
      this.patch({ fixtures:{ ...this.data.fixtures, mirror:!this.data.fixtures.mirror } });
      this.play('OPEN_DOOR',.55,location,facing,()=>this.patch({ panel:'mirror',action:'IDLE' }));
    } else {
      if (anchor.type === 'bath-light') this.patch({ fixtures:{ ...this.data.fixtures, 'bath-light': !this.data.fixtures['bath-light'] } });
      this.play(anchor.type === 'towel' ? 'DRY_OFF' : anchor.type === 'sink' ? 'SHOWER' : 'OPEN_DOOR',
        anchor.type === 'sink' ? 1.6 : .68,location,facing,() => {
          if (anchor.type === 'towel') this.patch({ outfit:'bathrobe' });
          this.release();
        });
    }
  }
  private useLadder(anchor: InteractionAnchor) {
    const entering = !this.data.water, y = level(5).elevation, [x,z] = rooftop.ladder;
    const direction = entering ? Math.PI/2 : -Math.PI/2;
    this.view('follow');
    const steps: XYZ[] = poolSteps.map((step) => [x+step.x,y+step.y+.037,z]);
    if (!entering) steps.reverse();
    const destinations: XYZ[] = [...steps, entering ? [poolEntry[0],y+poolEntry[1],poolEntry[2]] : anchor.exit.at];
    const next = () => {
      const position = destinations.shift();
      if (position) this.play(entering ? 'ENTER_POOL' : 'EXIT_POOL', .35, position, direction, next);
      else if (entering) {
        this.actor.look = direction; this.actor.pitch = 0;
        this.patch({ water:true, pose:'swim', action:undefined });
      }
      else {
        this.patch({ water:false, pose:'stand' });
        this.play('DRY_OFF', .86, anchor.exit.at, 0, () => this.patch({ action:undefined }));
      }
    };
    if (entering && this.data.outfit !== 'swimwear') this.patch({ outfit:'swimwear' });
    next();
  }
  private go(to: XY, done?: () => void) {
    this.route = routeBetween(this.actor.at, to, ([x, z]) => this.playerCanWalk(x, z));
    this.stalledFor = 0;
    this.done = this.route.length ? done : undefined;
    this.patch({ destination: this.route.at(-1) });
    return this.route.length > 0;
  }
  private step(p: XY, seconds: number, speed: number, actor: MovingCharacter = this.actor, collision = true) {
    const span = distance(actor.at, p);
    if (span < .001) { actor.speed = 0; return; }
    const used = Math.min(1, seconds * speed / span);
    const x = lerp(actor.at[0], p[0], used), z = lerp(actor.at[1], p[1], used);
    if (collision && !segmentClear(actor.at, [x, z], ([px, pz]) =>
      actor === this.actor ? this.playerCanWalk(px, pz) : this.canWalk(px, pz))) { actor.speed = 0; return; }
    const desired = angle(actor.at, p);
    actor.heading += Math.atan2(Math.sin(desired - actor.heading), Math.cos(desired - actor.heading)) * Math.min(1, seconds * 13);
    actor.speed = seconds > 0 ? span * used / seconds : 0;
    actor.at = [x, z];
  }
  private canGreetAtDoor() {
    return !this.data.greeting && distance(this.actor.at,entrance.outside)<=.85;
  }
  canCrossEntrance(){
    const s=this.data;
    return s.floor===1 && s.entrance && !s.panel && !s.observation && !s.surface &&
      (s.stage==='lobby'||s.stage==='assigned'||s.stage==='reception'||(s.stage==='arrival'&&!!s.returnStage));
  }
  crossEntrance(){
    if(!this.canCrossEntrance())return;
    if(!['follow','pov'].includes(this.data.camera))this.returnToGuest();
    this.walk(this.data.returnStage?entrance.inside:[0,9.75]);
  }
  visitGarden() {
    if(this.data.stage!=='arrival'||this.data.panel||this.data.observation||
      (!this.data.returnStage&&(this.data.greeting||this.data.entrance)))return;
    if(!this.data.management)this.view('exterior');
    this.walk(gardenStop);
  }
  walk(at: XY) {
    if(this.data.observation)return;
    if (this.data.surface || this.data.cinematicShot !== undefined) return;
    if (this.officeSeated && !this.clip) { this.leaveOfficeSeat(() => this.walk(at)); return; }
    if (this.held || this.clip) { this.release(() => this.walk(at)); return; }
    if (this.data.stage === 'architecture' || this.data.panel || this.boarding || this.data.stage === 'cabin') return;
    this.passWhenOpen=undefined;
    if (this.data.camera === 'closeup' || this.data.camera === 'floor' || this.data.camera === 'rooftop') this.view('follow');
    this.standFromTea();
    if (this.data.pose !== 'stand' && !this.data.water) this.patch({ pose: 'stand' });
    this.go(at);
  }
  interact(id: Target) {
    if(this.data.observation)return;
    if (this.data.surface || this.data.cinematicShot !== undefined || this.data.management && this.clip) return;
    if(id==='ladder'&&!this.data.water&&this.data.dayPass&&!this.slots[this.data.dayPass.time]?.guards){
      this.patch({panel:'lifeguard'});return;
    }
    const floor=floorTarget(id);
    if(floor===executiveFloor)return;
    if(floor&&this.data.stage==='cabin'&&this.data.staffPhase==='IDLE'&&
      (!this.data.dayPass||floor===1||floor===5)&&(!this.data.operations||[1,3,5].includes(floor))){
      if(this.data.lift.phase==='closing'){
        if(floor===this.data.floor)this.setLift('opening',floor);
        else this.patch({lift:{...this.data.lift,to:floor}});
        return;
      }
      if(this.data.lift.phase==='travel'){this.guestCorrection=floor===this.data.lift.to?undefined:floor;return;}
    }
    const selected = spots(this.data).find((item) => item.id === id);
    if (!selected || this.boarding) return;
    if(id==='staff-reader'&&!canUseStaffLift(this.data.staffRole,this.data.floor)){
      this.patch({staffDenied:true});return;
    }
    if(this.data.management){
      if((id==='staff-reader'||id==='staff-board')&&!this.canReachLift())return;
      if(id==='mg-entry'&&distance(this.actor.at,[boardroom.door[0],boardroom.door[2]])>1.78)return;
      if(id==='doors'&&!this.canGreetAtDoor())return;
      if(this.data.staffPhase!=='IDLE'&& !id.startsWith('staff-'))return;
    }
    this.passWhenOpen=undefined;
    if(id==='locker'&&this.data.stage==='suite'&&this.suiteDoor.open)this.suiteDoor.request(true);
    if (this.threshold) { this.pendingTarget = id; return; }
    if (this.clip && this.data.operations) return;
    if (this.officeSeated) {
      if (id === `op-${this.officeSeated}` || this.data.management &&
          this.data.executiveSeatId===gmSeat.id && (id === 'mg-room' || Object.prototype.hasOwnProperty.call(deskItems,id))) this.activate(selected);
      else this.leaveOfficeSeat(() => this.interact(id));
      return;
    }
    if (this.held || this.clip) {
      if (this.held?.anchor.id === id) { this.release(); return; }
      if (!['tea-menu','tea-service'].includes(id)) { this.release(() => this.interact(id)); return; }
    }
    if (this.data.stage === 'architecture') {
      this.patch({ stage: 'arrival', camera: 'follow', revision: this.data.revision + 1 });
      return;
    }
    if (this.data.panel && id !== 'desk') this.patch({ panel: undefined });
    // A destination outside a closed room must route through its actual doorway first.
    if(id==='facing-lock'&&this.actor.at[1]>3.39)selected.approach=[-1.88,4.09];
    if(this.data.stage==='suite'&&(id==='lift-call'||id==='house')){
      if(!this.suiteDoor.open){
        this.goViaDoor(this.suiteDoor,[-2.05,-.49],id);
        return;
      }
      this.suiteDoor.request(true);
    }
    if(this.data.floor===executiveFloor){
      const office=officeDoors.find(item=>item.id===id);
      if(office&&contained(...this.actor.at,office.room.rect)){
        selected.approach=office.side?[office.room.open[0]+1.12,office.room.open[1]+.2]:[office.room.open[0]+.53,4.16];
      }
      if(this.data.boardroomInside&&!this.meetingDoor.open&&['mg-coffee','staff-reader','staff-board',...this.officeDoors.keys()].includes(id)){
        this.goViaDoor(this.meetingDoor,[2.45,.65],id);return;
      }
      for(const {room,side,id:officeId} of officeDoors){
        const motor=this.officeDoors.get(officeId)!;
        const inside=contained(...this.actor.at,room.rect);
        if(!motor.open&&id!==officeId&&inside!==contained(...selected.approach,room.rect)){
          const offset=inside?1.12:-.61;
          this.goViaDoor(motor,side?[room.open[0]+offset,room.open[1]+(inside?.2:0)]:[room.open[0]+(inside?.53:0),room.open[1]+(inside?.79:-.63)],id);
          return;
        }
      }
    }
    const service = interactionsOn(this.data.floor).find((entry) => entry.id === id);
    if (service) { this.approach(service); return; }
    if (!['tea-seat', 'tea-menu', 'tea-service'].includes(id)) this.standFromTea();
    const range = this.data.water ? .77 : id==='locker'||id==='mg-entry'||this.officeDoors.has(id) ? .18 : .61;
    if (selected.auto && distance(this.actor.at, selected.approach) > range) {
      this.view('follow');
      this.patch({ pose: this.data.water ? 'swim' : 'stand' });
      this.go(selected.approach, () => { if (distance(this.actor.at, selected.approach) < range) this.activate(selected); });
    } else { this.cancelWalk(); this.activate(selected); }
  }
  useNearest() {
    if (this.data.focus) this.interact(this.data.focus);
  }
  private goViaDoor(door:DoorMotor,at:XY,id:Target){
    const open=()=>{
      if(distance(this.actor.at,at)>.35)return;
      door.request(true);
      this.passWhenOpen={door,next:()=>this.interact(id)};
    };
    if(distance(this.actor.at,at)<.15)open();else this.go(at,open);
  }
  private face(spot: Spot, mode: CameraMode = 'closeup') {
    if (this.data.management&&spot.id!=='doors') return;
    this.actor.look = angle(this.actor.at, [spot.at[0], spot.at[2]]);
    this.actor.pitch = 0;
    this.view(mode, spot);
  }
  closePanel() {
    const before = this.data.panel;
    if (before && ['wardrobe','bath','mirror'].includes(before)) { this.release(); this.view('follow'); return; }
    this.patch({ panel: undefined });
    if (before === 'doorman' && this.data.stage === 'arrival') {
      this.view('follow');
      this.threshold = { time: this.seconds + .37, next: () => { this.go(entrance.inside); } };
    } else if (before === 'confirmed' && this.data.stage === 'assigned') {
      this.view('follow');
      this.go(lift.hall);
    } else if (before === 'day-pass') {
      this.view('follow');
      this.go(lift.hall);
    } else if (this.data.camera === 'closeup') this.view('pov');
  }
  dismissPanel() {
    if (this.held) { this.release(); this.view('follow'); return; }
    this.patch({ panel: undefined });
    if (this.data.camera === 'closeup') this.view('pov');
  }
  openBill(panel:'ledger'|'shop'='ledger'){
    if(this.data.management||this.data.operations||this.data.stage==='architecture'||this.data.stage==='cabin')return;
    this.keys.clear();this.patch({panel});
  }
  // Access is derived solely from a committed receipt and handoff in this guest's session.
  reconcileGuest(id:string,handoff=false){
    const b=counter.read().book,f=counter.own().find(x=>x.id===id);
    if(!f||!b||this.data.management||this.data.operations)return;
    const r=roomById(f.room),keycard=cardValid(b,f);
    if(f.state==='in'&&r){
      const changed=this.data.roomId!==r.roomId;
      if(changed)this.suiteDoor.reset();
      if(changed||this.data.keycard!==keycard||handoff)this.patch({assigned:r.floor,checkedIn:true,roomId:r.roomId,keycard,
       ...(changed?{door:false,suiteId:undefined,fixtures:{}}:{}),
       ...(handoff?{stage:'assigned',bell:true,panel:'confirmed',scenario:'walk-in'}:{})});
    }else if(f.ticket&&validPass(b,f)&&!this.data.dayPass){
      this.patch({dayPass:{service:f.ticket,people:f.people,time:f.slot!},...(handoff?{panel:'day-pass',stage:'lobby'}:{})});
    }else if(f.ticket&&!validPass(b,f)&&this.data.dayPass)this.patch({dayPass:undefined});
    else if(f.state==='closed'&&this.data.checkedIn){
      this.suiteDoor.reset();
      this.patch({assigned:undefined,keycard:false,checkedIn:false,bell:false,door:false,stage:'lobby',scenario:undefined,
       fixtures:{},roomId:undefined,suiteId:undefined,request:undefined,panel:'reception'});
    }
  }
  // Legacy commands no longer grant a room or pass. Training scripts must complete the desk flow.
  chooseScenario(scenario:'reserved'|'walk-in'|'day'){
    if(this.data.panel==='reception')this.patch({scenario});
  }
  issueDayPass(_service:DayService,_people:number,_time:string){return false;}
  guideOnRoof(service: 'tea' | 'pool') {
    if (this.data.floor !== 5 || !mayUse(this.data, service)) return;
    this.patch({ panel: undefined });
    if (service === 'tea') this.interact('tea-host');
    else this.walk(rooftop.deck);
  }
  sitForTea() {
    if (this.data.floor !== 5 || !mayUse(this.data, 'tea')) return;
    this.interact('tea-seat');
  }
  orderTea(tea: string, pastry: string) {
    if (!this.data.teaSeated || this.data.panel !== 'tea-menu' ||
        !teaChoices.some((choice) => choice === tea) || !pastryChoices.some((choice) => choice === pastry)) return;
    this.teaSeconds = 0;
    this.patch({ teaOrder: { tea, pastry, phase: 'preparing' }, panel: undefined });
    this.view('follow');
  }
  tasteTea() {
    if (!this.data.teaSeated || this.data.teaOrder?.phase !== 'served') return;
    this.tasteSeconds = 1.7;
    this.patch({ pose: 'tea-sip', panel: undefined });
    this.view('follow');
  }
  standFromTea() {
    if (!this.data.teaSeated) return;
    this.tasteSeconds = 0;
    this.release();
  }
  preference(value: Snapshot['preference']) {
    if (this.data.panel === 'reception' && this.data.scenario === 'walk-in')
      this.patch({ preference: { ...this.data.preference, ...value } });
  }
  recommended(): Floor {
    const choice = this.data.preference;
    return choice.floor ?? (choice.outlook === 'river' || choice.feature === 'bath' ? 3 : 2);
  }
  confirmRoom(_id:string){return false;}
  confirm(_floor:Floor){return false;}
  checkOut(){return false;}
  order(name: string) {
    if (this.data.floor !== 5 || this.data.panel !== 'menu' || !drinks.some((drink) => drink === name)) return;
    this.drinkSeconds = 0;
    this.patch({ drink: { name, phase: 'mixing' }, panel: undefined });
    this.view('follow');
  }
  requestCare() {
    if (this.data.floor === 1 || this.data.floor === 5 || this.data.request && this.data.request.phase < 3) return;
    this.careSeconds = 0;
    this.patch({ request: { phase: 0 }, panel: 'care' });
  }
  changeSound() {
    this.sound = !this.sound;
    if (this.sound) {
      try { this.soundContext ??= new AudioContext(); void this.soundContext.resume().then(() => { if (this.data.fixtures.shower) this.startWaterSound(); }); }
      catch { this.sound = false; }
    } else this.stopWaterSound();
    return this.sound;
  }
  dispose() { this.stopWaterSound(); this.foleyNoise=undefined; if (this.soundContext) { void this.soundContext.close(); this.soundContext = undefined; } }
  executiveSound(kind:'door'|'chair'|'paper'|'step') {
    const audio=this.soundContext;
    if(!this.sound || audio?.state!=='running') return;
    if(!this.foleyNoise) {
      this.foleyNoise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
      const samples=this.foleyNoise.getChannelData(0);
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    }
    const [frequency,length,volume]={
      door:[390,.33,.054],chair:[260,.24,.057],paper:[1770,.18,.045],step:[165,.12,.041],
    }[kind];
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(), gain=audio.createGain(), now=audio.currentTime;
    source.buffer=this.foleyNoise;
    filter.type='bandpass'; filter.frequency.value=frequency; filter.Q.value=.74;
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(volume,now+length*.16);
    gain.gain.exponentialRampToValueAtTime(.0001,now+length);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(now,Math.random()*.42);source.stop(now+length);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
  }
  private startWaterSound() {
    const audio = this.soundContext;
    if (!this.sound || audio?.state !== 'running' || this.waterSound) return;
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    const buffer = audio.createBuffer(1,audio.sampleRate,audio.sampleRate), samples = buffer.getChannelData(0);
    for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
    source.buffer=buffer; source.loop=true; filter.type='bandpass'; filter.frequency.value=1180; filter.Q.value=.44; gain.gain.value=.044;
    source.connect(filter).connect(gain).connect(audio.destination); source.start(); this.waterSound=source;
  }
  private stopWaterSound() { this.waterSound?.stop(); this.waterSound?.disconnect(); this.waterSound=undefined; }
  private ring() {
    const audio = this.soundContext;
    if (!this.sound || audio?.state !== 'running') return;
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.frequency.setValueAtTime(784, audio.currentTime);
    gain.gain.setValueAtTime(.0001, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.085, audio.currentTime + .032);
    gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .55);
    tone.connect(gain); gain.connect(audio.destination); tone.start(); tone.stop(audio.currentTime + .56);
  }
  private setLift(phase: LiftPhase, to = this.data.lift.to) {
    this.liftTime = 0; this.liftDoors = this.cabin.open;
    this.patch({ lift: { ...this.data.lift, phase, to } });
  }
  private activate(target: Spot) {
    const { id } = target;
    if(id.startsWith('room-key-')){this.patch({panel:'concierge'});return;}
    if (this.data.management && id.startsWith('mg-')) { this.managementStation(id); return; }
    if (id === 'staff-reader') {
      if(this.delivery?.busy)return;
      if (!canUseStaffLift(this.data.staffRole,this.data.floor)) { this.patch({staffDenied:true}); return; }
      if(this.staffTransfer()){
        this.patch({queuedStaffCall:true});
        return;
      }
      this.actor.look=angle(this.actor.at,[staffLift.reader[0],staffLift.reader[2]]); this.actor.pitch=-.14;
      this.patch({pose:'press',staffDenied:false}); this.pressTimer=.8;
      this.staffCallY=this.staffCabin.y;
      this.setStaffPhase('CALLED'); return;
    }
    if (id === 'staff-board') {
      if (!canUseStaffLift(this.data.staffRole,this.data.floor) || this.data.staffPhase !== 'OPEN' ||
        distance(this.actor.at,staffLift.hall)>1.25) return;
      this.boarding=true;
      this.setStaffPhase('BOARDING');
      this.route=[[...staffLift.boarding],[...staffLift.cabin]];
      this.done=() => {
        this.boarding=false;
        this.patch({stage:'cabin'});
        // The final boarding step must not steer the POV back toward the rear wall.
        this.actor.speed=0;
        this.actor.look=Math.PI/2; this.actor.pitch=-.20;
        this.setStaffPhase('OPEN');
      };
      return;
    }
    if(id==='staff-exit'){
      if(this.data.stage!=='cabin'||this.data.staffPhase!=='OPEN'||this.staffCabin.open<.99||this.data.staffFloor!==this.data.floor)return;
      this.boarding=true;
      this.setStaffPhase('EXITING');
      this.route=[[...staffLift.boarding],[...staffLift.hall]];
      this.done=()=>{
        this.boarding=false;
        this.actor.look=0;this.actor.pitch=0;
        this.patch({stage:this.data.floor===1?'lobby':this.data.floor===5?'roof':'corridor',staffTarget:undefined});
        this.setStaffPhase('RELEASE');
      };
      return;
    }
    const operations = this.data.operations;
    if (operations && id === 'op-' + currentStation(operations) && operations.status !== 'playing') {
      this.actor.look = angle(this.actor.at,[target.at[0],target.at[2]]);
      this.patch({ panel:'operation', operations:{...operations,status:'ready'} });
      if (id === 'op-executive') this.view('closeup', target);
      return;
    }
    const to = floorTarget(id);
    if (to) {
      if (this.data.dayPass && to !== 1 && to !== 5) return;
      if (operations && ![1,3,5].includes(to)) return;
      if (to === this.data.floor) { this.setLift('arriving', to); return; }
      this.liftStart = this.cabin.y; this.setLift('closing', to);
      this.pressTimer = .65; this.patch({ pose: 'press', panel: undefined }); this.view('pov');
      return;
    }
    switch (id) {
      case 'doors':
        if (this.data.stage !== 'arrival'||this.data.greeting)return;
        this.cancelWalk();
        if(this.data.management){
          this.face(target,'pov');
          this.greetingTime=this.seconds;
          this.patch({greeting:'bow'});
          return;
        }
        this.face(target, 'pov'); this.patch({ panel: 'doorman', entrance: true }); return;
      case 'desk':
        this.face(target, 'pov');
        this.patch({ panel: this.data.dayPass ? 'day-pass' : this.data.checkedIn ? 'confirmed' : 'reception',
          stage: this.data.dayPass ? 'lobby' : this.data.checkedIn ? 'assigned' : 'reception',
          scenario: this.data.scenario === 'day' && !this.data.dayPass ? undefined : this.data.scenario });
        return;
      case 'lift-call':
        this.face(target); this.liftStart = this.cabin.y; this.setLift('calling', this.data.floor); return;
      case 'lift-open': this.setLift('opening', this.data.floor); return;
      case 'lift-close': this.liftTime = 0; this.liftDoors = this.cabin.open; this.setLift('closing', this.data.floor); return;
      case 'facing-lock':
        if(this.data.management&&roomLevel(this.data.floor)&&canUseStaffLift(this.data.staffRole,this.data.floor)){
          if(this.actor.at[1]>3.39){this.go([-2.05,2.55],()=>this.facingDoor.request(false));return;}
          this.facingDoor.toggle();
          if(this.facingDoor.opening)this.passWhenOpen={door:this.facingDoor,next:()=>this.go([-1.95,4.04])};
        }
        return;
      case 'locker': {
        this.face(target);
        const onAssignment = operations && currentStation(operations) === 'guest-room' && this.data.floor === 3;
        if (!onAssignment && !this.data.management && (!this.data.keycard || this.data.assigned !== this.data.floor)) {
          this.patch({ panel: 'concierge' }); return;
        }
        if(this.data.roomId&&!this.data.suiteId){
          const r=roomById(this.data.roomId);
          if(!r||r.floor!==this.data.floor||!this.data.keycard||distance(this.actor.at,r.approach)>.22)return;
          // Switch to the high-detail local frame at the very same threshold.
          // For a front room, both axes and yaw reverse. Keep the normal offset in metres.
          this.actor.at=[-2.05-r.side*(this.actor.at[0]-r.x),1.2-r.side*(this.actor.at[1]-r.door[1])];
          if(r.side>0)this.actor.heading+=Math.PI;
          this.actor.look=Math.PI;
          this.patch({suiteId:r.roomId,bell:false});
        }
        this.suiteDoor.toggle();
        if(!this.suiteDoor.opening||this.data.stage==='suite'){this.view('follow');return;}
        this.pressTimer = .66;
        this.patch({pose:'press'});
        this.passWhenOpen={door:this.suiteDoor,next:()=>this.go([-2.05,-.49],()=>this.view('follow'))};
        return;
      }
      case 'drink':
        if (this.data.drink?.phase === 'ready') this.patch({ drink: { ...this.data.drink, phase: 'held' }, panel: 'refreshment' });
        else if (this.data.drink?.phase === 'held') this.sip();
        return;
      case 'house': this.face(target); this.patch({ panel: 'housekeeper' }); return;
      case 'lifeguard': case 'attendant': case 'concierge': case 'security':
        this.face(target, 'pov'); this.patch({ panel: id }); return;
      case 'bartender': case 'menu': this.face(target, id === 'menu' ? 'closeup' : 'pov'); this.patch({ panel: 'menu' }); return;
      case 'tea-host': this.face(target, 'pov'); this.patch({ panel: 'tea-host' }); return;
      case 'tea-menu':
        if (this.data.teaSeated) { this.face(target); this.patch({ panel: 'tea-menu' }); }
        return;
      case 'tea-service':
        if (this.data.teaSeated && this.data.teaOrder?.phase === 'served') {
          this.face(target);
          this.patch({ panel: 'tea-service' });
        }
        return;
    }
    if (roomFixtures.has(id) || id === 'umbrella') {
      const key = id as Fixture;
      const enabled = !(key in this.data.fixtures ? this.data.fixtures[key] : key === 'lamp');
      this.patch({ fixtures: { ...this.data.fixtures, [key]: enabled } });
      this.face(target);
      if (key==='minibar'&&enabled)this.openBill('shop');
      if (key === 'pillow' || key === 'tea' || key === 'espresso') this.patch({ panel: key });
      if (key === 'bathdoor' && enabled) this.threshold = {
        time: this.seconds + .43, next: () => { this.go([3.67, -3.32], () => this.view('pov')); },
      };
    }
  }
  choosePillow() { this.patch({ fixtures: { ...this.data.fixtures, pillow: true }, panel: undefined }); }
  shade() { this.patch({ fixtures: { ...this.data.fixtures, umbrella: !this.data.fixtures.umbrella } }); }
  askPoolItem(name: string) {
    if (this.data.floor !== 5 || this.data.panel !== 'attendant') return;
    this.poolTimer = 0; this.patch({ poolItem: { name, served: false } });
  }
  sip() {
    const drink = this.data.drink;
    if (drink?.phase !== 'held') return;
    this.turnTimer = 1.9;
    this.patch({ pose: 'sip', panel: undefined });
    this.view('follow');
  }
  private updateLift(delta: number) {
    const { phase, displayed, to } = this.data.lift;
    if (phase === 'idle' || phase === 'ready') return;
    this.liftTime += delta;
    const t = this.liftTime;
    if (phase === 'calling') {
      this.cabin.y = lerp(this.liftStart, level(this.data.floor).elevation, smooth(Math.min(1, t / .9)));
      if (t >= 1) this.setLift('opening', this.data.floor);
    } else if (phase === 'opening') {
      this.cabin.open = Math.min(1, t / .82);
      if (t >= .87) {
        if (this.data.stage === 'cabin') { this.setLift('ready'); return; }
        if(distance(this.actor.at,lift.hall)>1.05||this.route.length){
          this.cabin.open=0;this.setLift('idle');return;
        }
        this.boarding = true; this.setLift('boarding');
        this.view('follow');
        this.route = [[...lift.boarding], [...lift.cabin]];
        this.done = () => {
          this.boarding = false;
          this.setLift('ready');
          this.patch({ stage: 'cabin' });
          this.actor.look = Math.PI / 2; this.actor.pitch = .02;
          this.view('pov');
        };
      }
    } else if (phase === 'closing') {
      this.cabin.open = this.liftDoors * (1 - Math.min(1, t / .76));
      if (t >= .82) {
        if (to === this.data.floor) this.setLift('ready');
        else this.setLift('travel');
      }
    } else if (phase === 'travel' && to) {
      const duration = 1.35 + Math.abs(level(to).elevation-level(this.data.floor).elevation)*.16;
      const progress = smooth(Math.min(1, t / duration));
      this.cabin.y = lerp(this.liftStart, level(to).elevation, progress);
      this.actor.y = this.cabin.y;
      const now = guestLevels.reduce((best, item) => Math.abs(item.elevation - this.cabin.y) < Math.abs(level(best).elevation - this.cabin.y) ? item.id : best, displayed);
      if (now !== displayed) this.patch({ lift: { phase, displayed: now, to } });
      if (t >= duration) {
        this.facingDoor.reset();this.suiteDoor.reset();this.passWhenOpen=undefined;
        this.patch({ floor: to, door: false, water: false, fixtures: {}, pose: 'stand', request: undefined, teaSeated: false, poseAnchor: undefined });
        if(this.guestCorrection){
          const next=this.guestCorrection;this.guestCorrection=undefined;
          this.liftStart=this.cabin.y;this.setLift('travel',next);return;
        }
        this.setLift('arriving', to); this.ring();
      }
    } else if (phase === 'arriving') {
      this.cabin.open = Math.min(1, t / .82);
      if (t >= .88) {
        this.boarding = true; this.setLift('leaving');
        this.view('follow');
        this.route = [[...lift.boarding], [...lift.hall]];
        this.done = () => {
          this.boarding = false; this.setLift('idle');
          this.patch({ stage: this.data.floor === 1 ? 'lobby' : this.data.floor === 5 ? 'roof' : 'corridor',
            panel: this.data.floor === 5 && !this.data.operations ? 'roof-welcome' : undefined });
          if (this.data.assigned === this.data.floor && this.data.floor > 1) {
            const door = roomLevel(this.data.floor)?.roomDoor;
            const assigned=this.data.roomId&&roomById(this.data.roomId);
            if(assigned)this.go(assigned.approach);
            else if (door) this.go([door[0], 2.34]);
          }
        };
      }
    }
  }
  dismissStaffMessage() { if(this.data.staffDenied) this.patch({staffDenied:false}); }
  private setStaffPhase(staffPhase: StaffPhase) {
    this.staffCabin.elapsed=0;
    this.patch({staffPhase});
  }
  private updateStaffLift(dt: number) {
    const phase=this.data.staffPhase;
    const freight=this.delivery;
    // One cabin for player, staff and freight. A staff reservation ends only
    // after the cart has cleared the landing, never when switching view.
    if(phase==='IDLE'&&!freight?.busy){
      const trip=this.staffTransfer(),leg=trip&&cabinLeg(trip);
      if(leg){
        const cabin=this.staffCabin;
        const target=lerp(level(leg.from).elevation,level(leg.to).elevation,leg.ratio);
        cabin.y+=Math.sign(target-cabin.y)*Math.min(Math.abs(target-cabin.y),dt*6);
        cabin.open=leg.doors&&Math.abs(cabin.y-target)<.05?1:0;
        this.returningCabin=true;
        return;
      }
      if(this.returningCabin){
        this.staffCabin.open=0;
        const dy=level(1).elevation-this.staffCabin.y;
        this.staffCabin.y+=Math.sign(dy)*Math.min(Math.abs(dy),dt*6);
        if(Math.abs(dy)>.01&&!this.data.queuedStaffCall)return;
        this.returningCabin=false;
        if(this.data.staffFloor!==1)this.patch({staffFloor:1});
      }
      if(this.data.queuedStaffCall){
        this.patch({queuedStaffCall:false});
        if(distance(this.actor.at,staffLift.hall)<1.25&&canUseStaffLift(this.data.staffRole,this.data.floor)){
          this.staffCallY=this.staffCabin.y;
          this.setStaffPhase('CALLED');return;
        }
      }
    }
    if(freight?.active&&this.data.floor===1&&phase==='IDLE'){
      const prev=freight.phase;
      freight.update(dt,this.actor.at,!this.data.meetingActivity&&this.staffCabin.open<.01&&this.data.staffFloor===1&&!this.route.length);
      if(freight.busy||prev==='unload'){
        this.staffCabin.y=level(1).elevation+freight.y;
        this.staffCabin.open=freight.cabinOpen;
        if(prev==='unload'&&!freight.active)this.patch({staffFloor:2});
        return;
      }
    }
    if (phase === 'IDLE') {
      if(this.data.meetingActivity==='prepare') {
        this.executiveCrewClock+=dt;
        if(this.executiveCrewClock<=liftCrewTrip*Math.ceil((this.data.executiveRoster?.length??12)/4)) {
          const cycle=this.executiveCrewClock%liftCrewTrip;
          const bottom=level(1).elevation, top=level(executiveFloor).elevation;
          this.staffCabin.y=cycle<1.2?lerp(this.executiveCrewClock<liftCrewTrip?this.dispatcherOrigin:top,bottom,smooth(cycle/1.2)):
            lerp(bottom,top,smooth(Math.min(1,Math.max(0,(cycle-3.2)/2.1))));
          this.staffCabin.open=cycle>=1.4&&cycle<3.1||cycle>=5.5&&cycle<6.5?1:0;
        }
      }
      return;
    }
    if (phase === 'BOARDING' || phase === 'EXITING') return;
    const cabin=this.staffCabin, t=cabin.elapsed+=dt;
    const to=this.data.staffTarget;
    if(phase==='CALLED' && t>.42) this.setStaffPhase('ARRIVING');
    if(phase==='ARRIVING') {
      const floor=this.data.floor as StaffFloor;
      cabin.y=lerp(this.staffCallY,level(floor).elevation,smooth(Math.min(1,t/.95)));
      if(t>=.95) { this.patch({staffFloor:floor}); this.ring(); this.setStaffPhase('OPENING'); }
    }
    if(phase==='OPENING' || phase==='ARRIVED') {
      cabin.open=Math.min(1,t/.60);
      if(t>=.66){
        if(phase==='ARRIVED')this.actor.look=0;
        this.setStaffPhase('OPEN');
        if(phase==='OPENING'&&this.canReachLift()&&!this.route.length&&
          ![...this.executiveWalkers.values()].some(p=>distance(p,staffLift.boarding)<.55))this.interact('staff-board');
      }
    }
    if(phase==='OPEN'&&this.data.stage==='cabin'&&to===this.data.floor&&t>.15&&
      ![...this.executiveWalkers.values()].some(p=>distance(p,staffLift.boarding)<.56||distance(p,staffLift.hall)<.56))this.interact('staff-exit');
    if(phase==='OPEN' && this.data.stage!=='cabin' && t>16)this.setStaffPhase('RELEASE');
    if(phase==='RELEASE'){
      cabin.open=Math.max(0,1-t/.62);
      if(t>=.67)this.setStaffPhase('IDLE');
    }
    if(phase==='CLOSING') {
      if([...this.executiveWalkers.values()].some(p=>distance(p,staffLift.boarding)<.55)){cabin.elapsed=0;cabin.open=1;return;}
      cabin.open=1-Math.min(1,t/.62);
      if(t>=.67) this.setStaffPhase('MOVING');
    }
    if(phase==='MOVING'&&to) {
      cabin.y=lerp(level(cabin.from).elevation,level(to).elevation,smooth(Math.min(1,t/2.15)));
      this.actor.y=cabin.y;
      if(t>=2.15) {
        this.facingDoor.reset();this.suiteDoor.reset();
        this.patch({floor:to, staffFloor:to, focus:undefined});
        if(this.staffCorrection){
          cabin.from=to;this.patch({staffTarget:this.staffCorrection});this.staffCorrection=undefined;
          this.setStaffPhase('MOVING');return;
        }
        this.ring(); this.setStaffPhase('ARRIVED');
      }
    }
  }
  private updateDoors(dt:number,before:XY,elapsed:number){
    const {floor,stage}=this.data;
    if(stage==='cabin'||this.boarding)return;
    const at=this.actor.at;
    if(roomLevel(floor)&&(!this.data.roomId||this.data.suiteId)){
      this.facingDoor.update(dt,[at]);
      const door=this.suiteDoor;
      if(!this.data.operations)door.monitorGuest(before,at,dt);
      door.update(dt,this.data.bell?[at,this.bellboy.at]:[at]);
      if(door.open!==this.data.door)this.patch({door:door.open});
      if(door.open&&stage==='corridor'&&at[1]<.83)this.patch({stage:'suite'});
      if(stage==='suite'&&at[1]>1.59){
        const r=this.data.suiteId&&roomById(this.data.suiteId);
        if(r){
          const onward=this.data.destination;
          this.cancelWalk();
          this.actor.at=[r.x-r.side*(at[0]+2.05),r.door[1]-r.side*(at[1]-1.2)];
          if(r.side>0){this.actor.look+=Math.PI;this.actor.heading+=Math.PI;}
          door.reset();this.patch({stage:'corridor',suiteId:undefined,door:false});
          if(onward&&distance(onward,lift.hall)<.3)this.interact('lift-call');
          else if(onward&&distance(onward,[-6.76,2.64])<.3)this.interact('house');
        }else this.patch({stage:'corridor'});
      }
    }
    if(floor===executiveFloor){
      const door=this.meetingDoor;
      const moving=[...this.executiveWalkers.values()];
      if(this.data.boardroomVisited&&!door.open&&moving.some(point=>distance(point,boardroom.doorHall)<2.2))door.request(true);
      const obstacles=[at,...moving];
      door.monitorBoardroom(elapsed,obstacles);
      door.update(dt,obstacles);
      const inside=contained(...at,boardroom.bounds);
      if(door.open!==Boolean(this.data.managementDoor)||inside!==Boolean(this.data.boardroomInside)){
        this.patch({managementDoor:door.open,boardroomVisited:this.data.boardroomVisited||door.open,boardroomInside:inside});
      }
      for(const [id,office] of this.officeDoors){
        office.update(dt,obstacles);
        if(office.open!==Boolean(this.data.offices?.[id]))this.patch({offices:{...this.data.offices,[id]:office.open}});
      }
    }
    const pass=this.passWhenOpen;
    if(pass&&!pass.door.opening){
      this.passWhenOpen=undefined;
      if(pass.door.open&&!this.data.surface)pass.next();
    }
  }
  update(delta: number) {
    const dt = Math.min(delta, .18);
    const previousAt=this.actor.at;
    if(this.data.surface||this.data.observation)this.keys.clear();
    if(!this.paused)this.staffSeconds+=dt;
    if(this.paused&&this.data.observation)return;
    if(this.paused&&this.data.management&&this.data.greeting==='done'&&!this.waypoint&&!this.passWhenOpen&&!this.pendingTarget&&!this.boarding&&!this.threshold&&!this.clip&&!this.data.destination&&!this.keys.size&&this.data.stage!=='cabin'){
      this.actor.speed=0;
      return;
    }
    this.seconds += dt;
    if (this.data.stage === 'architecture') {
      if (this.data.camera === 'flythrough' && this.seconds > 3.6) this.view('overview');
      return;
    }
    this.updateLift(dt);
    this.updateStaffLift(dt);
    if (this.threshold && this.seconds >= this.threshold.time) {
      const next = this.threshold.next; this.threshold = undefined; next();
    }
    if (this.data.teaOrder && this.data.teaOrder.phase !== 'served') {
      this.teaSeconds += dt;
      const phase = this.teaSeconds < .8 ? 'preparing' : this.teaSeconds < 3.05 ? 'serving' : this.teaSeconds < 4.75 ? 'pouring' : 'served';
      if (phase !== this.data.teaOrder.phase) this.patch({ teaOrder: { ...this.data.teaOrder, phase } });
    }
    if (this.tasteSeconds > 0) {
      this.tasteSeconds -= dt;
      if (this.tasteSeconds <= 0 && this.data.teaSeated) this.patch({ pose: 'sit' });
    }
    if (this.pressTimer > 0) {
      this.pressTimer -= dt;
      if (this.pressTimer <= 0 && this.data.pose === 'press') this.patch({ pose: 'stand' });
    }
    if (this.data.poolItem && !this.data.poolItem.served) {
      this.poolTimer += dt;
      if (this.poolTimer > 2.45) this.patch({ poolItem: { ...this.data.poolItem, served: true } });
    }
    if (this.turnTimer > 0) {
      this.turnTimer -= dt;
      if (this.turnTimer <= 0 && this.data.drink?.phase === 'held') this.patch({ pose: 'stand', drink: { ...this.data.drink, phase: 'finished' } });
    }
    if (this.data.drink?.phase === 'mixing') {
      this.drinkSeconds += dt;
      if (this.drinkSeconds > 3.5) this.patch({ drink: { ...this.data.drink, phase: 'ready' } });
    }
    if (this.data.request && this.data.request.phase < 3) {
      this.careSeconds += dt;
      const phase = Math.min(3, Math.floor(this.careSeconds / 1.7)) as 0 | 1 | 2 | 3;
      if (phase !== this.data.request.phase) this.patch({ request: { phase } });
    }
    const target = this.data.observation?undefined:this.route[0];
    if (this.clip) {
      const clip = this.clip;
      clip.time += dt;
      const part = ease(clip.time / clip.duration);
      this.actor.at = [lerp(clip.from[0],clip.to[0],part),lerp(clip.from[2],clip.to[2],part)];
      this.actor.y = lerp(clip.from[1],clip.to[1],part);
      const yaw = clip.facing - clip.yaw;
      this.actor.heading = clip.yaw + Math.atan2(Math.sin(yaw),Math.cos(yaw)) * part;
      if (this.data.management && clip.state === 'SIT_DOWN') {
        const turn = clip.facing - clip.look;
        this.actor.look = clip.look + Math.atan2(Math.sin(turn),Math.cos(turn)) * part;
        this.actor.pitch = lerp(clip.pitch, this.officeSeated === 'executive' ? -.34 : -.07, part);
      } else if (this.data.management && clip.state === 'STAND_UP') this.actor.pitch = lerp(clip.pitch,0,part);
      if (clip.time >= clip.duration) {
        this.clip = undefined;
        clip.complete();
        if (this.afterRelease && !this.clip) { const finish = this.afterRelease; this.afterRelease = undefined; finish(); }
      }
    } else if (this.officeSeated) {
      if (!this.data.panel && [...this.keys].some((key) => key in movement)) this.leaveOfficeSeat(() => {});
    } else if (this.held) {
      if (!this.data.panel && [...this.keys].some((key) => key in movement)) this.release();
    } else if (this.keys.size && !this.boarding && !this.data.panel && !this.threshold && this.data.stage !== 'cabin') {
      this.cancelWalk();
      this.standFromTea();
      if (this.data.pose !== 'stand' && !this.data.water) {
        this.patch({ pose: 'stand' });
      }
      let x = 0, z = 0;
      for (const key of this.keys) { const direction = movement[key]; if (direction) { x += direction[0]; z += direction[1]; } }
      const yaw = this.actor.look;
      const dx = Math.cos(yaw) * x + Math.sin(yaw) * z;
      const dz = -Math.sin(yaw) * x + Math.cos(yaw) * z;
      this.step([this.actor.at[0] + dx, this.actor.at[1] + dz], dt, this.data.water ? 1.54 : this.keys.has('shift') ? 4.1 : 2.75);
    } else if (target) {
      this.step(target, dt, this.data.water ? 1.48 : this.boarding ? 2.8 : 3.25);
      if (distance(this.actor.at, target) < .009) {
        this.route.shift();
        if (!this.route.length) {
          const complete = this.done; this.done = undefined;
          if (this.data.destination) this.patch({ destination: undefined });
          complete?.();
        }
      }
      this.stalledFor = this.actor.speed > 0 ? 0 : this.stalledFor + dt;
      if (!this.boarding && this.stalledFor > .65 && this.route.length) {
        this.go(this.route.at(-1)!, this.done);
      }
      if ((this.data.camera === 'follow' || this.data.management) && this.actor.speed > 0 && this.seconds >= this.directedLookUntil) {
        const turn = this.actor.heading - this.actor.look;
        this.actor.look += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 3.8));
      }
    } else this.actor.speed = 0;
    if(this.data.management && this.actor.speed>.70 && this.seconds>this.nextStepSound) {
      this.executiveSound('step');
      this.nextStepSound=this.seconds+.39;
    }
    if(this.data.management&&this.data.floor===1){
      const age=this.seconds-this.greetingTime;
      if(this.data.greeting==='bow'&&age>.85)this.patch({greeting:'welcome',entrance:true});
      if(this.data.greeting==='welcome'&&age>1.65){
        this.patch({greeting:'lobby'});
        this.actor.look=Math.PI;
        this.go(entrance.inside);
      }
      if(this.data.greeting==='lobby'&&this.actor.at[1]<5.53){this.greetingTime=this.seconds;this.patch({greeting:'reception'});}
      else if(this.data.greeting==='reception'&&age>3.5)this.patch({greeting:'done'});
    }
    this.updateDoors(dt,previousAt,delta);
    if(this.waypoint&&!this.data.observation)this.resumeTrip();
    if (!this.data.observation && this.pendingTarget && !this.threshold && !this.clip && !this.route.length && !this.boarding) {
      const id = this.pendingTarget; this.pendingTarget = undefined; this.interact(id);
    }
    if (this.data.stage !== 'cabin' && !this.clip && !this.held && !this.officeSeated) {
      const floating = this.actor.speed > .06 || this.data.swimStyle === 'float';
      const depth = floating ? poolDepth.floating : poolDepth.standing;
      const targetY = level(this.data.floor).elevation + (this.data.water ? depth + Math.sin(this.seconds * 4.1) * .035 : 0);
      this.actor.y = this.data.water ? lerp(this.actor.y, targetY, 1 - Math.exp(-dt * 9)) : targetY;
    }
    // A small dead band across the sliding doors prevents oscillation. Do not
    // interrupt motion, restart the greeting or discard a check-in on return.
    const {stage,returnStage}=this.data;
    if (this.data.floor===1 && this.data.entrance && (stage==='lobby'||stage==='assigned'||stage==='reception') &&
        this.actor.at[1]>entrance.threshold[1]+.29) {
      this.patch({stage:'arrival',returnStage:stage,focus:undefined});
    } else if (stage === 'arrival' && !this.data.entrance && distance(this.actor.at, entrance.outside) < .82 && !this.data.panel) {
      if(!this.data.management)this.activate(groundSpots[0]);
    } else if (stage === 'arrival' && this.data.entrance &&
        this.actor.at[1] < (returnStage?entrance.threshold[1]-.29:entrance.inside[1]+.09)) {
      if(this.data.camera==='exterior')this.returnToGuest();
      this.patch({stage:returnStage??'lobby',returnStage:undefined,panel:undefined,focus:undefined});
    }
    if (this.data.bell && (this.data.stage !== 'roof' || this.bellboy.y < level(5).elevation)) {
      const a = this.actor;
      if (this.data.stage === 'cabin' || this.boarding) {
        this.bellboy.y = a.y;
        this.bellPath = []; this.bellTimer = 0;
        this.step([lift.x - .42, lift.z - .57], dt, 3, this.bellboy, false);
      } else {
        this.bellboy.y = a.y;
        const ahead = this.data.stage === 'assigned' || this.data.stage === 'corridor';
        const offset = ahead ? 1.06 : -1.15;
        const follow: XY = this.data.stage === 'suite' ? [roomLevel(this.data.floor)!.roomDoor[0] + 1.65, 2.43] :
          [a.at[0] + Math.sin(a.heading) * offset + .46, a.at[1] + Math.cos(a.heading) * offset];
        this.bellTimer -= dt;
        if (this.bellTimer <= 0) {
          this.bellTimer = .48;
          this.bellPath = routeBetween(this.bellboy.at, follow, ([x, z]) => this.canWalk(x, z, false));
        }
        const next = this.bellPath[0];
        if (next) {
          this.step(next, dt, ahead ? 4.25 : 3.9, this.bellboy);
          if (distance(this.bellboy.at, next) < .092) this.bellPath.shift();
        } else this.bellboy.speed = 0;
      }
    }
    this.followTime += dt;
    if (this.followTime > .14) {
      this.followTime = 0;
      let nearest: Target | undefined, min = 1.65;
      if (!this.boarding && !this.data.panel && ['pov', 'closeup', 'follow'].includes(this.data.camera)) for (const item of spots(this.data)) {
        if(item.id==='doors'&&this.data.management&&!this.canGreetAtDoor())continue;
        const d = this.data.stage === 'cabin'
          ? Math.abs(Math.atan2(Math.sin(this.actor.look - Math.PI / 2), Math.cos(this.actor.look - Math.PI / 2))) +
            Math.abs(item.at[1] - 1.45) + Math.abs(item.at[2] - lift.z)
          : distance(this.actor.at, item.approach) - (item.id === 'tea-service' ? .1 : 0);
        if (d < min) { min = d; nearest = item.id; }
      }
      if (nearest !== this.data.focus) this.patch({ focus: nearest });
    }
  }
}

