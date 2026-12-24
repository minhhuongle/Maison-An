import type {Fixture} from './journey';
import {roomById} from './pa01';

type Fixtures = Partial<Record<Fixture,boolean>>;
type StorageLike = Pick<Storage,'getItem'|'setItem'>;
const saved = ['lamp','curtain','minibar','fridge','tv','bath-light','mirror','pillow'] as const;

function tabStorage() {
  try { return typeof window === 'undefined' ? undefined : window.sessionStorage; }
  catch { return undefined; }
}

function clean(value:unknown):Fixtures {
  const result:Fixtures={};
  if(value && typeof value==='object') {
    for(const key of saved) {
      const flag=(value as Record<string,unknown>)[key];
      if(typeof flag==='boolean')result[key]=flag;
    }
  }
  return result;
}

// Keep room equipment across scene unloading. Never restore a room key, door,
// running water, posture, customer identity or authority from browser storage.
export class RoomFixtures {
  private cache=new Map<string,Fixtures>();
  constructor(private storage:StorageLike|undefined=tabStorage()) {}
  private key(id:string){return 'maison-an.sim.pa01.fixtures.v1.'+id;}
  read(id:string):Fixtures {
    if(!roomById(id))return {};
    if(!this.cache.has(id)){
      let value:Fixtures={};
      try { value=clean(JSON.parse(this.storage?.getItem(this.key(id))??'{}')); }
      catch { /* A stale entry should only affect its own room. */ }
      this.cache.set(id,value);
    }
    return {...this.cache.get(id)};
  }
  write(id:string,items:Fixtures){
    if(!roomById(id))return;
    const value=clean(items);
    this.cache.set(id,value);
    try { this.storage?.setItem(this.key(id),JSON.stringify(value)); }
    catch { /* Keep the in-memory copy when storage is unavailable. */ }
  }
}
