export const reportTimes={MORNING_GM_TODO:510,EVENING_BACKLOG:1110} as const;
export type ReportType=keyof typeof reportTimes;

export function nextReport(at:number){
 const midnight=Math.floor(at/1440)*1440;
 const morning=midnight+reportTimes.MORNING_GM_TODO,evening=midnight+reportTimes.EVENING_BACKLOG;
 return at<morning?morning:at<evening?evening:morning+1440;
}

// Workspace emits a separate snapshot at every crossed cut, also during long seeks.
export function crossedReport(previous:number,now:number):ReportType|undefined{
 if(previous<0||now<=previous)return;
 const cut=nextReport(previous);
 if(cut<=now)return cut%1440===reportTimes.MORNING_GM_TODO?'MORNING_GM_TODO':'EVENING_BACKLOG';
}
