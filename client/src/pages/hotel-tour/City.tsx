import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace } from 'three';
import {surfaceTexture} from './gardenMaterials';
import type {Journey} from './journey';
import { lighting, type Lighting } from './showcaseState';
import {districtCells,landmarks} from './district';
import {Neighbourhood,quay} from './Neighbourhood';

const sky = {
  day: { dome: '#a7cadc', horizon: '#e8e1c8', river: '#538d9e', lights: .13 },
  sunset: { dome: '#776e90', horizon: '#e8ab85', river: '#616f92', lights: .8 },
  night: { dome: '#101a34', horizon: '#4f5578', river: '#2b4869', lights: 1.4 },
};

function texture(draw: (context: CanvasRenderingContext2D) => void) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 128;
  draw(surface.getContext('2d')!);
  const map = new CanvasTexture(surface);
  map.colorSpace = SRGBColorSpace;
  return map;
}
type Piece = { x: number; y: number; z: number; w: number; h: number; d: number; color: string };
function series(geometry: BoxGeometry | CylinderGeometry, pieces: Piece[], material: MeshStandardMaterial) {
  const mesh = new InstancedMesh(geometry, material, pieces.length), item = new Object3D(), color = new Color();
  pieces.forEach(({ x, y, z, w, h, d, color: tint }, i) => {
    item.position.set(x, y, z); item.scale.set(w, h, d); item.updateMatrix();
    mesh.setMatrixAt(i, item.matrix); mesh.setColorAt(i, color.set(tint));
  });
  mesh.computeBoundingSphere();
  return mesh;
}
function makeCity(preset: Lighting, low: boolean) {
  const nighttime = preset === 'night' || preset === 'evening';
  const eveningStyle = preset === 'sunrise' || preset === 'sunset';
  const stage = new Group(), theme = sky[nighttime ? 'night' : eveningStyle ? 'sunset' : 'day'], walls: Piece[] = [], windows: Piece[] = [];
  // A warmer, more varied district: sand, sage, terracotta and blue-grey houses the hotel as a Saigon quarter.
  const district = (nighttime ? ['#546783','#64748a','#667087','#48617d','#647082','#516887','#75695f','#5f776f']
    : ['#d9c39c','#b88f74','#9db4c2','#6e8296','#cbb58c','#8fae9e','#a89a86','#c28a6f','#7e9cb4','#d6b98a']);
  const skylineTint = (nighttime ? ['#64789a','#71819d','#77739a','#587390','#74819a','#657b9a']
    : ['#a9bdd0','#b9c7cf','#c6c3b4','#8ca7bd','#c3bba7','#9cb4c6']);
  const rooftops: Piece[] = [], seats: Piece[] = [], skyline:Piece[]=[];
  const trims: Piece[] = [], roofs: Piece[] = [], accents: Piece[] = [], beacons: Piece[] = [];
  // Keep the distant blocks grounded and join the street edge to the blocks across the river.
  const land=new Mesh(new PlaneGeometry(22200,22200),new MeshStandardMaterial({
    color:nighttime?'#304841':'#739065',roughness:1}));
  land.rotation.x=-Math.PI/2;land.position.y=-1.006;stage.add(land);
  for(let side=-1;side<=1;side+=2){
    for(let i=side<0?-1:-3;i<=2;i++){
      const x=side*14,z=i*3.15;
      seats.push({x,z,y:.08,w:1.03,h:.2,d:2.86,color:'#595d4b'});
    }
    seats.push({x:side*14,z:8.04,y:.08,w:1.03,h:.2,d:.5,color:'#595d4b'});
    seats.push({x:side*13.97,z:10.04,y:.006,w:1.29,h:.04,d:3.51,color:'#474541'});
    for(let i=-8;i<9;i++){
      const z=side===1?28:-45,x=i*8;
      seats.push({x,z,y:-.74,w:8,h:.43,d:side===1?10:18,color:'#756f67'});
      // Low shopfronts facing the drop-off. Keep the view of the hotel open.
      if(side===1&&i!==0&&Math.abs(i)!==6){
        const h=3.2+Math.abs(i*3%4)*.56;
        walls.push({x,z:z+1.4,y:(h-.53)/2,w:7.83,h:h+.53,d:6.4,color:district[(i+12)%district.length]});
        seats.push({x,z:z+1.4,y:h,w:8,h:.19,d:6.72,color:'#53443b'});
        seats.push({x,z:z-2.39,y:2,w:7.72,h:.13,d:1.35,color:i%2?'#38584c':'#995641'});
        trims.push({x,z:z-2.44,y:h-.33,w:7.4,h:.26,d:.1,color:i%2?'#79ad9b':'#d49a6c'});
        for(const off of [-2.65,0,2.65]){
          windows.push({x:x+off,z:z-1.83,y:.91,w:2.28,h:1.56,d:.095,color:nighttime?'#f2b765':'#425461'});
          windows.push({x:x+off,z:z-1.83,y:h-.76,w:1.92,h:.74,d:.095,color:nighttime?'#e5c474':'#596865'});
        }
      }
    }
  }
  for(let i=-9;i<=9;i++){
    seats.push({x:i*5,z:-17.38,y:-.44,w:4.99,d:7.99,h:.87,color:'#918879'});
  }
  const trimPalette = nighttime ? ['#a59b86','#b9aa8e','#8f9daa'] : ['#f3e6cd','#e5cfa9','#cfd8d6'];
  const accentPalette = nighttime ? ['#a4573e','#3f7c6c','#b98a3e'] : ['#c96a45','#3e8b76','#d4a341'];
  const roofPalette = nighttime ? ['#5b626d','#6a6260','#5a6a70'] : ['#9ca5ad','#b2a79a','#95a9af'];
  function building(x: number, z: number, seed: number, close = false) {
    const width = (close ? 3.6 : 2.1) + seed % 8 * .42, depth = 2.3 + seed % 5 * .55;
    const height = (close ? 2.5 : 4.1) + (seed * 131 % 17) * (close ? .28 : .67);
    const trim = trimPalette[seed % trimPalette.length], accent = accentPalette[(seed + 1) % accentPalette.length];
    walls.push({ x, y: height / 2 - .96, z, w: width, h: height, d: depth, color: district[seed % district.length] });
    rooftops.push({ x, y: height - .96, z, w: width * 1.05, h: .15, d: depth * 1.03, color: roofPalette[seed % roofPalette.length] });
    // Light stone cornice, coloured plinth and a band under the roof.
    trims.push({ x, y: height - .96 - .07, z, w: width * 1.07, h: .14, d: depth * 1.07, color: trim });
    trims.push({ x, y: -.96 + .17, z, w: width * 1.02, h: .34, d: depth * 1.02, color: accent });
    trims.push({ x, y: height - .96 - .36, z: z + depth / 2 + .035, w: width * .98, h: .12, d: .07, color: accent });
    if (close) {
      // Shopfront awning and entrance for the houses nearest the hotel.
      accents.push({ x, y: 1.28, z: z + depth / 2 + .22, w: width * .72, h: .1, d: .42, color: accent });
      accents.push({ x, y: -.96 + .88, z: z + depth / 2 + .05, w: .95, h: 1.76, d: .1, color: '#3b3f45' });
    }
    if (seed % 4 === 0) rooftops.push({ x: x - .16, y: height * 1.08 - .96, z, w: width * .61, h: height * .16, d: depth * .65, color: district[(seed + 1) % district.length] });
    // Rooftop plant: water tank, air-conditioning box and a slim mast.
    roofs.push({ x: x + width * .24, y: height - .96 + .21, z: z - depth * .14, w: .46, h: .42, d: .46, color: roofPalette[(seed + 2) % roofPalette.length] });
    roofs.push({ x: x - width * .27, y: height - .96 + .13, z: z + depth * .17, w: .62, h: .26, d: .5, color: trim });
    beacons.push({ x, y: height - .96 + .62, z: z - depth * .21, w: .07, h: .55, d: .07, color: '#b9462f' });
    for (let row = 1; row < Math.floor(height / .78); row++) {
      if (low && row % 2 === 0) continue;
      const tint = lighting[preset].amber < .35 || (row + seed) % 3 ? '#586a81' : '#e6b781';
      // Two intersecting bands wrap all four elevations in one instanced batch.
      const y=row*.75-.42;
      if(y>height-1.18)break;
      windows.push({x,y,z,w:width*.76,h:.33,d:depth+.08,color:tint});
      windows.push({x,y,z,w:width+.08,h:.33,d:depth*.68,color:tint});
      if (row % 2 === 0) trims.push({ x, y: row * .75 - .30, z: z + depth / 2 + .045, w: width * .9, h: .05, d: .05, color: trim });
    }
  }
  for (let i = 0; i < (low ? 24 : 43); i++) {
    const x = -81 + i * (low ? 6.9 : 3.76);
    building(x, -42 - (i * 13 % 12), i + 17);
  }
  // The west wing of the PA01 offices extends to x=-23.6. Account for the
  // neighbour's half-width and leave a gap for the camera at the loading bay.
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) building(side * ((side<0?33:26) + i * 5.1), -12.5 - (i % 2) * 4.3, i + (side > 0 ? 11 : 4), true);
  for(let i=-7;i<=7;i++) building(i*8,40+(i*i%5),i+46);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++)building(side*((side<0?36:32)+i%2*6),i*8-4,i+76+(side>0?5:0));
    for(let i=0;i<5;i++)building(side*(55+(i%2)*2),i*7.6-15,i+86+(side>0?5:0),true);
  }
  // Flush transitions to the portico, carriageway, opposite pavement and rear loading lane.
  seats.push({x:0,y:-.48,z:1,w:96,h:.929,d:43,color:'#999081'});
  seats.push({x:0,y:-.5,z:-38.62,w:127,h:.97,d:6.56,color:'#ac9f8e'});
  seats.push({x:0,y:-.5,z:32.8,w:127,h:.92,d:8.88,color:'#9d9488'});
  seats.push({x:0,y:-.5,z:25.39,w:127,h:.93,d:6.32,color:'#b7ab98'});
  seats.push({x:0,y:-.53,z:42,w:127,h:.93,d:10,color:'#889659'});
  for(let i=-14;i<=14;i++){
    const x=i*3;
    if([17.7,-17.7,-27.5].some(c=>Math.abs(x-c)<3.5))continue;
    seats.push({x,y:.02,z:19.95,w:1.55,d:.085,h:.006,color:'#eee4c4'});
    seats.push({x,y:.023,z:22.28,w:3,h:.088,d:.14,color:'#e0cfac'});
  }
  for(const x of [-13,0,13])for(let i=0;i<9;i++)
    seats.push({x,y:.036,z:17.94+i*.5,w:2.13,h:.008,d:.294,color:'#e2dbc4'});
  for(const cell of districtCells(low)){
    const {x,z,h,w,id}=cell;
    skyline.push({x,z,y:h/2-1,w,d:w*.84,h,color:skylineTint[id%skylineTint.length]});
    if(nighttime&&id%3===0)windows.push({x,z,y:h*.83,w:w+.03,d:w*.84+.03,h:1.6,color:'#e9b970'});
    if(h>40&&id%4===0)beacons.push({x,z,y:h-1+.5,w:Math.max(.7,w*.12),h:1.1,d:Math.max(.7,w*.1),color:'#b9462f'});
  }
  for(let z=-9900;z<=9900;z+=100){
    seats.push({x:495+143*Math.sin(z/710),z,w:270,d:101,y:-.98,h:.07,color:theme.river});
  }
  landmarks.forEach(([,x,z],i)=>{
    if(!i)return;
    const tower=i===2||i===14,park=i===1||i===7,bridge=i>=3&&i<=5;
    const h=i===2?460:i===14?255:bridge?14:park?6:i===11?35:18,w=bridge?302:park?87:45;
    walls.push({x,z,y:h/2-1,h,w,d:bridge?16:w,color:park?'#578165':tower?'#697f95':'#dbc39a'});
    if(tower)for(let k=1;k<=4;k++)walls.push({x:x+k*9,z,y:h*(5-k)/10-1,h:h*(5-k)/5,w:18,d:26,color:'#92a6b1'});
    if(!park)windows.push({x,z,y:h-1,w:w+.2,h:1.22,d:bridge?16:w+.2,color:nighttime?'#ffe2af':'#bea16e'});
    if(tower||i===11)beacons.push({x,z,y:h-.5,w:1.6,h:1.3,d:1.6,color:'#b9462f'});
  });
  for (const side of [-1, 1]) {
    seats.push({ x: side * 18, y: -.81, z: 4.8, w: 8, h: .28, d: 12.9, color: '#a6a198' });
    seats.push({ x: side * 16.02, y: -.75, z: 7.8, w: 3.2, h: .11, d: .14, color: '#d7d0b9' });
  }
  const facade=surfaceTexture('windows',nighttime);
  facade.repeat.set(2,2);
  stage.add(series(new BoxGeometry(),skyline,new MeshStandardMaterial({map:facade,roughness:.65,
    emissiveMap:facade,emissive:nighttime?'#ffcea0':'#000000',emissiveIntensity:.16})));
  stage.add(series(new BoxGeometry(1, 1, 1), walls, new MeshStandardMaterial({ color: '#ffffff', roughness: .73 })));
  stage.add(series(new BoxGeometry(1, 1, 1), windows, new MeshStandardMaterial({ color: '#ffffff', roughness: .45, emissive: '#8b633b', emissiveIntensity: theme.lights * .3 })));
  stage.add(series(new CylinderGeometry(.66, .74, 1, 4).rotateY(Math.PI/4), rooftops, new MeshStandardMaterial({ color: '#ffffff', roughness: .81 })));
  stage.add(series(new BoxGeometry(1, 1, 1), trims, new MeshStandardMaterial({ color: '#ffffff', roughness: .62 })));
  stage.add(series(new BoxGeometry(1, 1, 1), roofs, new MeshStandardMaterial({ color: '#ffffff', roughness: .78 })));
  stage.add(series(new BoxGeometry(1, 1, 1), accents, new MeshStandardMaterial({ color: '#ffffff', roughness: .6 })));
  stage.add(series(new BoxGeometry(1, 1, 1), beacons, new MeshStandardMaterial({ color: '#ffffff', roughness: .5, emissive: '#ff4a2e', emissiveIntensity: nighttime ? 1.1 : .18 })));
  stage.add(series(new BoxGeometry(1, 1, 1), seats, new MeshStandardMaterial({ color: '#ffffff' })));

  const river = new Mesh(new PlaneGeometry(170, 10.8), new MeshStandardMaterial({ color: theme.river, roughness: .32, metalness: .3 }));
  river.rotation.x = -Math.PI / 2; river.position.set(0, -.95, -30); stage.add(river);
  const ripples: Piece[] = [];
  for (let i = 0; i < 46; i++) ripples.push({ x: -61 + ((i * 71) % 121), y: -.942, z: -25 - (i * 13 % 9),
    w: .8 + i % 6 * .63, h: .007, d: .035, color: theme.horizon });
  stage.add(series(new BoxGeometry(1, 1, 1), ripples, new MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .33 })));

  const shade = texture((context) => {
    const gradient = context.createRadialGradient(64, 64, 10, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(12, 23, 37, .73)');
    gradient.addColorStop(.65, 'rgba(12, 23, 37, .38)');
    gradient.addColorStop(1, 'rgba(12, 23, 37, 0)');
    context.fillStyle = gradient; context.fillRect(0, 0, 128, 128);
  });
  const shadow = new Mesh(new PlaneGeometry(34.4, 23), new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, -1.004, 1.36); stage.add(shadow);
  return stage;
}

function makeStreetCars(){
  const fleet=new Group();
  fleet.name='Boulevard traffic';
  const bodies:Piece[]=[],signals:Piece[]=[];
  // Each row is a single direction. Repeat outside the central block.
  for(const street of [19.95,quay])for(const direction of [-1,1]){
    const lane=new Group();
    for(const i of [-2,-1,0,1,2]){
      const x=i*15+(i%2)*1.7;
      const color=['#7c3532','#e3dcca','#b58932','#23534b','#3e5063'][direction*i+2];
      bodies.push({x,y:.374,z:0,w:2.27,d:1.03,h:.414,color},
        {x:x-direction*.116,y:.74,z:0,w:1.39,d:.955,h:.38,color:'#253648'},
        {x:x-direction*.116,y:.967,z:0,w:1.42,d:.976,h:.082,color});
      for(const k of [-1,1]){
        bodies.push({x:x+.687*k,y:.197,z:0,w:.40,d:1.09,h:.33,color:'#171d22'});
        signals.push({x:x+1.144*direction,y:.419,z:k*.31,w:.044,h:.13,d:.25,color:'#fff3c7'},
          {x:x-1.144*direction,y:.419,z:k*.31,w:.044,h:.13,d:.25,color:'#b42814'});
      }
    }
    lane.position.z=street+direction*1.08;
    const shell=series(new BoxGeometry(),bodies,new MeshStandardMaterial({roughness:.61}));
    const bulbs=series(new BoxGeometry(),signals,new MeshStandardMaterial({emissive:'#ffae60',emissiveIntensity:.38}));
    for(const mesh of [shell,bulbs]){
      mesh.userData.initial=mesh.instanceMatrix.array.slice();
      mesh.frustumCulled=false;
    }
    shell.castShadow=true;
    lane.add(shell,bulbs);
    fleet.add(lane);
    bodies.length=0;signals.length=0;
  }
  return fleet;
}

export function City({ preset, low, world, vehicles }: { preset: Lighting; low: boolean; world:Journey; vehicles:boolean }) {
  const traffic=useMemo(makeStreetCars,[]);
  const reduced=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)'),[]);
  const boats = useRef<Group>(null), birds = useRef<Group>(null);
  useFrame(() => {
    const t = reduced.matches?0:world.staffSeconds;
    if(vehicles&&traffic.userData.last!==t){
      traffic.userData.last=t;
      for(const [i,lane] of traffic.children.entries()){
        const shift=t*(i%2===0?-3.8:4.32)+i*7;
        const body=lane.children[0] as InstancedMesh;
        const lights=lane.children[1] as InstancedMesh;
        for(const [mesh,pieces] of [[body,5],[lights,4]] as const){
          const a=mesh.instanceMatrix.array,initial=mesh.userData.initial as Float32Array;
          for(let j=0;j<5;j++){
            const root=16*j*pieces+12;
            const x=(j-2)*15+((j-2)%2)*1.7+shift;
            const dx=shift-75*Math.floor((x+37.5)/75);
            for(let n=0;n<pieces;n++)a[root+n*16]=initial[root+n*16]+dx;
          }
          mesh.instanceMatrix.needsUpdate=true;
        }
      }
    }
    if (boats.current) boats.current.children.forEach((boat,i) => { boat.position.x = (t*.66+i*23)%96-48; });
    if (birds.current) {
      birds.current.position.x = (t*1.6)%104-52;
      birds.current.children.forEach((bird,i) => {
        const flap = .49*Math.sin(t*5.3+i*.9);
        bird.children[0].rotation.z = flap; bird.children[1].rotation.z = -flap;
      });
    }
  });
  const city = useMemo(() => makeCity(preset, low), [preset, low]);
  useEffect(()=>()=>traffic.traverse(node=>{
    if(node instanceof InstancedMesh){node.geometry.dispose();node.material.dispose();node.dispose();}
  }),[traffic]);
  useEffect(() => () => city.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    node.material.map?.dispose();
    node.material.dispose();
    if (node instanceof InstancedMesh) node.dispose();
  }), [city]);
  return <>
    <primitive key={city.uuid} object={city} />
    <Neighbourhood/>
    <primitive object={traffic} visible={vehicles} />
    {!low && <group ref={boats}>{[-28,-32].map((z,i) => <group key={z} position={[-13+i*28,-.81,z]}>
      <mesh><boxGeometry args={[2.2,.15,.62]}/><meshStandardMaterial color="#656d75" /></mesh>
      <mesh position={[-.11,.17,0]}><boxGeometry args={[.72,.25,.52]}/><meshStandardMaterial color="#c0ada0" emissive="#94765a" emissiveIntensity={lighting[preset].amber*.23}/></mesh>
    </group>)}</group>}
    {!low && lighting[preset].hour < 19 && <group ref={birds} position={[0,17,-28]}>{[0,1,2,3].map((i) => <group key={i} position={[i*1.1,-i*.28,i*.22]}>
      {[-1,1].map((side) => <group key={side}><mesh position={[side*.25,0,0]}><boxGeometry args={[.49,.04,.10]}/><meshBasicMaterial color="#495867"/></mesh></group>)}
    </group>)}</group>}
  </>;
}

