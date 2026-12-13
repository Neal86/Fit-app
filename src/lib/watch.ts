import type { ActiveSession } from '../types'
export type WatchCommand={sessionKey:string;exerciseId:string;setIndex:number}
export function applyWatchCommand(session:ActiveSession|undefined,cmd:WatchCommand):ActiveSession|undefined{
 if(!session||session.pausedAt||String(session.startedAt)!==cmd.sessionKey)return session
 const next=session.sets.find(s=>!s.done)
 if(!next||next.exerciseId!==cmd.exerciseId||next.setIndex!==cmd.setIndex)return session
 const exercise=session.workoutSnapshot?.exercises.find(e=>e.id===next.exerciseId)
 if(!exercise)return session
 return {...session,sets:session.sets.map(s=>s.exerciseId===next.exerciseId&&s.setIndex===next.setIndex?{...s,done:true}:s),restEndsAt:exercise.restSeconds>0?Date.now()+exercise.restSeconds*1000:undefined}
}
