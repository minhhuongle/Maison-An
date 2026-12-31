import {PoolDeck} from './PoolDeck';
import { Suspense } from 'react';
import { storyBuilding as building } from './building';
import { finishes, Label } from './BuildingInterior';
import { Model, Orb, SoftBox as Box, Tube } from './Shapes';
import type { Journey, Snapshot } from './journey';
import TeaLounge from './TeaLounge';

const { walnut, alabaster, bronze, cream, glass } = finishes;
const { rooftop } = building;

function Lounger({ x, z, rotation = 0 }: { x: number; z: number; rotation?: number }) {
  return <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
    <Box at={[0, .21, 0]} size={[1.54, .17, .6]} color={walnut} />
    <Box at={[0, .335, 0]} size={[1.41, .16, .56]} color="#e9d9bd" />
    <Box at={[-.55, .47, 0]} size={[.53, .153, .57]} color={cream} rotation={[0, 0, -.45]} />
    <Box at={[.43, .443, -.101]} size={[.32, .062, .31]} color="#789995" />
  </group>;
}
function Cabanas({ state }: { state: Snapshot }) {
  return <>
    <group position={[-10.73,0,-2]}>
      {[-1.46, 1.46].flatMap((x) => [-.64, .64].map((z) => <Box key={x + '/' + z} at={[x, 1, z]} size={[.071, 2.04, .075]} color={walnut} />))}
      <Box at={[0, 2.035, 0]} size={[3.09, .133, 1.43]} color="#d7c5a5" />
      {[-1.32, 1.32].map((x) => <Box key={x} at={[x, 1.21, -.13]} size={[.166, 1.52, .98]} color={cream} opacity={.75} />)}
      <Lounger x={-.42} z={0} />
      {state.poolItem?.served && <group position={[.81, .52, .24]}>
        <Box at={[0, -.05, 0]} size={[.64, .11, .45]} color={walnut} />
        <Box at={[0, .041, 0]} size={[.42, .072, .28]} color={state.poolItem.name === 'Khăn tắm' ? cream : '#84aaa6'} />
        <Label text={state.poolItem.name} at={[0, .13, .23]} width={.67} height={.121} />
      </group>}
      <Label text="CABANA HỒ BƠI" at={[0, 1.94, .762]} width={1.53} height={.18} />
    </group>
    <group position={[8.74, 0, .08]}>
      <Box at={[0, .52, 0]} size={[.69, 1.01, .72]} color={walnut} />
      <Box at={[0, 1, 0]} size={[.77, .112, .78]} color={alabaster} />
      <Label text="CỨU HỘ" at={[0, .85, .39]} width={.61} height={.19} />
      <Tube at={[.32, .92, .376]} size={[.37, .093, .37]} color="#bc5644" rotation={[Math.PI / 2, 0, 0]} />
    </group>
  </>;
}

export function DrinkGlass({ at, full = true, color = '#bf835b' }: { at: [number, number, number]; full?: boolean; color?: string }) {
  return <group position={at}>
    <Tube at={[0, .055, 0]} size={[.12, .105, .118]} color={glass} opacity={.46} />
    <Tube at={[0, .163, 0]} size={[.19, .172, .19]} color={glass} opacity={.43} />
    {full && <>
      <Tube at={[0, .135, 0]} size={[.156, .132, .15]} color={color} />
      <Tube at={[.042, .246, -.011]} size={[.015, .147, .014]} color={cream} rotation={[0, 0, -.23]} />
      <Orb at={[.073, .234, 0]} size={[.079, .067, .08]} color="#ddba6d" />
    </>}
  </group>;
}
function Bar({ state }: { state: Snapshot }) {
  const { drink } = state;
  return <group>
    <group position={[rooftop.bar[0], 0, rooftop.bar[1]]}>
      <Box at={[0, .48, 0]} size={[7.72, .96, 1.04]} color={walnut} />
      <Box at={[0, 1, 0]} size={[7.84, .105, 1.13]} color={alabaster} />
      <Box at={[0, .7, .532]} size={[7.58, .055, .075]} color={bronze} />
      {Array.from({ length: 22 }, (_, i) => <Box key={i} at={[-3.67 + i * .348, .47, .528]} size={[.067, .85, .04]} color={i % 4 ? '#77543d' : bronze} />)}
      <Label text="AURELIA · SKY BAR" at={[0, .61, .579]} width={2.46} height={.265} />
      <group position={[.938, 1.073, .384]} rotation={[-Math.PI / 2.7, 0, -.08]}>
        <Box at={[0, 0, 0]} size={[.5, .342, .041]} color={darkNavy} />
        <Label text="THỰC ĐƠN" at={[0, 0, .024]} width={.431} height={.286} />
      </group>
      {drink?.phase === 'ready' && <DrinkGlass at={[-.64, 1.064, .39]} color={drink.name.includes('Espresso') ? '#613d2c' : undefined} />}
      <Tube at={[-.38, 1.21, -.21]} size={[.189, .32, .189]} color={bronze} />
      <Tube at={[-.11, 1.083, -.05]} size={[.21, .055, .14]} color="#4f524f" />
      <DrinkGlass at={[.4, 1.05, -.17]} full={false} />
    </group>
    <group name="sky-bar/pergola" visible={!state.observation}>
      {[-7.66,-.35].map(x=><group key={x}>
        <Box at={[x,1.73,-3.07]} size={[.096,1.47,.096]} color={walnut}/>
        <Box at={[x,2.36,-4.12]} size={[.112,.115,2.51]} color={walnut}/>
      </group>)}
      {[-5.29,-3.06].map(z=><Box key={z} at={[-4,2.42,z]} size={[7.69,.14,.13]} color={bronze}/>)}
      <Box at={[-4,2.42,-2.64]} size={[7.69,.085,.088]} color={walnut}/>
      {Array.from({length:17},(_,i)=><Box key={i} at={[-7.65+i*.455,2.51,-3.97]} size={[.123,.086,2.98]} color={walnut}/>)}
    </group>
    <Box at={[-4.0, 1.16, -5.29]} size={[7.69, 2.32, .18]} color={walnut} />
    {[.59, 1.16, 1.74].map((y, row) => <group key={y} position={[-4.02, y, -5.08]}>
      <Box at={[0, .02, 0]} size={[7.4, .07, .44]} color={bronze} />
      {Array.from({ length: 13 }, (_, i) => <group key={i} position={[-3.37 + i * .558, 0, -.044]}>
        <Tube at={[0, .181, 0]} size={[.156, .31, .159]} color={['#92704f', '#527d72', '#94695f', '#a78c68'][(i + row) % 4]} />
        <Tube at={[0, .367, 0]} size={[.07, .119, .064]} color={bronze} />
        <Box at={[0, .18, .077]} size={[.114, .101, .04]} color={cream} />
      </group>)}
    </group>)}
    {[-7.14, -5.43, -2.2, -.94].map((x) => <group key={x}>
      <Tube at={[x, .34, -1.78]} size={[.085, .66, .085]} color={bronze} />
      <Tube at={[x, .653, -1.78]} size={[.48, .126, .48]} color="#746157" />
      <Tube at={[x,2.31,-2.64]} size={[.023,.19,.023]} color={bronze}/>
      <Tube at={[x, 2.05, -2.64]} size={[.27, .36, .28]} color="#ffd9a0" glow={.6} />
    </group>)}
    <group position={[-10.9,0,-5.3]}>
      <Tube at={[0, .57, 0]} size={[1.24, .09, 1.02]} color={walnut} />
      <Tube at={[0, .28, 0]} size={[.086, .52, .086]} color={bronze} />
      {[-.87, .87].map((x) => <Box key={x} at={[x, .323, .082]} size={[.56, .39, .58]} color="#719084" />)}
    </group>
  </group>;
}
const darkNavy = '#152237';

import {useContext,useMemo as memoGarden} from 'react';
import {SetPieces,SeasonScope,type Pieces} from './SetPieces';
import {tree} from './greenery';
function RooftopGarden() {
  const season=useContext(SeasonScope);
  const build=memoGarden(()=>(p:Pieces)=>{for(const [x,z] of rooftop.gardenPlanters)tree(p,x,z,season,.57)},[season]);
  return <Suspense fallback={null}>
    <group position-y={.44}><SetPieces name="sky-garden" build={build}/></group>
    {rooftop.gardenPlanters.map(([x, z, w, d]) => <group key={x} position={[x, 0, z]}>
      <Box at={[0,.22,0]} size={[w,.44,d]} color="#b8a382" />
      <Box at={[0,.424,0]} size={[w - .1,.032,d - .09]} color="#594536" />
      {[-.55,.55].map((offset, i) =>
        <Model key={offset} model="plantsmall2" at={[offset,.44,0]} height={i === 1 ? 1.15 : .78} />)}
    </group>)}
    <Label text="Vườn sân thượng" at={[3.95,.31,-4.52]} width={1.2} height={.17} />
  </Suspense>;
}

export default function Rooftop({ world, state }: { world: Journey; state: Snapshot; low: boolean }) {
  return <>
    <PoolDeck world={world} winter={world.season==='Đông'} shade={state.fixtures.umbrella!==false}/>
    <Cabanas state={state} />
    <Bar state={state} />
    <TeaLounge state={state} />
    <RooftopGarden />
    {[-12.98,12.98].map(x=><Box key={x} at={[x,.61,-9]} size={[.046,1.22,29.5]} color={glass} opacity={.28}/>)}
    <Suspense fallback={null}>{[-8.76,-7.61,-1.15,9.03].map((x) => <Model key={x} model="plantsmall2" at={[x, 0, -6.65]} height={.9} />)}</Suspense>
  </>;
}

