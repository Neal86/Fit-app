import type { Meal } from '../../types'
import { foodCategory } from './foodCategory'

/** Small inline food-category glyph used in logged item rows. */
export function FoodGlyph({ name }: { name: string }) {
  const category = foodCategory(name)
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <span className={`fv-food-glyph fv-cat-${category}`} data-category={category} aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        {category === 'fruit' && (
          <g {...stroke}>
            <path d="M12 8c-4-2-7 1-7 5 0 4 3 8 7 8s7-4 7-8c0-4-3-7-7-5Z" />
            <path d="M12 8c0-3 2-4 5-4-1 3-3 4-5 4Z" />
            <path d="M12 8v-2" />
          </g>
        )}
        {category === 'veg' && (
          <g {...stroke}>
            <path d="M7 17c0-4 3-8 8-9 1 5-1 10-6 11" />
            <path d="M7 17c-2-1-3-3-4-6 3 0 5 1 6 3" />
            <path d="M17 8c1-2 3-3 4-3" />
            <path d="M12 11c-1 2-1 4 0 6" />
          </g>
        )}
        {category === 'grain' && (
          <g {...stroke}>
            <path d="M12 21V5" />
            <path d="M12 8c-2-1-3-3-3-5 2 0 3 1 3 3" />
            <path d="M12 8c2-1 3-3 3-5-2 0-3 1-3 3" />
            <path d="M12 13c-2-1-3-3-3-5 2 0 3 1 3 3" />
            <path d="M12 13c2-1 3-3 3-5-2 0-3 1-3 3" />
            <path d="M12 18c-2-1-3-3-3-5 2 0 3 1 3 3" />
            <path d="M12 18c2-1 3-3 3-5-2 0-3 1-3 3" />
          </g>
        )}
        {category === 'protein' && (
          <g {...stroke}>
            <path d="M14 9c3-3 7-2 8 1-3 1-5 2-7 4l-3-3" />
            <path d="M12 11c-3 0-7 2-8 6 4 0 7-2 8-6Z" />
            <path d="M14 9l-2 2" />
          </g>
        )}
        {category === 'dairy' && (
          <g {...stroke}>
            <path d="M7 8l2-3h6l2 3v12H7Z" />
            <path d="M7 8h10" />
            <path d="M9 12h6" />
          </g>
        )}
        {category === 'drink' && (
          <g {...stroke}>
            <path d="M6 8h12l-1.5 12h-9Z" />
            <path d="M6 8c0-2 2-3 6-3s6 1 6 3" />
            <path d="M14 5l2-3" />
          </g>
        )}
        {category === 'sweet' && (
          <g {...stroke}>
            <path d="M6 12c0-3 2-5 6-5s6 2 6 5c0 1-1 2-2 2H8c-1 0-2-1-2-2Z" />
            <path d="M7 14l-1 6h12l-1-6" />
            <path d="M9 14v6M15 14v6" />
          </g>
        )}
        {category === 'fallback' && (
          <g {...stroke}>
            <path d="M5 21V9M5 9V3M2.5 6V3M7.5 6V3" />
            <path d="M5 9c-1 0-2-1-2-3h4c0 2-1 3-2 3Z" />
            <path d="M18 21V3c-2 1-3 4-3 8h3" />
          </g>
        )}
      </svg>
    </span>
  )
}

/** Soft illustrated header icon for each meal card. */
export function MealArt({ meal }: { meal: Meal }) {
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <span className={`fv-meal-icon fv-meal-icon-${meal}`} aria-hidden="true">
      <svg viewBox="0 0 32 32" focusable="false">
        {meal === 'breakfast' && (
          <g {...stroke}>
            <path d="M6 23h20" />
            <path d="M8 23c1-5 4-8 8-8s7 3 8 8" />
            <circle cx="16" cy="11" r="3.2" />
            <path d="M16 4v2M8 6l1.5 1.5M24 6l-1.5 1.5" />
          </g>
        )}
        {meal === 'lunch' && (
          <g {...stroke}>
            <path d="M5 17h22c-1 5-5 8-11 8s-10-3-11-8Z" />
            <path d="M12 13c-2-2 2-3 0-5M18 13c-2-2 2-3 0-5" />
            <path d="M23 10c2-1 3 0 3 2" />
          </g>
        )}
        {meal === 'dinner' && (
          <g {...stroke}>
            <path d="M19 7a8 8 0 1 0 5 12 7 7 0 0 1-5-12Z" />
            <path d="M9 25h14" />
            <path d="M23 6l1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" />
          </g>
        )}
        {meal === 'snack' && (
          <g {...stroke}>
            <path d="M16 11c-4-2-7 1-7 5 0 4 3 8 7 8s7-4 7-8c0-4-3-7-7-5Z" />
            <path d="M16 11c0-3 2-4 5-4-1 3-3 4-5 4Z" />
            <path d="M13 15c1-1 2-1 3 0" />
          </g>
        )}
      </svg>
    </span>
  )
}
