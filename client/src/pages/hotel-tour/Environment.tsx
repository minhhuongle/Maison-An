import { useFrame } from '@react-three/fiber';
import {SeasonScope} from './SetPieces';
import { useContext, useEffect, useMemo } from 'react';
import { BackSide, Color, ShaderMaterial, Vector3 } from 'three';
import { lighting, type Lighting } from './showcaseState';

export function celestialDirection(hour: number) {
  const night = hour >= 19 || hour < 5;
  const phase = ((hour - (night ? 18 : 5)) / (night ? 12 : 13)) * Math.PI;
  return { night, direction: new Vector3(Math.cos(phase) * (night ? .72 : -.86), Math.max(.055, Math.sin(phase) * .84), .49).normalize() };
}

const vertexShader = `varying vec3 viewDirection;
void main(){viewDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const fragmentShader = `
varying vec3 viewDirection;
uniform vec3 zenith, horizon, lightDirection, sunColor;
uniform float heat, snow, skyTime, night, cloudDetail, winterMoon;
float hash(vec2 xy){return fract(sin(dot(xy,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 xy){vec2 i=floor(xy);vec2 f=fract(xy);vec2 u=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),u.x),mix(hash(i+vec2(0.0,1.0)),hash(i+1.0),u.x),u.y);}
void main(){
 vec3 d=normalize(viewDirection);
 float h=clamp(d.y,0.0,1.0);
 vec3 color=mix(horizon,zenith,smoothstep(-.035,.73,d.y));
 float nearLight=max(0.0,dot(d,lightDirection));
 float glow=pow(nearLight,8.0)*(.20-night*.12);
 float disc=smoothstep(.9988,.99945,nearLight);
 if(night>.5){float moonCut=smoothstep(.9978,.99945,dot(d,normalize(lightDirection+vec3(.021,.009,0.0))));disc*=1.0-moonCut*.78;}
 if(winterMoon>.5){disc=0.0;glow=0.0;}
 vec2 eq=vec2(atan(d.z,d.x),asin(d.y));
 vec2 seed=floor(eq*vec2(150.0,119.0));
 float speck=hash(seed);
 float stars=step(.993,speck)*smoothstep(.11,.5,h)*night*max(0.0,1.0-length(fract(eq*vec2(150.0,119.0))-.5)*3.5);
 vec2 cloudPlane=d.xz/max(.16,d.y+.16);
 float veil=0.0;
 if(cloudDetail>.5){
  vec2 c=cloudPlane*2.1+vec2(skyTime*.018,0.0);
  float layers=noise(c)*.60+noise(c*2.05)*.28+noise(c*4.2)*.12;
  float farCloud=noise(cloudPlane*.91+vec2(-skyTime*.005,5.0));
  veil=(smoothstep(.56,.73,layers)*.47 + smoothstep(.71,.84,farCloud)*.24)*smoothstep(.018,.25,h)*(1.0-smoothstep(.47,.95,h));
 }
 color=mix(color,mix(vec3(.85,.82,.79),vec3(.42,.46,.58),night),veil*(1.0-night*.55));
 color=mix(color,vec3(.61,.69,.79)*(1.0-night*.8),.33*snow);
 color+=heat*(1.0-night)*(color*.19+sunColor*(.28*pow(nearLight,32.0)+.46*pow(nearLight,190.0)));
 color+=sunColor*(glow+disc*.78)+vec3(.77,.87,.99)*stars;
 gl_FragColor=vec4(color,1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export function SkyDome({ preset, low, weather }: { weather:import('./weather').WeatherDirector; preset: Lighting; low: boolean }) {
  const style = lighting[preset], sun = celestialDirection(style.hour);
  const shader = useMemo(() => new ShaderMaterial({ vertexShader, fragmentShader, side: BackSide, depthWrite:false,
    uniforms: { zenith:{value:new Color()}, horizon:{value:new Color()}, lightDirection:{value:new Vector3()},
      sunColor:{value:new Color()}, heat:{value:0},snow:{value:0},skyTime:{value:0}, winterMoon:{value:0}, night:{value:0}, cloudDetail:{value:0} } }), []);
  useEffect(() => () => shader.dispose(), [shader]);
  useFrame(() => {
    shader.uniforms.skyTime.value=weather.seconds+weather.windX*.45;
    shader.uniforms.heat.value=weather.sunlight;
    shader.uniforms.snow.value=weather.snow;
  });
  shader.uniforms.winterMoon.value=useContext(SeasonScope)==='Đông'&&(preset==='night'||preset==='evening')?1:0;
  shader.uniforms.zenith.value.set(style.background);
  shader.uniforms.horizon.value.set(style.horizon);
  shader.uniforms.sunColor.value.set(style.sun);
  shader.uniforms.lightDirection.value.copy(sun.direction);
  shader.uniforms.night.value = sun.night ? 1 : 0;
  shader.uniforms.cloudDetail.value = low ? 0 : 1;
  return <mesh material={shader} renderOrder={-40} frustumCulled={false} raycast={() => null}>
    <sphereGeometry args={[14800,48,24]} />
  </mesh>;
}
