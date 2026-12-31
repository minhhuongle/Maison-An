import type {Snapshot} from './journey';

export const bedding = {
 'Ivory Silk':['#fbefda','#c0954e'], 'Royal Gold':['#dca44e','#844522'],
 'Saigon Navy':['#234367','#d8af68'], 'Rose Linen':['#e4a3a1','#993956']
} as const;
export const cushions = ['Standard','King Plush','Ergonomic Bolster'] as const;
export type Bedding = keyof typeof bedding;
export type Cushion = typeof cushions[number];
export const dishes=['Phở bò','Bánh mì','Trái cây'];
export const drinks=['Trà sen','Cà phê sữa','Nước cam'];
export type Order={kind:'meal';food:string;drink:string;tea?:boolean}|{kind:'clean'};
export type Dispatch=Order & {room:string;start:number;phase:number;sourceId?:string};
export function canDial(s:Snapshot,autoVisit=false){
 return (autoVisit||s.camera==='pov'||s.camera==='follow'||s.camera==='closeup')&&!s.management&&!s.operations&&!s.observation&&s.stage==='suite'&&!!s.roomId&&s.suiteId===s.roomId&&s.keycard&&!s.panel&&!s.interaction;
}
export const progress=(t:number)=>t<2?0:t<7?1:t<12?2:t<17?3:4;
export function status(job:Dispatch){
 const clean=job.kind==='clean';
 return [clean?'Điều phối buồng phòng':'Bếp đang chuẩn bị',clean?'Nhân viên đang đến':'Đang giao tới phòng',clean?'Đang dọn phòng':'Đang phục vụ',clean?'Đã dọn xong':'Đã đặt khay trên bàn',clean?'Phòng đã sạch':'Đã phục vụ'][job.phase];
}
