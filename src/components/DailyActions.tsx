import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { dailyActions, adaptWorkout } from '../lib/daily'
import { today } from '../lib/dates'
import type { Equipment } from '../types'

export function DailyActions() {
  const { state } = useStore()
  const { lang, tc } = useI18n()
  const zh = lang === 'zh'
  const a = dailyActions(state, today())
  const [minutes, setMinutes] = useState(a.restart ? 20 : [15,20,30,45,60,90].find(n => n >= state.profile.sessionMinutes) ?? 90)
  const [equipment, setEquipment] = useState<Equipment>(state.profile.equipment)
  const preview = a.workout && adaptWorkout(a.workout, state.profile, minutes, equipment)
  return <section className="panel daily-actions dt-actions">
    <h2>{zh ? '今天做好这三件事' : 'Your three actions today'}</h2>
    <div className="action-grid dt-action-grid">
      <div><h3>{zh ? '1 · 训练与恢复' : '1 · Training & recovery'}</h3>
        <p>{a.done ? (zh ? '今天已完成训练，留出恢复时间。' : 'Training complete. Make room for recovery.') : a.recovery?.level === 'red' ? (zh ? '恢复状态偏低，今天优先休息或轻量活动。' : 'Recovery is low. Prioritize rest or gentle activity.') : a.restart ? (zh ? `已间隔 ${a.gap} 天，先用短训练重新开始，不补做漏掉的训练。` : `${a.gap} days since training. Restart short; no catch-up sessions.`) : (zh ? '按今天的时间和器械预览训练。' : 'Preview a session for your time and equipment.')}</p>
        {!a.done && <><div className="action-controls"><label>{zh ? '可用时间' : 'Available time'}<select aria-label={zh ? '可用时间' : 'Available time'} value={minutes} onChange={e => setMinutes(Number(e.target.value))}>{[15,20,30,45,60,90].map(n => <option key={n} value={n}>{n} min</option>)}</select></label>
        <label>{zh ? '器械' : 'Equipment'}<select aria-label={zh ? '器械' : 'Equipment'} value={equipment} onChange={e => setEquipment(e.target.value as Equipment)}><option value="gym">{zh ? '健身房' : 'Gym'}</option><option value="dumbbells">{zh ? '哑铃' : 'Dumbbells'}</option><option value="bodyweight">{zh ? '自重（部分动作需支撑物）' : 'Bodyweight (some supports needed)'}</option></select></label></div>
        {preview && <p>{tc(preview.title)} · {preview.duration} min · {preview.exercises.length} {zh ? '个动作' : 'exercises'}</p>}
        {state.activeSession ? <Link className="primary-button" to={`/train/${state.activeSession.workoutId}`}>{zh ? '继续当前训练' : 'Resume current session'}</Link> : preview?.exercises.length ? <Link className="primary-button" to={`/train/${preview.id}?minutes=${minutes}&equipment=${equipment}`}>{zh ? '查看调整后的训练' : 'Review adapted session'}</Link> : <Link to="/train">{zh ? '选择训练' : 'Choose a workout'}</Link>}
        <small>{zh ? '仅调整本次训练，原周计划保留。' : 'Changes this session only; your weekly plan is preserved.'}</small></>}
      </div>
      <div><h3>{zh ? '2 · 吃够再练好' : '2 · Fuel your training'}</h3>
        <p>{zh ? `今天目标 ${a.targets.kcal} kcal、蛋白质 ${a.targets.protein} g。已记录蛋白质 ${Math.round(a.eaten.protein)} g，还差 ${a.proteinLeft} g。` : `Today: ${a.targets.kcal} kcal and ${a.targets.protein} g protein. Logged ${Math.round(a.eaten.protein)} g; ${a.proteinLeft} g remaining.`}</p>
        <p>{a.fuel && a.fuel.proteinRatio < .75 ? (zh ? '近期记录的蛋白质偏少，下一餐安排一份蛋白质食物。' : 'Recent logged protein is low. Include a protein source in your next meal.') : (zh ? '训练日与休息日目标已联动；剩余量基于已记录饮食。漏练不会自动扣减目标。' : 'Targets reflect training and rest days; remaining amounts use logged meals. Missing training does not automatically reduce your target.')}</p>
        <Link className="secondary-button" to="/nutrition">{zh ? '记录下一餐' : 'Log your next meal'}</Link>
      </div>
      <div><h3>{zh ? '3 · 保持习惯' : '3 · Keep your habits'}</h3>
        <p>{zh ? `按你的饮水目标，还剩 ${a.waterLeft} ml。` : `${a.waterLeft} ml remaining toward your water goal.`}</p>
        <Link className="secondary-button" to="/family">{zh ? '与家人一起坚持' : 'Build habits together'}</Link>
      </div>
    </div>
  </section>
}
