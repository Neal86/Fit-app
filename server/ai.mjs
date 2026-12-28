// OpenAI-compatible chat completions client (works with OpenAI, LiteLLM, DeepSeek, Qwen, OpenRouter, etc.).

export function aiConfig() {
  const baseUrl = (process.env.AI_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '')
  const apiKey = process.env.AI_API_KEY || ''
  const model = process.env.AI_MODEL || ''
  const visionModel = process.env.AI_VISION_MODEL === 'none' ? '' : process.env.AI_VISION_MODEL || model
  const enabled = !!apiKey && !!model
  return { baseUrl, apiKey, model, visionModel, enabled, vision: enabled && !!visionModel }
}

class AiError extends Error { constructor(message, status = 502) { super(message); this.status = status; this.expose = true } }

let usageRecorder = () => {}
/** Called after every AI response with { model, input, output } token counts. */
export function setUsageRecorder(fn) { usageRecorder = fn }

/** OpenAI reasoning models (gpt-5 family, o-series) take different parameters. */
const isReasoning = (model) => /^(gpt-5|o\d)/i.test(model.replace(/^openai\//, ''))

async function chat(messages, { model, maxTokens = 1200, temperature = 0.4 } = {}) {
  const cfg = aiConfig()
  const m = model || cfg.model
  const params = isReasoning(m)
    // Reasoning tokens count against the limit, so allow more; effort is configurable.
    ? { max_completion_tokens: maxTokens * 4, ...(process.env.AI_REASONING_EFFORT ? { reasoning_effort: process.env.AI_REASONING_EFFORT } : {}) }
    : { temperature, max_tokens: maxTokens }
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}`, ...(new URL(cfg.baseUrl).hostname === 'openrouter.ai' ? { 'HTTP-Referer': process.env.APP_URL || 'https://okifit.okimonkey.com', 'X-OpenRouter-Title': 'OkiFit' } : {}) },
    body: JSON.stringify({ model: m, messages, ...params }),
    signal: AbortSignal.timeout(80_000),
  }).catch((err) => { throw new AiError(err?.name === 'TimeoutError' ? 'The AI took too long to respond. Try again.' : 'Could not reach the AI service.') })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error('AI provider error', res.status)
    throw new AiError(res.status === 429 ? 'The AI service is busy. Try again in a minute.' : 'The AI service returned an error. Try again.')
  }
  try { usageRecorder({ model: m, input: Number(body?.usage?.prompt_tokens) || 0, output: Number(body?.usage?.completion_tokens) || 0 }) } catch { /* never block a reply on accounting */ }
  const content = body?.choices?.[0]?.message?.content
  const text = Array.isArray(content) ? content.map((c) => c?.text || '').join('') : String(content || '')
  if (!text.trim()) throw new AiError('The AI returned an empty answer. Try again.')
  return text
}

/** Pull the first JSON object out of a model reply (handles ```json fences and stray prose). */
export function extractJson(text) {
  const cleaned = text.replace(/```(?:json)?/gi, '')
  const start = cleaned.indexOf('{')
  if (start < 0) return undefined
  let depth = 0, inStr = false, esc = false
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i]
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue }
    if (ch === '"') inStr = true
    else if (ch === '{') depth++
    else if (ch === '}' && --depth === 0) { try { return JSON.parse(cleaned.slice(start, i + 1)) } catch { return undefined } }
  }
  return undefined
}

const SAFETY = `Safety rules you must always follow:
- You are a fitness and nutrition coach, not a doctor. Never diagnose, and do not give medical treatment advice.
- If the user mentions pain, injury, chest pain, dizziness, pregnancy, a medical condition or medication, advise them to consult a qualified professional, and keep suggestions conservative.
- Never recommend eating below 1200 kcal/day (women) or 1500 kcal/day (men), extreme fasting, purging, or losing more than 1% of body weight per week.
- If the user shows signs of disordered eating or extreme distress, respond with care, avoid numbers, and encourage them to reach out to a professional or someone they trust.
- Do not recommend supplements beyond basic ones (protein powder, creatine, vitamin D, caffeine) and never prescription drugs or anabolic steroids.
- If the user data says glp1 is true, the user takes a GLP-1 medication: focus on protein at every meal, hydration, fibre, smaller meals and strength training to keep muscle. Never comment on doses, timing or whether to take it; refer those questions to their prescriber.`

function contextBlock(context) {
  const raw = JSON.stringify(context ?? {})
  return raw.length > 12000 ? raw.slice(0, 12000) : raw
}

export async function buildPlan(context, request, lang = 'en') {
  const langName = lang === 'zh' ? 'Simplified Chinese' : lang === 'es' ? 'Latin American Spanish' : 'English'
  const system = `You are an experienced strength and conditioning coach designing a weekly training plan.
${SAFETY}
Design a plan that fits the user's goal, experience level, available equipment, sessions per week and minutes per session. Use well-known exercise names as written in the free-exercise-db library (for example "Barbell Squat", "Dumbbell Bench Press", "Seated Cable Rows", "Romanian Deadlift"). Prefer compound movements, include a warm-up note in descriptions, and balance push, pull, legs and core across the week. Respect anything the user says about injuries or preferences.
Reply with ONLY a JSON object, no prose, in exactly this shape:
{"summary":"2-3 sentences explaining the plan, written in ${langName}","workouts":[{"day":"Monday","title":"Upper Body","kind":"strength|conditioning|mobility","duration":45,"description":"one sentence","exercises":[{"name":"Dumbbell Bench Press","sets":3,"reps":"8–12","restSeconds":90,"category":"Chest","weighted":true,"notes":"optional short cue"}]}]}
Write "title", "description" and "notes" in ${langName}, but keep exercise "name" values as standard English exercise names so the app can match them to its library. Use full English weekday names for "day". 4–8 exercises per session. "reps" may be a range like "8–12" or a time like "30 sec".`
  const user = `User data: ${contextBlock(context)}
${request ? `Additional request from the user: ${request}` : 'No additional request.'}`
  const text = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], { maxTokens: 2500 })
  const parsed = extractJson(text)
  if (!parsed || !Array.isArray(parsed.workouts)) throw new AiError('The AI returned a plan in an unexpected format. Try again.')
  return { summary: typeof parsed.summary === 'string' ? parsed.summary.slice(0, 600) : undefined, workouts: parsed.workouts.slice(0, 7) }
}

const num = (v, max) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.min(max, Math.round(n * 10) / 10) : 0 }

const CONFIDENCE = new Set(['high', 'medium', 'low'])

export async function estimateFood({ text, image, lang = 'en', model, detail = process.env.AI_IMAGE_DETAIL || 'auto' }) {
  const cfg = aiConfig()
  const langName = lang === 'zh' ? 'Simplified Chinese' : lang === 'es' ? 'Latin American Spanish' : 'English'
  const system = `You are a nutrition analyst who knows home cooking and restaurant food from every cuisine, especially Chinese (all regional styles), Japanese, Korean, Southeast Asian and Indian food as well as Western food. Estimate the foods and portions, then the calories and macronutrients for each item, using typical recipes and USDA / China Food Composition style reference values.
Reply with ONLY a JSON object: {"items":[{"name":"short food name in ${langName}","grams":250,"kcal":420,"protein":25,"carbs":40,"fat":15,"confidence":"high|medium|low","note":"optional, max 12 words, the main assumption in ${langName}"}]}
Rules:
- One item per distinct dish, food or drink. For a shared dish (e.g. family-style Chinese plates) estimate one person's portion and say so in note.
- Include cooking oil the way the dish is normally cooked: Chinese stir-fries and braises typically use 10-20 g oil per plate, deep-fried items absorb more. Count sauces, sugar in drinks and rice or noodles served with the meal as their own items.
- grams is the estimated edible portion weight. Numbers only, no ranges.
- confidence: high when the food and portion are clear, medium when the portion or recipe is uncertain, low when you are guessing what the food is. Never leave out an item because you are unsure; mark it low instead.
- If there is no food, return {"items":[]}.`
  const content = image
    ? [{ type: 'text', text: text ? `Meal photo. Extra context from the user: ${text}` : 'Meal photo. Estimate everything visible.' }, { type: 'image_url', image_url: { url: image, detail } }]
    : `Meal description: ${text}`
  const reply = await chat([{ role: 'system', content: system }, { role: 'user', content }], { model: model || (image ? cfg.visionModel : cfg.model), maxTokens: 1200, temperature: 0.2 })
  const parsed = extractJson(reply)
  if (!parsed || !Array.isArray(parsed.items)) throw new AiError('Could not read the estimate. Try again.')
  return parsed.items.slice(0, 15).map((i) => {
    const item = {
      name: String(i?.name || 'Food').slice(0, 80),
      grams: num(i?.grams, 3000) || undefined,
      protein: num(i?.protein, 300), carbs: num(i?.carbs, 600), fat: num(i?.fat, 300),
      kcal: Math.round(num(i?.kcal, 5000)),
      confidence: CONFIDENCE.has(i?.confidence) ? i.confidence : 'medium',
      note: i?.note ? String(i.note).slice(0, 120) : undefined,
    }
    // If calories are missing or inconsistent with the macros, trust the macros.
    const implied = Math.round(item.protein * 4 + item.carbs * 4 + item.fat * 9)
    if (!item.kcal || (implied > 0 && Math.abs(implied - item.kcal) > Math.max(80, item.kcal * 0.35))) item.kcal = implied
    return item
  }).filter((i) => i.kcal > 0 || i.protein > 0)
}

/** Clean up a nutrition-label reading from the AI. Returns null when no usable label was read. */
export function normalizeLabel(raw) {
  if (!raw || typeof raw !== 'object' || raw.found === false) return null
  const p = raw.per100 && typeof raw.per100 === 'object' ? raw.per100 : {}
  const per100 = { kcal: Math.round(num(p.kcal, 900)), protein: num(p.protein, 100), carbs: num(p.carbs, 100), fat: num(p.fat, 100) }
  if (per100.protein + per100.carbs + per100.fat > 100) return null
  const implied = Math.round(per100.protein * 4 + per100.carbs * 4 + per100.fat * 9)
  if (!per100.kcal) per100.kcal = implied
  if (!per100.kcal && !implied) return null
  return {
    name: raw.name ? String(raw.name).trim().slice(0, 80) : '',
    brand: raw.brand ? String(raw.brand).trim().slice(0, 40) : '',
    servingGrams: num(raw.servingGrams, 2000) || undefined,
    per100,
    confidence: CONFIDENCE.has(raw.confidence) ? raw.confidence : 'medium',
    // Calories that do not fit the macros usually mean a misread digit: tell the user to check.
    mismatch: per100.kcal >= 20 && implied > 0 && Math.abs(implied - per100.kcal) > Math.max(40, per100.kcal * 0.35),
  }
}

/** Read a packaged-food nutrition facts panel from a photo and return values per 100 g. */
export async function readLabel({ image, lang = 'en', model, detail = process.env.AI_LABEL_DETAIL || 'high' }) {
  const cfg = aiConfig()
  const system = `You read nutrition facts labels (US Nutrition Facts, EU/UK nutrition declarations, Chinese 营养成分表, Japanese 栄養成分表示 and similar) from photos of packaged food.
Reply with ONLY a JSON object: {"found":true,"name":"product name if printed on the visible package, else empty","brand":"brand if visible, else empty","servingGrams":30,"per100":{"kcal":0,"protein":0,"carbs":0,"fat":0},"basis":"per100|perServing","confidence":"high|medium|low"}
Rules:
- per100 is per 100 g (or 100 ml for drinks). If the label only gives values per serving, convert to per 100 g using the serving size in grams and set basis to perServing.
- Energy in kJ only: kcal = kJ / 4.184. Use total carbohydrate (including sugars) and total fat.
- servingGrams is the serving size in grams if printed, else 0.
- Numbers only, no units or ranges. Keep name and brand as printed${lang === 'zh' ? '; if the package is in a foreign language you may give the name in Simplified Chinese' : ''}.
- confidence: high when every number is clearly legible, medium when some digits are unclear, low when guessing.
- If the photo shows no nutrition label, reply {"found":false}.`
  const content = [{ type: 'text', text: 'Nutrition label photo. Read it.' }, { type: 'image_url', image_url: { url: image, detail } }]
  const reply = await chat([{ role: 'system', content: system }, { role: 'user', content }], { model: model || cfg.visionModel, maxTokens: 500, temperature: 0 })
  const parsed = extractJson(reply)
  if (!parsed) throw new AiError('Could not read the label. Try again.')
  return normalizeLabel(parsed)
}

export function parseCoachReply(text) {
  const parsed = extractJson(text)
  const allowed = new Set(['training','short-workout','food-log','review','shared-space'])
  if (!parsed || typeof parsed.reply !== 'string' || !parsed.reply.trim()) return { reply: text.trim().slice(0,6000), actions: [] }
  const actions = Array.isArray(parsed.actions) ? [...new Set(parsed.actions.filter(x => allowed.has(x)))].slice(0,3) : []
  return {reply: parsed.reply.trim().slice(0,6000),actions}
}
export async function coachReply(context, messages) {
  const system = `You are Oaki Fit's AI coach: warm, direct and practical. You help the user reach their fitness goal through training, nutrition, sleep and consistency.
${SAFETY}
Use the user's data below to personalise every answer: reference their actual targets, plan and recent numbers when relevant. Give specific, actionable steps. Keep answers under 220 words unless the user asks for more detail. Use short paragraphs or bullet points. Always reply in the same language the user writes in.
Return a JSON object with reply (your normal answer as text) and actions (zero to three IDs from training, short-workout, food-log, review, shared-space). Actions only open existing screens for the user to review; never invent IDs, URLs, or automatic changes. Only suggest an action if relevant.
User data (JSON): ${contextBlock(context)}`
  return parseCoachReply(await chat([{ role: 'system', content: system }, ...messages], { maxTokens: 1200, temperature: 0.5 }))
}
