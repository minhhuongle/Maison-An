import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace } from 'three';
import {surfaceTexture} from './gardenMaterials';
import type {Journey} from './journey';
import { lighting, type Lighting } from './showcaseState';
import {districtCells,landmarks} from './district';
import {LandOffice,type LandView} from './LandOffice';
import {houseHeight} from './festival';
import {cityBlocks} from './urbanFootprints';
import {Neighbourhood} from './Neighbourhood';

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
  land.name='distant-ground';land.rotation.x=-Math.PI/2;land.position.y=-1.006;stage.add(land);
  const trimPalette = nighttime ? ['#a59b86','#b9aa8e','#8f9daa'] : ['#f3e6cd','#e5cfa9','#cfd8d6'];
  const accentPalette = nighttime ? ['#a4573e','#3f7c6c','#b98a3e'] : ['#c96a45','#3e8b76','#d4a341'];
  const roofPalette = nighttime ? ['#5b626d','#6a6260','#5a6a70'] : ['#9ca5ad','#b2a79a','#95a9af'];
  function building({x,z,seed,close,w:width,d:depth}:ReturnType<typeof cityBlocks>[number]) {
    const height = houseHeight(seed,close);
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
  // Preserve the adjoining skyline but leave both rings and all terminal approaches clear.
  cityBlocks().forEach(building);
  for(const cell of districtCells(low)){
    const {x,z,h,w,id}=cell;
    if(x>-265-w&&x<339+w&&z>-228-w&&z<112+w)continue;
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

export function City({ preset, low, world, vehicles, landView }: { landView?:LandView; preset: Lighting; low: boolean; world:Journey; vehicles:boolean }) {
  const reduced=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)'),[]);
  const birds = useRef<Group>(null);
  useFrame(() => {
    const t = reduced.matches?0:world.staffSeconds;
    if (birds.current) {
      birds.current.position.x = (t*1.6)%104-52;
      birds.current.children.forEach((bird,i) => {
        const flap = .49*Math.sin(t*5.3+i*.9);
        bird.children[0].rotation.z = flap; bird.children[1].rotation.z = -flap;
      });
    }
  });
  const city = useMemo(() => makeCity(preset, low), [preset, low]);
  useEffect(()=>{
    const ground=city.getObjectByName('distant-ground');
    if(ground instanceof Mesh)ground.material.color.set(world.season==='Đông'?'#e5ecf1':world.season==='Thu'?'#b4925b':preset==='night'||preset==='evening'?'#304841':'#739065');
  },[city,world.season,preset]);
  useEffect(() => () => city.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    node.material.map?.dispose();
    node.material.dispose();
    if (node instanceof InstancedMesh) node.dispose();
  }), [city]);
  return <>
    <primitive key={city.uuid} object={city} />
    <LandOffice world={world} view={landView}/>
    <Neighbourhood previewHour={lighting[preset].hour} world={world} vehicles={vehicles} night={preset==='night'||preset==='evening'}/>
    {world.season!=='Đông' && !low && lighting[preset].hour < 19 && <group ref={birds} position={[0,17,-28]}>{[0,1,2,3].map((i) => <group key={i} position={[i*1.1,-i*.28,i*.22]}>
      {[-1,1].map((side) => <group key={side}><mesh position={[side*.25,0,0]}><boxGeometry args={[.49,.04,.10]}/><meshBasicMaterial color="#495867"/></mesh></group>)}
    </group>)}</group>}
  </>;
}

