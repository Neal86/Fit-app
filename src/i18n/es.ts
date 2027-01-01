import ui1 from './es/ui-1.json'
import ui2 from './es/ui-2.json'
import ui3 from './es/ui-3.json'
import exdb from './es/exdb.json'
import exinfo from './es/exinfo.json'
import foods from './es/foods.json'
import content from './es/content.json'
import inline from './es/inline.json'
import glp1 from './es/glp1.json'
import mealplan from './es/mealplan.json'
import exguide from './es/exguide.json'

/** Spanish (neutral Latin American) UI strings keyed by the English source text (FIT-PEER-10). */
export const ES: Record<string, string> = {
  ...ui1,
  ...ui2,
  ...ui3,
  ...inline,
  ...glp1,
  ...mealplan,
  'Switch to Spanish': 'Cambiar a español',
  'Save workouts to the health app': 'Guardar entrenamientos en la app de salud',
  'Adds each finished workout with its type, duration and calories': 'Agrega cada entrenamiento terminado con su tipo, duración y calorías',
  'Workouts will be saved to your health app': 'Tus entrenamientos se guardarán en tu app de salud',
  'Workouts will no longer be saved to your health app': 'Tus entrenamientos ya no se guardarán en tu app de salud',
  'okifit reads weight, steps, sleep and heart data, and saves only the workouts you finish.': 'okifit lee peso, pasos, sueño y datos cardíacos, y solo guarda los entrenamientos que terminas.',
}
/** Spanish names for library moves (ids without the fdb- prefix). */
export const ES_EXDB: Record<string, string> = exdb
/** Spanish names for the core exercises in exerciseInfo.ts. */
export const ES_EXINFO: Record<string, string> = exinfo
/** Spanish names for built-in foods, keyed by food id. */
export const ES_FOODS: Record<string, string> = foods
export const ES_EXGUIDE: Record<string, { steps: string[]; tip: string; muscles: string }> = exguide
/** Spanish plan content: workout titles, categories, day names. */
export const ES_CONTENT: Record<string, string> = content
