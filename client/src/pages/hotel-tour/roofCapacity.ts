export type Slot={tea:number;pool:number;guards:number};
export const roofSchedule=():Record<string,Slot>=>({
 '10:00':{tea:0,pool:6,guards:1},
 '12:00':{tea:0,pool:12,guards:0},
 '14:00':{tea:12,pool:18,guards:1},
 '15:00':{tea:16,pool:21,guards:1},
 '16:00':{tea:8,pool:14,guards:1},
 '17:00':{tea:12,pool:12,guards:1}
});
export function available(slot:Slot|undefined,kind:'tea'|'pool'|'both'){
 if(!slot)return 0;
 // Simulation only. Four lounge tables with four covers per table, 24 guests per lifeguard.
 const lounge=Math.max(0,16-slot.tea), pool=Math.max(0,24*slot.guards-slot.pool);
 return kind==='tea'?lounge:kind==='pool'?pool:Math.min(pool,lounge);
}
