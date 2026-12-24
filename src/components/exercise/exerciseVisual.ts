/** Movement family and tint group for every exercise, used by thumbnails and the exercise detail sheet. */
export const EXERCISE_FAMILIES = [
  'squat',
  'hinge',
  'lunge',
  'push',
  'overhead',
  'pull',
  'pullup',
  'curl',
  'triceps',
  'core',
  'calves',
  'cardio',
  'mobility',
  'fallback',
] as const

export type ExerciseFamily = (typeof EXERCISE_FAMILIES)[number]

export const MUSCLE_GROUPS = [
  'legs',
  'posterior',
  'chest',
  'back',
  'shoulders',
  'arms',
  'core',
  'cardio',
  'mobility',
  'default',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

type FamilyRule = { family: ExerciseFamily; test: RegExp }

const FAMILY_RULES: FamilyRule[] = [
  { family: 'mobility', test: /cat.?cow|hip.?90|90\/90|hip switch|thoracic|open.?book|couch|worlds.?greatest|world.?s greatest|stretch|mobility/i },
  { family: 'cardio', test: /bike|cycle|rower|rowing|jumping|burpee|brisk|jog|\brun\b/i },
  { family: 'calves', test: /calf|calves/i },
  { family: 'triceps', test: /triceps|pushdown|push-down|bench.?dip|\bdip\b/i },
  { family: 'curl', test: /curl/i },
  { family: 'pullup', test: /pull.?up|pullup|chin.?up|pulldown|lat.?pull/i },
  { family: 'lunge', test: /lunge|split.?squat/i },
  { family: 'squat', test: /squat|leg.?press/i },
  { family: 'hinge', test: /\brdl\b|rdl|deadlift|hinge|glute.?bridge|bridge/i },
  { family: 'overhead', test: /\bohp\b|ohp|overhead|pike|shoulder press|lateral.?raise/i },
  { family: 'pull', test: /row|pullover|face.?pull|reverse.?snow|snow|towel|pull/i },
  { family: 'push', test: /bench|press|push.?up|pushup|chest|fly/i },
  { family: 'core', test: /plank|dead.?bug|hanging|knee.?raise|core|\bab\b|crunch|sit.?up/i },
]

const baseId = (id: string) => id.replace(/-\d+$/, '').toLowerCase()

/** Pick a movement family by exercise id, then by display name keywords. Unknown ids use the fallback pose. */
export function exerciseFamily(id: string, name = ''): ExerciseFamily {
  const haystack = `${baseId(id)} ${name}`.trim()
  for (const rule of FAMILY_RULES) {
    if (rule.test.test(haystack)) return rule.family
  }
  return 'fallback'
}

/** Soft tile tint derived from the primary muscle group worked by the movement. */
export function muscleGroupFor(id: string, family: ExerciseFamily = exerciseFamily(id)): MuscleGroup {
  const key = baseId(id)
  switch (family) {
    case 'squat':
    case 'lunge':
    case 'calves':
      return 'legs'
    case 'hinge':
      return 'posterior'
    case 'push':
      return 'chest'
    case 'overhead':
      return 'shoulders'
    case 'pull':
    case 'pullup':
      return /face.?pull/.test(key) ? 'shoulders' : 'back'
    case 'curl':
    case 'triceps':
      return 'arms'
    case 'core':
      return 'core'
    case 'cardio':
      return 'cardio'
    case 'mobility':
      return 'mobility'
    default:
      return 'default'
  }
}

/** Convenience: family and tint group in one call. */
export function exerciseVisual(id: string, name = ''): { family: ExerciseFamily; group: MuscleGroup } {
  const family = exerciseFamily(id, name)
  return { family, group: muscleGroupFor(id, family) }
}
