import {useEffect} from 'react';
import type {Journey} from '../../journey';
import {counter} from '../../commerce/store';
import type {Workspace} from './workspace';
import {nextMilestone} from './expansion';

export function useOperations(world:Journey,board:Workspace,paused:boolean){
 useEffect(()=>{
  if(board.blocked)return;
  board.operations={next:nextMilestone,sync:s=>world.expansion.sync(s,counter.read().book),
   settle:book=>world.expansion.settle(book)};
  board.operations.sync(board.data);
  return ()=>{board.operations=undefined};
 },[board,world]);
 useEffect(()=>{
  if(paused)return;
  world.advanceBusiness=n=>{
   if(!document.hidden&&!board.blocked&&!counter.read().busy)board.tick(n);
  };
  return ()=>{world.advanceBusiness=undefined};
 },[board,world,paused]);
}
