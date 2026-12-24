import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { backDepth, guestScale, hairDepth, headDistance, pelvisHeight, type AnimationState, type SeatStyle } from './animation';
import { bedPlacement, level, storyBuilding, type Floor, type XYZ } from './building';

type Placement = { at: XYZ; yaw?: number; scale?: XYZ };
type Marker = { at: XYZ; yaw?: number };
export type InteractionType = 'seat' | 'bed' | 'wardrobe' | 'shower' | 'sink' | 'mirror' | 'bath-light' | 'towel' | 'ladder';
type Template = { id: string; label: string; type: InteractionType; local: Placement[]; hit: XYZ; size: XYZ; approach: Marker[];
  contact: Marker; exit: Marker; action: AnimationState; allowed: 'land' | 'either'; radius: number; occupiedBy?: string;
  seat?: SeatStyle; bed?: { edge: Marker; mattress: Marker; pillow: Marker; support: number } };
export type InteractionAnchor = Omit<Template, 'local'>;

export function resolveAnchor(floor: Floor, template: Template): InteractionAnchor {
  const matrix = new Matrix4().makeTranslation(0, level(floor).elevation, 0);
  for (const part of template.local) matrix.multiply(new Matrix4().compose(new Vector3(...part.at),
    new Quaternion().setFromEuler(new Euler(0, part.yaw ?? 0, 0)), new Vector3(...(part.scale ?? [1, 1, 1]))));
  const vec = (coords: XYZ) => new Vector3(...coords).applyMatrix4(matrix).toArray() as XYZ;
  const point = ({ at, yaw = 0 }: Marker): Marker => {
    const direction = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(matrix);
    return { at: vec(at), yaw: Math.atan2(direction.x, direction.z) };
  };
  const { local: _local, ...rest } = template;
  const [sx, sy, sz] = template.size;
  const e = matrix.elements;
  const size: XYZ = [Math.abs(e[0]) * sx + Math.abs(e[8]) * sz, Math.abs(e[5]) * sy, Math.abs(e[2]) * sx + Math.abs(e[10]) * sz];
  return { ...rest, hit: vec(template.hit), size, approach: template.approach.map(point), contact: point(template.contact), exit: point(template.exit),
    bed: template.bed && { ...template.bed, edge: point(template.bed.edge), mattress: point(template.bed.mattress), pillow: point(template.bed.pillow) } };
}

const mark = (at: XYZ, yaw = 0): Marker => ({ at, yaw });
function chair(id: string, label: string, x: number, z: number, yaw: number, surface: number, style: SeatStyle,
  walkUp = .8, nested?: Placement, occupiedBy?: string): Template {
  const rest = style === 'recline' || style === 'sunbathe';
  const front = rest ? mark([walkUp,0,-.05],-Math.PI/2) : mark([0,0,walkUp],Math.PI);
  return { id, label, type: 'seat', local: [...(nested ? [nested] : []), { at: [x,0,z], yaw }], hit: [0,surface+.09,0],
    size: rest ? [.62,.66,1.52] : [.58,.7,.55], approach: [front], exit: front, contact: mark([0,surface - (pelvisHeight - .075) * guestScale,0]),
    radius: .26, action: 'SIT_DOWN', allowed: 'land', seat: style, occupiedBy };
}

export const poolDepth = { water: .051, standing: -.58, floating: .051 - pelvisHeight * guestScale + .035 };
export const poolSteps = [.008, -.214, -.427, -.622].map((y,i) => ({ x: .116 + i * .12, y, width: .384 - i * .049 }));
export const poolEntry: XYZ = [storyBuilding.rooftop.ladder[0] + poolSteps[3].x + poolSteps[3].width / 2 + .22,
  poolDepth.standing, storyBuilding.rooftop.ladder[1]];

function bed(floor: Floor): Template {
  const placement = bedPlacement(floor);
  const lengthScale = placement.scale?.[2] ?? 1;
  const edge = mark([-.75,.861 - (pelvisHeight - .075) * guestScale,1.43]);
  const pillow = mark([-.75,1.02,-.998]);
  const surface = .861;
  const mattress = mark([-.75,surface+(backDepth-pelvisHeight)*guestScale,pillow.at[2] + headDistance*guestScale / lengthScale]);
  return { id: 'bed', label: 'Nằm nghỉ trên giường', type: 'bed', local: [placement], hit: [0,.88,-.05], size: [2.92,.72,2.68],
    approach: [mark([-.75,0,2.03]), mark([-2.06,0,.84], Math.PI / 2), mark([2.08,0,.85], -Math.PI / 2)],
    contact: edge, exit: mark([-.75,0,2.03]), radius: .26, action: 'SIT_DOWN', allowed: 'land',
    bed: { edge, mattress, pillow, support: (pillow.at[1] - surface) / guestScale + hairDepth - backDepth + .035 } };
}
function service(id: string, label: string, type: InteractionType, at: XYZ, approach: XYZ, size: XYZ, yaw = Math.PI / 2): Template {
  const contact = mark(approach, yaw);
  return { id,label,type,local:[],hit:at,size,approach:[contact],contact,exit:contact,action:'OPEN_DOOR',allowed:'land',radius:.29 };
}
const lobbySeats = [
  chair('seat-lobby-west-left','Ghế sofa sảnh trái',-8.37,2.57,Math.PI,.605,'sofa',.79),
  chair('seat-lobby-west-right','Ghế sofa sảnh phải',-7.27,2.57,Math.PI,.605,'sofa',.79),
  chair('seat-lobby-east-left','Ghế đợi bên cửa sổ',7.27,2.43,0,.605,'sofa',.74),
  chair('seat-lobby-east-right','Ghế đợi gần cửa',8.37,2.43,0,.605,'sofa',.74),
  chair('seat-lobby-armchair','Ghế bành đại sảnh',-8.58,-1.69,1.1,.51,'relaxed',1.56),
];
const suiteSeats = [
  chair('sofa','Ngồi sofa trong phòng',-3.72,-1.71,Math.PI/2,.677,'sofa',.82),
  chair('seat-desk','Ngồi ghế bàn viết',1.52,-5.27,Math.PI,.645,'desk',-.76),
  chair('seat-window','Ngồi ghế cạnh cửa sổ',4.21,.148,Math.PI,.455,'relaxed',.86),
];
const terraceSeats = [
  chair('sofa','Nghỉ trên ghế tắm nắng',-6.91,3.28,Math.PI/2,.415,'sunbathe',1.08),
  chair('seat-pool-middle','Ghế tắm nắng cạnh hồ',-4.48,3.52,Math.PI/2+.15,.415,'sunbathe',.91),
  chair('seat-pool-east','Ghế tắm nắng cuối hồ',-.82,4.08,Math.PI/2,.415,'sunbathe',.87),
  chair('seat-cabana','Ghế nghỉ trong cabana',-.42,0,Math.PI/2,.415,'recline',1.02,{ at:[-6.58,0,.16] }),
  chair('tea-seat','Ngồi vào bàn trà',storyBuilding.rooftop.tea.seat[0],storyBuilding.rooftop.tea.seat[1],Math.PI,.445,'upright',-.62),
  chair('seat-tea-banquette','Ghế băng Trà chiều',3.42,-2.18,0,.455,'sofa',-.84),
  ...[-7.14,-5.43,-2.2,-.94].map((x,i) => chair('seat-bar-'+i,'Ghế cao Sky Bar '+ (i+1),x,-1.78,Math.PI,.716,'stool',-.58)),
  chair('seat-terrace-left','Ghế bàn sân thượng',-8.27,1.672,Math.PI/2,.518,'relaxed',-.65),
  chair('seat-terrace-right','Ghế bàn sân thượng',-6.53,1.672,-Math.PI/2,.518,'relaxed',-.65),
];
const terraceLadder: Template = { id:'ladder',label:'Xuống hoặc lên hồ bơi',type:'ladder',local:[],hit:[.65,.32,2.23],size:[.58,1.13,.74],
  approach:[mark([storyBuilding.rooftop.deck[0],0,storyBuilding.rooftop.deck[1]], Math.PI/2)], contact:mark(poolEntry,Math.PI/2),
  exit:mark([storyBuilding.rooftop.deck[0],0,storyBuilding.rooftop.deck[1]],Math.PI/2), radius:.25, action:'ENTER_POOL',allowed:'either' };
const bath = [
  service('wardrobe','Mở tủ áo và chọn trang phục','wardrobe',[2.47,1.12,.09],[2.41,0,-.85],[2.18,1.95,.46],0),
  { ...service('shower','Sử dụng vòi sen','shower',[5.04,1.44,-3.72],[4.36,0,-3.53],[.81,1.5,.75]), contact:mark([4.93,.103,-3.53],Math.PI/2) },
  service('sink','Rửa tay','sink',[3.0,.95,-4.57],[3.62,0,-4.51],[.62,.38,.82],-Math.PI/2),
  service('mirror','Dùng gương LED','mirror',[2.92,1.59,-4.67],[3.62,0,-4.63],[.27,.79,1.1],-Math.PI/2),
  service('bath-light','Bật hoặc tắt đèn phòng tắm','bath-light',[3.13,1.13,-2.61],[3.68,0,-2.95],[.28,.33,.25],-Math.PI/2),
  service('towel','Dùng khăn và mặc áo choàng','towel',[3.15,1.02,-5.53],[3.76,0,-5.54],[.4,.48,.45],-Math.PI/2),
];
const resolved = new Map<Floor, InteractionAnchor[]>();
export function interactionsOn(floor: Floor) {
  let entries = resolved.get(floor);
  if (!entries) {
    const templates = floor === 1 ? lobbySeats : floor === 5 ? [...terraceSeats,terraceLadder] : [bed(floor),...suiteSeats,...bath];
    entries = templates.map((template) => resolveAnchor(floor,template));
    resolved.set(floor,entries);
  }
  return entries;
}
