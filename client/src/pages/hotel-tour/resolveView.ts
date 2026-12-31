import type {View} from './journey';
import {offices} from './pa01';
import {employee,place,type Workflow} from './management/simulation/officeWork';
import {person} from './management/simulation/staffDirectory';
import {posts} from './management/simulation/servicePosts';

export function resolveView(w:Workflow|undefined,view:View){
  const task=w?.tasks.find(t=>t.id===view.job);
  const selected=employee(view.person??task?.assignee??'');
  const trip=w?.trips.slice().reverse().find(t=>view.job===t.caseId||view.job===t.id||view.person===t.actor&&!t.finished||
    selected&&selected.name===person(t.actor)?.name&&selected.role===t.actor&&!t.finished);
  const carrier=task?.exchange&&task.exchange.phase!=='filed'?task.exchange.carrier:undefined;
  const id=carrier??task?.assignee??trip?.actor??view.person,worker=id&&employee(id);
  const room=worker?worker.room:view.room;
  const post=posts.find(p=>p.id===id);
  const point=view.station??(trip?place(trip):post?{floor:post.floor,x:post.x,z:post.z,label:post.area}:undefined);
  return {floor:point?.floor??(room===undefined?view.floor:offices[room].floor),room,id,task,trip,point,post};
}
