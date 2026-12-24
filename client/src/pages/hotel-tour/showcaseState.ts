export type ShowView = 'overview' | 'cutaway';
export type Lighting = 'sunrise' | 'morning' | 'day' | 'afternoon' | 'sunset' | 'evening' | 'night';
export type Quality = 'auto' | 'high' | 'medium' | 'low';

export const poster = (import.meta.env?.BASE_URL ?? '/') + 'showcase/aurelia-architecture-v4.webp';
export const lighting = {
  sunrise: { hour:5.5, time:'05:30', label:'Bình minh', background:'#76829e', horizon:'#d8ab9a', sky:'#ffcfac', bounce:'#776878', sun:'#ffd098', ambient:1.25, key:2.4, fill:.88, amber:.73 },
  morning: { hour:8, time:'08:00', label:'Buổi sáng', background:'#8db5cc', horizon:'#d9dbcf', sky:'#ebeff0', bounce:'#859ca2', sun:'#ffecce', ambient:1.76, key:3.12, fill:.94, amber:.22 },
  day: { hour:12, time:'12:00', label:'Buổi trưa', background: '#78a6c4', horizon: '#c9dce2', sky: '#fff4df', bounce: '#8194a2', sun: '#fff1d5', ambient: 1.9, key: 3.25, fill: 1.07, amber: .07 },
  afternoon: { hour:15.5, time:'15:30', label:'Buổi chiều', background:'#889fbd', horizon:'#decdbe', sky:'#f7e4d2', bounce:'#848086', sun:'#ffe2be', ambient:1.6, key:3.15, fill:.91, amber:.27 },
  sunset: { hour:17.5, time:'17:30', label:'Giờ vàng', background: '#766b89', horizon: '#d3a99f', sky: '#ffdbbd', bounce: '#6d8092', sun: '#ffc786', ambient: 1.55, key: 3.1, fill: .91, amber: .59 },
  evening: { hour:20, time:'20:00', label:'Buổi tối', background:'#324263', horizon:'#766779', sky:'#c3cff1', bounce:'#574c59', sun:'#dce6f5', ambient:1.22, key:1.49, fill:.79, amber:1.09 },
  night: { hour:23, time:'23:00', label:'Đêm', background: '#0f172a', horizon: '#414d69', sky: '#bdd7ef', bounce: '#514448', sun: '#d4e2fb', ambient: 1.11, key: 1.43, fill: .73, amber: 1.42 },
} as const;

// Only the session advances time. Manual choices last until the next existing light period.
const lightPeriods = (Object.keys(lighting) as Lighting[]).sort((a,b)=>lighting[b].hour-lighting[a].hour);
export function lightingAtMinute(minute:number):Lighting {
  const local=((minute%1440)+1440)%1440;
  return lightPeriods.find(p=>local>=lighting[p].hour*60)??'night';
}

