import {colourGarden} from './foliage';
import type {Season} from './estate';
import {Christmas} from './Christmas';
import {GuestFloor} from './GuestFloor';

import { useEffect, useMemo } from 'react';
import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry,
  Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PlaneGeometry, Quaternion, Shape, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { elevationOrder, level, originalRoofElevation, storyBuilding } from './building';
import { boardroom, executiveRooms } from './executiveLayout';
import { tileGround } from './gardenMaterials';
import type { Quality, ShowView } from './showcaseState';

const palette = {
  stone: '#cfb88e', ashlar: '#b69a76', cream: '#e4cda3', walnut: '#50301f', slat: '#70472d',
  bronze: '#96704a', gold: '#c5a36a', roof: '#26362e', roofLip: '#101f1a', tile: '#605d44',
  nightGlass: '#365b59', dark: '#172821', base: '#322b24', lawn: '#79ab57', road: '#474541',
  walk: '#f6ead4', white: '#e5d8bd', windowA: '#d09753', windowB: '#e6ae63', windowC: '#b88451',
  water: '#246b65', turquoise: '#63aa9c', red: '#782c3c', black: '#161c19', copper: '#a56047',
} as const;
type Shade = keyof typeof palette;
type XYZ = [number, number, number];
type Batches = Map<Shade, BufferGeometry[]>;
const glass = ['windowA', 'windowB', 'nightGlass', 'windowC', 'windowA', 'windowB'] as const;
const luminous: Shade[] = ['windowA', 'windowB', 'windowC', 'turquoise'];
const yaw = new Euler();
const origin: XYZ = [0, 0, 0];
const facades = elevationOrder.filter((entry) => entry.kind !== 'roof');

function materials() {
  const result = Object.fromEntries(Object.entries(palette).map(([name, color]) => {
    const metal = ['gold', 'bronze', 'copper'].includes(name);
    const darkGlass = ['nightGlass', 'water', 'black'].includes(name);
    return [name, new MeshStandardMaterial({
      color, roughness: metal ? .37 : darkGlass ? .25 : .77, metalness: metal ? .58 : darkGlass ? .25 : 0,
      emissive: luminous.includes(name as Shade) ? new Color(color) : '#000000',
      emissiveIntensity: luminous.includes(name as Shade) ? .85 : 0, side: DoubleSide,
    })];
  })) as Record<Shade, MeshStandardMaterial>;
  tileGround(result.lawn,'grass');
  tileGround(result.walk,'stone');
  return result;
}

function batcher(detail: boolean) {
  const groups: Batches = new Map();
  const box = new BoxGeometry(1, 1, 1);
  const cylinder = new CylinderGeometry(.5, .5, 1, detail ? 18 : 10);
  const sphere = new SphereGeometry(.5, detail ? 15 : 9, 8);
  const matrix = new Matrix4(), pos = new Vector3(), scale = new Vector3(), rot = new Quaternion();
  function add(shade: Shade, geometry: BufferGeometry, at: XYZ = origin, size: XYZ = [1, 1, 1], angle = 0) {
    const pieces = groups.get(shade) ?? [];
    matrix.compose(pos.set(...at), rot.setFromEuler(yaw.set(0, angle, 0)), scale.set(...size));
    const transformed = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    pieces.push(transformed.applyMatrix4(matrix));
    groups.set(shade, pieces);
  }
  function emit(target: Group, colors: Record<Shade, MeshStandardMaterial>, cast = true) {
    for (const [shade, pieces] of groups) {
      const geometry = mergeGeometries(pieces);
      for (const piece of pieces) piece.dispose();
      if (!geometry) continue;
      geometry.computeBoundingSphere();
      const mesh = new Mesh(geometry, colors[shade]);
      mesh.castShadow = cast && !luminous.includes(shade);
      mesh.receiveShadow = true;
      target.add(mesh);
    }
    box.dispose(); cylinder.dispose(); sphere.dispose();
  }
  return {
    add, emit,
    box: (shade: Shade, at: XYZ, size: XYZ, angle?: number) => add(shade, box, at, size, angle),
    tube: (shade: Shade, at: XYZ, size: XYZ) => add(shade, cylinder, at, size),
    orb: (shade: Shade, at: XYZ, size: XYZ, angle?:number) => add(shade, sphere, at, size, angle),
  };
}
type Builder = ReturnType<typeof batcher>;

function contour(width: number, depth: number, radius: number, divisions: number) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, z], corner) =>
    Array.from({ length: divisions + 1 }, (_, n) => {
      const a = (corner + n / divisions) * Math.PI / 2;
      return [x * (width / 2 - radius) + radius * Math.cos(a), z * (depth / 2 - radius) + radius * Math.sin(a)] as const;
    }));
}

function slab(b: Builder, shade: Shade, x: number, y: number, z: number, w: number, d: number, h: number, r: number, steps = 9, core = false) {
  const shape = new Shape();
  contour(w, d, r, steps).forEach(([a, c], i) => i ? shape.lineTo(a, -c) : shape.moveTo(a, -c));
  shape.closePath();
  // Lower façade volumes remain visible in floor inspection. Cut through
  // those volumes too, otherwise the stair descending from T7 is buried.
  if(core){
    for(const opening of [storyBuilding.stairs,storyBuilding.lift,storyBuilding.staffLift]){
      const a=opening.x-x,b=z-opening.z,u=opening.w/2,v=opening.d/2;
      const path=new Shape();
      path.moveTo(a-u,b-v);path.lineTo(a+u,b-v);path.lineTo(a+u,b+v);path.lineTo(a-u,b+v);path.closePath();
      shape.holes.push(path);
    }
  }
  const geometry = new ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, steps: 1, curveSegments: 1 });
  geometry.rotateX(-Math.PI / 2);
  b.add(shade, geometry, [x, y, z]);
  geometry.dispose();
}

function roof(b: Builder, at: XYZ, w: number, d: number, rise: number, detail: boolean) {
  slab(b, 'roofLip', at[0], at[1] - .11, at[2], w + .21, d + .21, .13, Math.min(w, d) * .3);
  slab(b, 'bronze', at[0], at[1] + .025, at[2], w + .11, d + .11, .045, Math.min(w, d) * .3);
  const steps = detail ? 12 : 6;
  const loops = [1, .985, .905, .77, .59, .43, .29].map((f, i) => {
    const rw = Math.max(w * f, w - d * (1 - f)), rd = d * f;
    const y = rise * [0, .12, .18, .31, .55, .78, 1][i];
    return contour(rw, rd, rd * .32, steps).map(([x, z]) => new Vector3(x, y, z));
  });
  const positions: number[] = [], uv: number[] = [];
  function triangle(a: Vector3, c: Vector3, tip: Vector3) {
    positions.push(...a.toArray(), ...c.toArray(), ...tip.toArray());
    uv.push(a.x / w + .5, a.z / d + .5, c.x / w + .5, c.z / d + .5, tip.x / w + .5, tip.z / d + .5);
  }
  for (let k = 0; k < loops.length - 1; k++) {
    const outer = loops[k], inner = loops[k + 1];
    outer.forEach((point, i) => {
      const j = (i + 1) % outer.length;
      triangle(point, inner[i], outer[j]);
      triangle(outer[j], inner[i], inner[j]);
    });
  }
  const crest = loops.at(-1)!;
  crest.forEach((point, i) => triangle(point, new Vector3(0, rise, 0), crest[(i + 1) % crest.length]));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  b.add('roof', geometry, at);
  geometry.dispose();
  slab(b, 'bronze', at[0], at[1] + rise, at[2], w - d * .71, .16, .07, .075);
  if (detail) for (let i = 1; i < 37; i++) {
    const x = w * (.87 * i / 37 - .435);
    const edge = Math.max(0, Math.abs(x) - (w - d * .65) / 2);
    const z = d * .465 - edge * .47;
    for (const side of [-1, 1]) b.box('tile', [at[0] + x, at[1] + rise * .18, at[2] + z * side], [.025, .018, d * .07]);
  }
}

function facade(b: Builder, level: number, detail: boolean, walkThrough: boolean, section:boolean) {
  const plan = facades[level];
  const { width: w, depth: d, elevation: y } = plan;
  const height = plan.height - .05;
  if (level === 0) {
    // Keep a real opening between the two entrance piers.
    for (const side of [-1, 1]) {
      b.box('walnut', [side * 5.05, y + height / 2, 5.57], [7.13, height, .32]);
      if(!walkThrough){
        if(side<0)b.box('walnut', [side * (w/2-.3), y + height / 2, storyBuilding.centerZ], [.28, height, d - 2.92]);
        else for(const [lo,hi] of [[-22.94,-10.01],[-7.89,.88],[3.12,4.54]])
          b.box('walnut',[w/2-.3,y+height/2,(lo+hi)/2],[.28,height,hi-lo]);
      }
    }
    if(!walkThrough)b.box('walnut', [0, y + height / 2, storyBuilding.centerZ-d/2+.3], [w - 3.44, height, .26]);
  } else slab(b, 'walnut', 0, y, storyBuilding.centerZ, w - .35, d - .33, height-.04, 2.12,9,section);
  // The walkable lobby already owns its floor, rear offices and lift openings.
  if(!walkThrough){
    slab(b, 'stone', 0, y, storyBuilding.centerZ, w + .15, d + .12, .24, 2.12,9,section);
    slab(b, 'bronze', 0, y + .26, storyBuilding.centerZ, w + .28, d + .29, .045, 2.16,9,section);
  }
  slab(b, 'cream', 0, y + height - .21, storyBuilding.centerZ, w + .46, d + .46, .21, 2.31,9,section);
  slab(b, 'bronze', 0, y + height - .055, storyBuilding.centerZ, w + .5, d + .52, .045, 2.34,9,section);
  const bays = plan.width < 20 ? 8 : plan.kind === 'executive' ? 9 : 10;
  function elevation(side: number, across: number, depth: number, count: number, turns: number) {
    const cell = across / count, angle = turns * Math.PI / 2;
    const align = (q: number, p: number, v: number): XYZ =>
      turns === 0 ? [q, p, storyBuilding.centerZ + side * v] : [side * v, p, storyBuilding.centerZ + q];
    for (let i = 0; i < count; i++) {
      const line = -across / 2 + cell * (i + .5);
      if(level===0&&turns===1&&side>0&&(Math.abs(storyBuilding.centerZ+line-2)<3.1||Math.abs(storyBuilding.centerZ+line+8.95)<2.5))continue;
      if (level === 0 && turns === 0 && side > 0 && Math.abs(line) < 2.25) continue;
      const arch = plan.kind === 'executive' ? 3.35 : level === 0 ? 2.12 : 1.62;
      const mid = faceHeight(y, level);
      b.box('ashlar', align(line, mid, depth - .17), [cell * .98, arch + .23, .57], angle);
      b.box('black', align(line, mid, depth + .13), [cell * .79, arch + .055, .11], angle);
      b.box(glass[(level * 2 + i + turns + (side > 0 ? 1 : 0)) % glass.length], align(line, mid, depth + .195), [cell * .7, arch - .08, .045], angle);
      b.box('walnut', align(line, mid, depth + .24), [.055, arch, .09], angle);
      b.box('bronze', align(line, mid + .26, depth + .245), [cell * .72, .041, .07], angle);
      for (const edge of [-1, 1]) {
        b.box('stone', align(line + edge * cell * .437, mid - .035, depth + .175), [.17, arch + .27, .24], angle);
        if (detail) b.box('gold', align(line + edge * cell * .437, mid - .12, depth + .31), [.008, arch * .72, .012], angle);
      }
      b.box('cream', align(line, mid + arch / 2 + .08, depth + .18), [cell * .9, .09, .35], angle);
      if (level && (turns === 0 || i % 2 === 0)) {
        const bal = y + .34;
        b.box('cream', align(line, bal - .07, depth + .64), [cell * .91, .16, 1.08], angle);
        b.box('bronze', align(line, bal + .48, depth + 1.12), [cell * .87, .045, .048], angle);
        b.box('bronze', align(line, bal + .15, depth + 1.12), [cell * .87, .025, .04], angle);
        const count = detail ? 9 : 4;
        for (let j = 0; j < count; j++) b.box('slat', align(line + ((j + .5) / count - .5) * cell * .82, bal + .24, depth + 1.12), [.022, .47, .032], angle);
        for (const edge of [-1, 1]) b.box('bronze', align(line + edge * cell * .43, bal + .48, depth + .83), [.043, .045, .63], angle);
      }
    }
  }
  function faceHeight(base: number, index: number) { return base + (plan.kind === 'executive' ? 2.29 : index === 0 ? 1.43 : 1.27); }
  for (const side of [-1, 1]) {
    if(!walkThrough||side>0)elevation(side, w - 4.2, d / 2 - .18, bays, 0);
    if(!walkThrough)elevation(side, d - 4.2, w / 2 - .18, level === 3 ? 4 : 5, 1);
    for (const end of [-1, 1]) for (let i = 1; i <= 5; i++) {
      if(walkThrough&&end<0)continue;
      const a = i * .245;
      const x = side * (w / 2 - 2.11 + Math.sin(a) * 2.06), z = storyBuilding.centerZ + end * (d / 2 - 2.11 + Math.cos(a) * 2.06);
      b.box(i % 2 ? 'stone' : 'bronze', [x, y + height * .49, z], [.09, height - .12, .15], side * end * -a);
    }
  }
}

function entrance(b: Builder, detail: boolean, movable: boolean) {
  const z = storyBuilding.entrance.threshold[1];
  slab(b, 'ashlar', 0, .03, 6.83, 7.55, 3.28, .16, .3);
  slab(b, 'cream', 0, .2, 6.61, 7.15, 2.88, .15, .29);
  if (!movable) {
    b.box('black', [0, 1.58, z], [4.86, 2.46, .14]);
    b.box('windowB', [0, 1.55, z + .085], [4.54, 2.27, .05]);
  }
  for (let i = -3; i <= 3; i++) {
    if (movable && Math.abs(i) < 2) continue;
    b.box('walnut', [i * .68, 1.57, z + .15], [.05, 2.38, .12]);
    if (i) b.box('gold', [i * .64, 1.29, z + .22], [.022, .23, .03]);
  }
  b.box('bronze', [0, 2.64, z + .21], [4.75, .04, .12]);
  for (const x of [-3.34, -2.59, 2.59, 3.34]) {
    b.tube('stone', [x, 1.61, 7.43], [.29, 2.57, .29]);
    b.tube('bronze', [x, 2.79, 7.43], [.43, .14, .43]);
    b.tube('ashlar', [x, .44, 7.43], [.43, .24, .43]);
    if (detail) for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      b.tube('cream', [x + Math.sin(a) * .138, 1.62, 7.43 + Math.cos(a) * .138], [.026, 2.22, .026]);
    }
  }
  roof(b, [0, 2.96, 6.97], 7.5, 3.68, .67, detail);
  b.box('roofLip', [0, 2.71, 8.84], [4.54, .54, .17]);
  b.box('gold', [0, 2.45, 8.93], [4.56, .04, .06]);
  b.box('red', [0, .047, 9.61], [2.1, .027, 3.46]);
  for (const x of [-1.13, 1.13]) {
    b.box('gold', [x, .05, 9.64], [.029, .02, 3.38]);
    for (const p of [8.22, 8.58]) {
      b.tube('bronze', [x, .29, p], [.046, .48, .046]);
      b.orb('gold', [x, .55, p], [.095, .095, .095]);
    }
  }
  for (const x of [-1.16, 1.16]) b.box('red', [x, .42, 8.4], [.04, .045, .36]);
}

function terrace(b: Builder, detail: boolean) {
  const roofY = originalRoofElevation;
  const {width,depth}=level(5);
  slab(b,'walk',0,roofY-.21,storyBuilding.centerZ,width,depth,.19,2.09);
  for(const k of [-1,1]){
    b.box('bronze',[k*(width/2-.25),roofY+.12,storyBuilding.centerZ],[.12,.72,depth-3.6]);
    if(k<0)b.box('bronze',[0,roofY+.12,storyBuilding.centerZ+k*(depth/2-.25)],[width-3.6,.72,.12]);
  }
  slab(b, 'walnut', 0, 10.45, -1.06, 20.45, 12.53, .36, 2.4);
  slab(b, 'cream', 0, 10.78, -1.06, 20.6, 12.68, .10, 2.46);
  slab(b, 'walk', 0, roofY - .07, -1.03, 20, 12.06, .08, 2.19);
  // Roof activities and pool are supplied by the same deck as the playable floor.
  roof(b, [9,13.95,-16.6],8.1,5.7,.71,detail);
  for(const k of [-1,1]){
    b.box('nightGlass',[9+k*3.9,12.29,-16.6],[.12,2.7,5.4]);
    b.box('nightGlass',[9,12.29,-16.6+k*2.7],[7.8,2.7,.12]);
  }
  b.box('walnut',[-4,11.48,-3.02],[7.72,1.04,1.04]);
  b.box('cream',[-4,12.03,-3.02],[7.81,.07,1.17]);
  for(let i=0;i<16;i++)b.box('slat',[-7.68+i*.49,13.45,-3.97],[.19,.09,2.93]);
  for(const x of [-7.6,-.4])b.box('bronze',[x,12.13,-3.69],[.1,2.54,.1]);
}

function grounds(b: Builder, _detail: boolean,_vehicles:boolean, _section:boolean) {
  const { width, depth, centerZ } = storyBuilding.base;
  slab(b, 'base', 0, -.99, centerZ, width, depth, .75, .47);
  slab(b, 'bronze', 0, -.39, centerZ, width, depth, .037, .47);
  slab(b, 'dark', 0, -.24, 1.44, 27.76, 21.71, .26, .47);
  slab(b, 'lawn', 0, -.018, 1.44, 27.4, 21.37, .04, .42);
  slab(b, 'walk', 0, .023, 9.98, 26.91, 3.69, .02, .63);
  slab(b, 'walk', 0, .036, 7.9, 26.5, 1.06, .045, .5);
  slab(b, 'walk', 0, .021, -8.06, 23.3, 1.16, .04, .37);
  for (const x of [-11.88, 11.88]) {
    slab(b, 'walk', x, .027, -.45, 1.2, 16.11, .04, .42);
    slab(b, 'ashlar', x, .049, -.45, .07, 15.75, .012, .032);
  }
  for (let n = -11; n <= 11; n++) {
    if (Math.abs(n) > 1) b.box('ashlar', [n * 1.09, .069, 7.9], [.017, .008, 1.04]);
    if (Math.abs(n) > 2 && n % 2 === 0) b.box('walk', [n * 1.03, .049, 11.25], [.55, .012, .044]);
  }
  for(const side of [-1,1]){
    for(const x of [5.7,11.8]){
      b.box('dark',[side*x,.056,8.54],[.75,.019,.25]);
      for(let i=-4;i<=4;i++)b.box('ashlar',[side*x+i*.082,.071,8.54],[.033,.02,.22]);
    }
  }
  for (const p of [-11.3, -6.6, -3.9, 3.9, 6.6, 11.3]) {
    b.tube('bronze', [p, .68, 7.61], [.068, 1.14, .068]);
    b.box('windowB', [p, 1.28, 7.61], [.17, .19, .17]);
    b.box('roofLip', [p, 1.4, 7.61], [.22, .048, .22]);
  }
  for (const x of [-10.22, 10.65]) {
    b.box('walnut', [x, .35, 7.65], [1.28, .09, .42]);
    b.box('slat', [x, .58, 7.46], [1.28, .41, .08]);
    for (const side of [-1, 1]) b.box('bronze', [x + .5 * side, .18, 7.66], [.09, .36, .36]);
  }

}

function garden(group: Group, b: Builder, detail: boolean) {
  const specimens = [
    [6.27, 6.64, 2.69], [-6.46, 6.29, 2.56], [-10.42, 6.45, 2.33],
    [-8.41, 3.94, 1.55, level(5).elevation+.04], [-5.78, 2.12, 1.64, level(5).elevation+.04], [8.63, -.46, 1.58, level(5).elevation+.04],
  ];
  const trunk = new ConeGeometry(.13, 1, 7, 1, false);
  const frond = new BufferGeometry();
  frond.setAttribute('position', new Float32BufferAttribute([
    0, 0, 0, -.14, .22, .33, 0, .32, .55, .14, .22, .33, -.19, .18, .72, .19, .18, .72, 0, -.12, 1.15,
  ], 3));
  frond.setIndex([0,1,2,0,2,3,1,4,2,2,5,3,4,6,2,2,6,5]);
  frond.computeVertexNormals();
  const fronds = detail ? 11 : 7;
  const leaves = new InstancedMesh(frond, new MeshStandardMaterial({ color: '#ffffff', roughness: .86, side: DoubleSide }), specimens.length * fronds);
  const model = new Object3D();
  const shades = ['#337441', '#639638', '#235937', '#186046', '#82a949'];
  for (let i = 0; i < specimens.length; i++) {
    const [x, z, h, y = .04] = specimens[i];
    b.add('slat', trunk, [x, y + h / 2, z], [.85, h, .85]);
    if (y > 1) b.tube('ashlar', [x, y + .088, z], [.94, .22, .94]);
    for (let j = 0; j < fronds; j++) {
      const f = 1 + ((i + j * 7) % 6) * .072, pitch = j % 4 ? -.08 : -.37;
      model.position.set(x, y + h - .08, z);
      model.rotation.set(pitch, j * Math.PI * 2 / fronds + i * .65, 0, 'YXZ');
      model.scale.set(f, f, f * h * .39);
      model.updateMatrix();
      leaves.setMatrixAt(i * fronds + j, model.matrix);
      leaves.setColorAt(i * fronds + j, new Color(shades[(i + j) % shades.length]));
    }
  }
  trunk.dispose();
  leaves.name='Shade trees';leaves.computeBoundingSphere();
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  group.add(leaves);
  const shrubs = new InstancedMesh(new SphereGeometry(.55, detail ? 10 : 6, 5),
    new MeshStandardMaterial({ color: '#ffffff', roughness: .91,flatShading:true }), 105);
  for (let i = 0; i < shrubs.count; i++) {
    const f = i * 1.618, edge = i%5, r = .36 + ((i * 7) % 21) / 52;
    const x = edge < 2 ? (edge ? -1 : 1) * (13.84 + Math.sin(f) * .12)
      : edge === 2 ? Math.cos(f) * 11.13 : Math.sin(f) * 8.85;
    const z = edge < 2 ? -10 + (i % 31) / 31 * 9.55 : edge === 2 ? -20.82 : 4.51;
    model.position.set(x, (edge > 2 ? level(5).elevation+.01 : .02) + r * .34, z);
    model.rotation.set(0, f, 0);
    model.scale.set(r * 1.46, r * 1.29, r);
    model.updateMatrix();
    shrubs.setMatrixAt(i, model.matrix);
    shrubs.setColorAt(i, new Color(i % 18 === 0 ? '#8c5357' : shades[(i + 3) % shades.length]));
  }
  shrubs.name='Flower beds';shrubs.computeBoundingSphere();
  shrubs.receiveShadow = true;
  group.add(shrubs);
}

function plaque(roofSign = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 192;
  const c = canvas.getContext('2d')!;
  c.textAlign = 'center';
  c.fillStyle = '#ffdb9b';
  c.font = roofSign ? '54px Georgia' : '64px Georgia';
  c.fillText(roofSign ? 'S K Y   B A R' : 'A U R E L I A', 384, 89);
  if (!roofSign) { c.font = '26px Georgia'; c.fillText('G R A N D   S A I G O N', 384, 129); }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const sign = new Mesh(new PlaneGeometry(roofSign ? 3.3 : 4.28, roofSign ? .49 : .76),
    new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
  sign.position.set(roofSign ? 1.4 : 0, roofSign ? 12.48 : 2.7, roofSign ? -.23 : 8.94);
  return sign;
}

function createExterior(detail: boolean, cutaway: boolean, movable: boolean, vehicles:boolean, section:boolean) {
  const root = new Group(), colors = materials();
  root.name=cutaway?'Hotel section':section?'Hotel base':'Hotel facade';
  const base = batcher(detail);
  const combine = !detail && !cutaway && !section;
  grounds(base, detail,vehicles,section||movable);
  if (!cutaway&&!section) {
    garden(root, base, detail);
    entrance(base, detail, movable);
    root.add(plaque());
  }
  if (!combine) base.emit(root, colors);
  const parts = facades.map(({elevation:y,kind}, index) => {
    const part = new Group(), b = combine ? base : batcher(detail);
    if (!cutaway) facade(b, index, detail,movable&&index===0,section);
    else {
      slab(b, 'stone', 0, y, storyBuilding.centerZ, facades[index].width, facades[index].depth, .18, 1.35);
      b.box('slat', [0, y + 1.12, -7.06], [20.6, 2.14, .17]);
      b.box('ashlar', [-10.34, y + 1.12, -.98], [.17, 2.14, 12.03]);
      if (index === 0) {
        // Reception axis and two lounge clusters mirror the detailed lobby.
        b.box('red', [0, y + .2, 2.1], [3.9, .045, 5.75]);
        b.box('walnut', [-5.54, y + .61, -3.87], [5.25, .84, 1.26]);
        b.box('gold', [-5.54, y + 1.02, -3.87], [5.34, .06, 1.35]);
        for (const x of [-7.8, 7.8]) for (const z of [-.8, 3.4]) {
          b.tube('bronze', [x, y + .46, z], [.13, .46, .13]);
          b.tube('stone', [x, y + .69, z], [1.25, .10, .96]);
          for (const sign of [-1, 1]) {
            b.box('slat', [x + sign * 1.03, y + .39, z], [.73, .26, 1.19]);
            b.box('red', [x + sign * 1.03, y + .56, z], [.67, .20, 1.07]);
            b.box('walnut', [x + sign * 1.38, y + .71, z], [.14, .58, 1.14]);
          }
        }
      } else if(kind === 'executive') {
        const [x,z,w,d] = boardroom.bounds;
        b.box('walnut',[x,y+.22,z],[w,.06,d]);
        const [tx,tz,tw,td] = boardroom.table;
        b.box('gold',[tx,y+.8,tz],[tw,.12,td]);
        for(const room of executiveRooms) {
          const [rx,rz,rw,rd]=room.rect;
          b.box('cream',[rx,y+.22,rz],[rw,.05,rd]);
          b.box('ashlar',[rx+rw/2,y+1.24,rz],[.14,2.04,rd]);
        }
      }
    }
    if (!combine) b.emit(part, colors);
    root.add(part);
    return part;
  });
  const rooftop = new Group(), upper = batcher(detail);
  if(!section)terrace(upper, detail);
  if (combine) base.emit(root, colors);
  upper.emit(rooftop, colors);
  if(!section)rooftop.add(plaque(true));
  root.add(rooftop);
  return { root, parts, rooftop, colors };
}

export function Exterior({ season,view, quality, amber, movable = false, vehicles=true, below }: { season:Season;view: ShowView; quality: Quality; amber: number; movable?: boolean; vehicles?:boolean; below?:import('./building').Floor }) {
  const cutaway = view === 'cutaway';
  const section=below!==undefined;
  const { root, parts, rooftop, colors } = useMemo(() => createExterior(quality !== 'low', cutaway, movable,vehicles,section), [quality, cutaway, movable,vehicles,section]);
  useEffect(()=>{
    colourGarden(root,season);
    colors.lawn.color.set(season==='Đông'?'#eef5ff':season==='Thu'?'#dda450':palette.lawn);
    colors.walk.color.set(season==='Đông'?'#ffffff':palette.walk);
  },[root,colors,season]);
  parts.forEach((part,i)=>{part.visible=below===undefined||facades[i].elevation<level(below).elevation;});
  useEffect(() => {
    parts.forEach((part, i) => { part.position.y = view === 'cutaway' ? i * .99 : 0; });
    rooftop.position.y = level(5).elevation - originalRoofElevation + (view === 'cutaway' ? parts.length * .99 : 0);
    for (const shade of luminous) colors[shade].emissiveIntensity = shade === 'turquoise' ? amber * .32 : amber * .94;
  }, [amber, colors, parts, rooftop, view]);
  useEffect(() => () => {
    root.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      obj.geometry.dispose();
      if(obj instanceof InstancedMesh)obj.dispose();
      if (Object.values(colors).includes(obj.material)) return;
      obj.material.map?.dispose();
      obj.material.dispose();
    });
    Object.values(colors).forEach((material) => {material.map?.dispose();material.dispose();});
  }, [colors, root]);
  return <>
    <primitive key={root.uuid} object={root} />
    {!cutaway&&!section&&<><Christmas area="entrance"/><Christmas area="balconies"/></>}
    {cutaway&&facades.map((plan,i)=>plan.kind==='room'&&
      <group key={plan.id} position={[0,plan.elevation+i*.99+.19,0]}>
        <GuestFloor floor={plan.id} compact/>
      </group>)}
  </>;
}

