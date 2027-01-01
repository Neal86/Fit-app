import { EXERCISE_INFO } from './exerciseInfo'
import { cachedDbExercise, dbMuscles, isDbExerciseId } from './exerciseDb'
import type { WorkoutLog } from '../types'
export const MUSCLES = ['chest','back','shoulders','arms','core','glutes','quads','hamstrings','calves'] as const
export type Muscle = typeof MUSCLES[number]
export const muscleLabels: Record<Muscle,[string,string]> = {chest:['Chest','胸部'],back:['Back','背部'],shoulders:['Shoulders','肩部'],arms:['Arms','手臂'],core:['Core','核心'],glutes:['Glutes','臀部'],quads:['Quads','股四头肌'],hamstrings:['Hamstrings','腘绳肌'],calves:['Calves','小腿']}
const patterns: Record<Muscle,RegExp>={chest:/chest/i,back:/back|lats|traps|rhomboids/i,shoulders:/shoulder|deltoid/i,arms:/biceps|triceps|forearm/i,core:/core|abs|oblique/i,glutes:/glute/i,quads:/quad/i,hamstrings:/hamstring/i,calves:/calf|calves/i}
export function musclesFor(id:string):Muscle[]{
 if(isDbExerciseId(id)){const rec=cachedDbExercise(id);return rec?dbMuscles(rec.primary):[]}
 const name=EXERCISE_INFO[id.replace(/-\d+$/,'')]?.muscles.en
 return name?MUSCLES.filter(m=>patterns[m].test(name)):[]
}
export function muscleActivity(logs:WorkoutLog[],now=Date.now()){
 const result=Object.fromEntries(MUSCLES.map(m=>[m,{sets:0,last:undefined as number|undefined,exercises:[] as string[]}])) as Record<Muscle,{sets:number,last?:number,exercises:string[]}>
 for(const log of logs){
  const when=Date.parse(log.completedAt)
  if(!Number.isFinite(when)||when>now||now-when>7*86400000)continue
  for(const set of log.sets??[]){
   if(!set.done)continue
   for(const m of musclesFor(set.exerciseId)){
    const r=result[m];r.sets++;r.last=Math.max(r.last??0,when)
    if(!r.exercises.includes(set.exerciseId))r.exercises.push(set.exerciseId)
   }
  }
 }
 return result
}
