import { useState } from 'react'
import { Info } from 'lucide-react'
import { useI18n } from '../../i18n'
import type { DayTargets } from '../../lib/coach'
import type { Totals } from '../../lib/nutrition'
import type { Profile } from '../../types'
import { DayTypeChip } from '../CoachCards'
import { CalorieRing, MacroRing } from './Rings'

export function FoodHero({ profile, targets, totals, burned, empty }: { profile: Profile; targets: DayTargets; totals: Totals; burned: number; empty: boolean }) {
  const { t } = useI18n()
  const [showMath, setShowMath] = useState(false)
  const eaten = Math.round(totals.kcal)
  const goal = Math.round(targets.kcal)
  const over = goal > 0 && eaten > goal
  const remaining = Math.max(0, goal - eaten)
  const overBy = Math.max(0, eaten - goal)
  const subtitle = empty
    ? t('Nothing logged yet. Add your first meal and your day starts to take shape.')
    : over
      ? t('You are {n} kcal over your target. A walk or a lighter next meal can balance it out.', { n: overBy.toLocaleString() })
      : remaining === 0
        ? t('You hit your calorie target for the day.')
        : t('{n} kcal left today. Lead with protein and vegetables to stay full.', { n: remaining.toLocaleString() })

  return (
    <article className="fv-hero" aria-labelledby="fv-hero-title">
      <div className="fv-hero-top">
        <div className="fv-hero-copy">
          <p className="fv-hero-eyebrow">{t('Daily calorie budget')}</p>
          <h2 id="fv-hero-title">{over ? t('Over target') : t('Calories remaining')}</h2>
          <p className="fv-hero-sub">{subtitle}</p>
          <div className="fv-hero-stats">
            <div><small>{t('Goal')}</small><strong>{goal.toLocaleString()}<i>kcal</i></strong></div>
            <div><small>{t('Eaten')}</small><strong>{eaten.toLocaleString()}<i>kcal</i></strong></div>
            {burned > 0 && <div><small>{t('Burned')}</small><strong>{Math.round(burned).toLocaleString()}<i>kcal</i></strong></div>}
          </div>
          <DayTypeChip trainingDay={targets.trainingDay} cycleKcal={targets.cycleKcal} />
          <button type="button" className="fv-hero-link" aria-expanded={showMath} aria-controls="fv-target-math" onClick={() => setShowMath((v) => !v)}>
            <Info size={15} aria-hidden="true" />{t('How targets are set')}
          </button>
        </div>
        <CalorieRing eaten={eaten} goal={goal} empty={empty} />
      </div>

      <div className="fv-macro-grid">
        <MacroRing label={t('Protein')} value={totals.protein} target={targets.protein} tone="protein" />
        <MacroRing label={t('Carbs')} value={totals.carbs} target={targets.carbs} tone="carbs" />
        <MacroRing label={t('Fat')} value={totals.fat} target={targets.fat} tone="fat" />
      </div>

      {showMath && (
        <p id="fv-target-math" className="fv-hero-note">
          {t('Resting rate (Mifflin–St Jeor) {bmr} kcal × activity = {tdee} kcal maintenance. Adjusted for your goal ({goal}){adj}: about {rate} kg/week. Protein is set from body weight; fat ≥25% of calories; carbs fill the rest.', {
            bmr: targets.bmr, tdee: targets.tdee, goal: t(profile.goal),
            adj: profile.calorieAdjustment ? t(' and a {n} kcal coach adjustment', { n: `${profile.calorieAdjustment > 0 ? '+' : ''}${profile.calorieAdjustment}` }) : '',
            rate: `${targets.weeklyChangeKg > 0 ? '+' : ''}${targets.weeklyChangeKg}`,
          })}
          {targets.cycleKcal ? ` ${t(targets.trainingDay ? 'Training day: {n} kcal more, mostly carbs, to fuel the session.' : 'Rest day: {n} kcal less, from carbs.', { n: Math.abs(targets.cycleKcal) })} ${t('Your weekly average stays at {base} kcal a day. Turn this off in Profile.', { base: targets.base })}` : ''}
        </p>
      )}
    </article>
  )
}
