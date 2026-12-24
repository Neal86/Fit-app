import type { Muscle } from '../../lib/muscles'
import type { ExerciseFamily } from './exerciseVisual'

export const SECONDARY_MUSCLES: Record<ExerciseFamily, Muscle[]> = {
  squat: ['glutes', 'hamstrings', 'core'],
  hinge: ['glutes', 'back', 'core'],
  lunge: ['glutes', 'hamstrings', 'calves'],
  push: ['shoulders', 'arms'],
  overhead: ['core', 'back'],
  pull: ['arms', 'shoulders'],
  pullup: ['arms', 'shoulders'],
  curl: ['shoulders', 'core'],
  triceps: ['shoulders'],
  core: ['glutes', 'shoulders'],
  calves: ['core'],
  cardio: ['quads', 'calves'],
  mobility: ['core', 'glutes'],
  fallback: ['core', 'glutes'],
}

export const COMMON_MISTAKES: Record<ExerciseFamily, [string, string]> = {
  squat: [
    'Knees caving inward on the way up.',
    'Heels lifting off the floor.',
  ],
  hinge: [
    'Rounding your lower back.',
    'Bending knees too much into a squat.',
  ],
  lunge: [
    'Front knee drifting far past the toes.',
    'Leaning your torso forward.',
  ],
  push: [
    'Elbows flaring straight out to the sides.',
    'Bouncing the weight off your chest.',
  ],
  overhead: [
    'Leaning back to force the weight up.',
    'Pressing the bar forward instead of up.',
  ],
  pull: [
    'Rocking your torso to swing the weight.',
    'Shrugging your shoulders instead of pulling with your elbows.',
  ],
  pullup: [
    'Swinging or kipping to get your chin over the bar.',
    'Half reps at the bottom.',
  ],
  curl: [
    'Swinging your hips to lift the weight.',
    'Letting your elbows drift forward.',
  ],
  triceps: [
    'Leaning your body weight onto the cable.',
    'Letting your elbows flare out.',
  ],
  core: [
    'Letting your hips sag toward the floor.',
    'Holding your breath.',
  ],
  calves: [
    'Bouncing quickly instead of pausing at the top.',
    'Rolling your ankles outward.',
  ],
  cardio: [
    'Slouching over the handlebars.',
    'Starting too fast and burning out.',
  ],
  mobility: [
    'Forcing into pain instead of gentle tension.',
    'Holding your breath.',
  ],
  fallback: [
    'Rushing the movement and losing control.',
    'Using momentum instead of muscle.',
  ],
}

export const FAMILY_DEMO_DURATION: Record<ExerciseFamily, string> = {
  squat: '2.2s',
  hinge: '2.2s',
  lunge: '2s',
  push: '1.8s',
  overhead: '2s',
  pull: '2s',
  pullup: '2.4s',
  curl: '1.8s',
  triceps: '1.8s',
  core: '2.2s',
  calves: '1.6s',
  cardio: '1.8s',
  mobility: '2.4s',
  fallback: '2s',
}
