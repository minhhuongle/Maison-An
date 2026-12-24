import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type MeshStandardMaterial } from 'three';

// One tile per material. Seeded grain stays registered when the lighting preset changes.
export function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}

export function surfaceTexture(kind: 'grass'|'stone'|'falloff'|'windows', night = false) {
  const canvas = document.createElement('canvas');
  const size = kind === 'falloff' ? 64 : 256;
  canvas.width = canvas.height = size;
  const p = canvas.getContext('2d')!, random = seeded(16323);
  if (kind === 'falloff') {
    const g = p.createRadialGradient(32,32,0,32,32,32);
    for (const [fraction,alpha] of [[0,1],[.22,.8],[.5,.4],[.8,.08],[1,0]])
      g.addColorStop(fraction,'rgba(255,255,255,'+alpha+')');
    p.fillStyle = g;
    p.fillRect(0,0,size,size);
  } else if (kind === 'windows') {
    p.fillStyle = night ? '#727993' : '#bfccd1';
    p.fillRect(0,0,size,size);
    for(let y=0;y<16;y++) for(let x=0;x<9;x++) {
      const lit = random() < .29;
      p.fillStyle = night ? lit ? '#ffe4b9' : '#47547a' : lit ? '#9dabb6' : '#839aab';
      p.fillRect(x*size/9+1,y*16+1,26,13);
    }
  } else {
    const lawn = kind === 'grass';
    p.fillStyle = lawn ? '#f4fcde' : '#a89679';
    p.fillRect(0,0,size,size);
    if (lawn) {
      p.fillStyle = 'rgba(41,105,58,.11)';
      for (let x=0;x<size;x+=128) p.fillRect(x,0,64,size);
      p.fillStyle = 'rgba(47,80,38,.045)';
      for (let y=0;y<size;y+=64) p.fillRect(0,y,size,32);
    } else {
      for (let row=0;row<6;row++) for (let col=-1;col<4;col++) {
        const x=(col+(row%2)*.5)*64, y=row*size/6;
        p.fillStyle=['#eee1c7','#f5ead7','#e9dac1','#f5e7d2'][(row*3+(col+4)%4)%4];
        p.fillRect(x+.75,y+.75,62.5,size/6-1.5);
        p.fillStyle='#fff6e7';p.fillRect(x+1,y+1,62,.75);
      }
    }
    const image=p.getImageData(0,0,size,size);
    for(let i=0;i<image.data.length;i+=4) {
      const delta=(random()+random()-1)*(lawn?58:17);
      for(let j=0;j<3;j++)image.data[i+j]+=delta;
    }
    p.putImageData(image,0,0);
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  if(kind!=='falloff')map.wrapS=map.wrapT=RepeatWrapping;
  return map;
}

// World-space paving and turf, including the old extruded PA01 platform.
export function tileGround(material: MeshStandardMaterial, kind:'grass'|'stone') {
  material.map=surfaceTexture(kind);
  const repeat=kind==='grass' ? 5.6 : 3.8;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vec4 patchPosition=vec4(position,1.);
      #ifdef USE_INSTANCING
        patchPosition=instanceMatrix*patchPosition;
      #endif
      vMapUv=(modelMatrix*patchPosition).xz/${repeat.toFixed(1)};
    `);
  };
  material.customProgramCacheKey=()=>kind;
}
