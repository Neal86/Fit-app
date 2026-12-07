// Compare photo-recognition accuracy and cost across models before switching AI_VISION_MODEL.
//
// Usage:
//   AI_API_KEY=sk-... AI_MODEL=gpt-4o-mini node server/eval-food.mjs ./food-photos
//
// The folder holds meal photos plus labels.csv with a header row:
//   file,kcal,protein,note
//   lunch1.jpg,640,38,kung pao chicken + rice (weighed)
// kcal is the true total for the photo (weigh the food and use the package labels or a nutrition database).
//
// Options (env):
//   AI_EVAL_MODELS   comma list, default "gpt-4o-mini,gpt-4.1-mini,gpt-5-mini"
//   AI_EVAL_DETAILS  comma list of image detail levels, default "auto,low"
//   AI_BASE_URL      any OpenAI-compatible endpoint (default OpenAI)
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { estimateFood, setUsageRecorder } from './ai.mjs'
import { priceOf } from './costs.mjs'

const dir = process.argv[2]
if (!dir || !process.env.AI_API_KEY) {
  console.error('Usage: AI_API_KEY=... AI_MODEL=gpt-4o-mini node server/eval-food.mjs <folder with photos and labels.csv>')
  process.exit(1)
}
process.env.AI_MODEL ||= 'gpt-4o-mini'
const models = (process.env.AI_EVAL_MODELS || 'gpt-4o-mini,gpt-4.1-mini,gpt-5-mini').split(',').map((s) => s.trim()).filter(Boolean)
const details = (process.env.AI_EVAL_DETAILS || 'auto,low').split(',').map((s) => s.trim()).filter(Boolean)

const MIME = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp' }
const lines = readFileSync(join(dir, 'labels.csv'), 'utf8').trim().split(/\r?\n/).slice(1)
const labels = lines.map((l) => { const [file, kcal, protein] = l.split(','); return { file: file.trim(), kcal: Number(kcal), protein: protein ? Number(protein) : undefined } })
  .filter((l) => l.file && l.kcal > 0 && MIME[extname(l.file).toLowerCase()])
const missing = labels.filter((l) => !readdirSync(dir).includes(l.file))
if (missing.length) { console.error('Missing photos:', missing.map((m) => m.file).join(', ')); process.exit(1) }
if (!labels.length) { console.error('labels.csv has no usable rows.'); process.exit(1) }

let tokens = { input: 0, output: 0 }
setUsageRecorder(({ input, output }) => { tokens.input += input; tokens.output += output })

const results = []
for (const model of models) {
  for (const detail of details) {
    tokens = { input: 0, output: 0 }
    const errs = [], pErrs = [], times = []
    let failed = 0
    for (const l of labels) {
      const image = `data:image/${MIME[extname(l.file).toLowerCase()]};base64,${readFileSync(join(dir, l.file)).toString('base64')}`
      const t0 = Date.now()
      try {
        const items = await estimateFood({ image, model, detail })
        times.push(Date.now() - t0)
        const kcal = items.reduce((s, i) => s + i.kcal, 0)
        errs.push(Math.abs(kcal - l.kcal) / l.kcal)
        if (l.protein) pErrs.push(Math.abs(items.reduce((s, i) => s + i.protein, 0) - l.protein))
        process.stdout.write('.')
      } catch (err) { failed++; process.stdout.write('x'); console.error(`\n${model}/${detail} ${l.file}: ${err.message}`) }
    }
    const price = priceOf(model)
    const n = labels.length - failed
    results.push({
      model, detail, photos: n, failed,
      'kcal error (avg %)': n ? Math.round((errs.reduce((a, b) => a + b, 0) / n) * 100) : '-',
      'within 20%': n ? `${errs.filter((e) => e <= 0.2).length}/${n}` : '-',
      'protein error (avg g)': pErrs.length ? Math.round(pErrs.reduce((a, b) => a + b, 0) / pErrs.length) : '-',
      'avg seconds': n ? (times.reduce((a, b) => a + b, 0) / n / 1000).toFixed(1) : '-',
      'USD per photo': price && n ? ((tokens.input * price[0] + tokens.output * price[1]) / 1e6 / n).toFixed(5) : '?',
    })
  }
}
console.log('\n')
console.table(results)
