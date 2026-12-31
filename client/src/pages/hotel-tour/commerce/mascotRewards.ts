// One draw per accepted interaction. No independent item or loyalty draws.
export const mascotPolicy={chance:.28,discount:10,cooldown:3} as const;
export type Voucher={code:string;discount:number;used:boolean;at:number;action:'feed'|'pet'};
export function mascotDraw(now:number,last:number,random=Math.random){
 if(now-last<mascotPolicy.cooldown)return 'cooldown';
 return random()<mascotPolicy.chance?'voucher':'none';
}
export function appendVoucher(saved:Voucher[],food:boolean,at:number):Voucher[]{
 const code='DIEU-'+crypto.randomUUID().replace(/-/g,'').toUpperCase().slice(0,12);
 if(saved.some(v=>v.code===code))throw new Error('Duplicate voucher');
 return [...saved,{code,discount:mascotPolicy.discount,used:false,at,action:food?'feed':'pet'}];
}
export const voucherKey=(gm:boolean)=>'maisonan_vouchers_'+(gm?'gm':'guest');
export function rewindVouchers(){
 try{
  for(const gm of [false,true])sessionStorage.removeItem(voucherKey(gm));
 }catch{/* Storage may be blocked in private browsing. */}
}
