import type {Floor,Rect,XY,XYZ} from './building';
import {tea} from './roofPlan';

export type StationId = 'clock' | 'staff-locker' | 'brief-seat' | 'brief-screen' | 'executive' | 'people' | 'accounting' |
  'linen' | 'technical' | 'handover' | 'reception-work' | 'guest-room' | 'pool-work' | 'tea-work' | 'bar-work';
type Station = { floor: Floor; at: XYZ; approach: XY; label: string };
export const staffEntry: XY = [9.81,4.73];
export const playerMeetingSeat: XYZ = [5.5,.48,-.65];
export const executiveSeat: XYZ = [9.19,.48,-4.23];
export const executivePartition: Rect = [8.56,-4.97,2.77,.13];
export const briefingSeats = [[6.35,.48,.56],[7.48,.48,.56],[8.64,.48,-.65]] as XYZ[];
export const stations: Record<StationId, Station> = {
  clock: { floor:1, at:[9.62,1.24,3.54], approach:[9.25,4.14], label:'Máy chấm công' },
  'staff-locker': { floor:1, at:[9.87,1.24,1.84], approach:[9.13,1.95], label:'Tủ đồng phục' },
  'brief-seat': { floor:1, at:playerMeetingSeat, approach:[5.05,-.49], label:'Ghế phòng giao ban' },
  'brief-screen': { floor:1, at:[7.04,1.52,-2.51], approach:[6.46,-2.13], label:'Màn hình giao ban' },
  executive: { floor:1, at:[9.06,1.12,-3.77], approach:[8.39,-4.15], label:'Tablet Giám đốc' },
  people: { floor:1, at:[5.15,1.10,-3.79], approach:[4.91,-3.10], label:'Bàn Nhân sự' },
  accounting: { floor:1, at:[9.47,1.02,-.34], approach:[8.94,-.27], label:'Bàn Kế toán' },
  linen: { floor:1, at:[4.37,1.07,2.6], approach:[4.83,2.8], label:'Buồng phòng · kho vải' },
  technical: { floor:1, at:[3.89,1.13,-.14], approach:[4.55,-.18], label:'Kỹ thuật · kho vật tư' },
  handover: { floor:1, at:[6.1,1.02,4.22], approach:[6.18,3.52], label:'Bàn bàn giao ca' },
  'reception-work': { floor:1, at:[2.54,1.29,-2.34], approach:[2.54,-1.35], label:'Quầy Lễ tân' },
  'guest-room': { floor:2, at:[-1.23,1.26,-.49], approach:[-1.21,.22], label:'Phòng 405 · thiết bị và tiện ích' },
  'pool-work': { floor:5, at:[-10,1.13,.15], approach:[-10.8,.15], label:'Tủ khăn hồ bơi' },
  'tea-work': { floor:5, at:[tea.host[0],1.17,tea.host[1]], approach:tea.hostApproach, label:'Bàn đón khách phòng trà' },
  'bar-work': { floor:5, at:[-3.94,1.15,-2.66], approach:[-3.94,-1.22], label:'Quầy Sky Bar' },
};
export const officeObstacles: Rect[] = [[7.04,-.77,2.35,1.03],[9.7,1.77,.44,1.32],[9.28,-3.75,1.03,.65],
  [5.15,-3.79,1.01,.57],[9.6,-.40,.54,.89],[4.25,2.6,.5,1.27],[3.86,-.1,.44,1.22],[6.1,4.22,1.27,.62],executivePartition];
