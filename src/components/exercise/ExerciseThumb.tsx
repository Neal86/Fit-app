import type { ReactNode } from 'react'
import { exercisePhotosFor } from './exercisePhotos'
import { exerciseVisual, type ExerciseFamily } from './exerciseVisual'
import './exercise-visual.css'

const floor = <line className="ev-floor" x1="9" y1="56" x2="55" y2="56" />
const head = (cx: number, cy: number, r = 5.5) => <circle className="ev-head" cx={cx} cy={cy} r={r} />

const PICTOGRAMS: Record<ExerciseFamily, ReactNode> = {
  squat: (
    <>
      {floor}
      {head(37, 15)}
      <path className="ev-line" d="M36 21 L29 35 L44 39 L42 53 L50 54" />
      <path className="ev-line" d="M35 24 L41 22" />
      <path className="ev-gear" d="M24 22 L48 22" />
      <circle className="ev-gear-fill" cx="22" cy="22" r="3.4" />
      <circle className="ev-gear-fill" cx="50" cy="22" r="3.4" />
    </>
  ),
  hinge: (
    <>
      {floor}
      {head(44, 19)}
      <path className="ev-line" d="M40 23 L27 31 L27 44 L23 54 L16 54" />
      <path className="ev-line" d="M39 25 L37 43 L38 45" />
      <path className="ev-gear" d="M31 45 L44 45" />
      <circle className="ev-gear-fill" cx="29" cy="45" r="3.4" />
      <circle className="ev-gear-fill" cx="46" cy="45" r="3.4" />
    </>
  ),
  lunge: (
    <>
      {floor}
      {head(31, 13)}
      <path className="ev-line" d="M31 19 L31 35" />
      <path className="ev-line" d="M31 35 L44 39 L44 54 L51 54" />
      <path className="ev-line" d="M31 35 L20 47 L10 54" />
      <path className="ev-line" d="M31 24 L27 34" />
    </>
  ),
  push: (
    <>
      {floor}
      <path className="ev-gear" d="M14 44 L42 44" />
      <path className="ev-gear" d="M20 44 L18 55 M36 44 L38 55" />
      {head(14, 35, 5)}
      <path className="ev-line" d="M20 37 L37 37 L46 43 L48 54" />
      <path className="ev-line" d="M27 36 L27 23" />
      <path className="ev-gear" d="M18 21 L36 21" />
      <circle className="ev-gear-fill" cx="16" cy="21" r="3.4" />
      <circle className="ev-gear-fill" cx="38" cy="21" r="3.4" />
    </>
  ),
  overhead: (
    <>
      {floor}
      {head(32, 26)}
      <path className="ev-line" d="M32 32 L32 44" />
      <path className="ev-line" d="M32 44 L24 55 M32 44 L40 55" />
      <path className="ev-line" d="M32 34 L21 14 M32 34 L43 14" />
      <path className="ev-gear" d="M12 12 L52 12" />
      <circle className="ev-gear-fill" cx="10" cy="12" r="3.4" />
      <circle className="ev-gear-fill" cx="54" cy="12" r="3.4" />
    </>
  ),
  pull: (
    <>
      {floor}
      {head(44, 19)}
      <path className="ev-line" d="M40 23 L27 33 L28 45 L26 54 L18 54" />
      <path className="ev-line" d="M39 26 L36 37 L30 32" />
      <path className="ev-gear" d="M26 29 L35 36" />
      <circle className="ev-gear-fill" cx="25" cy="28" r="2.6" />
      <circle className="ev-gear-fill" cx="36" cy="37" r="2.6" />
    </>
  ),
  pullup: (
    <>
      {floor}
      <path className="ev-gear" d="M10 10 L54 10" />
      {head(32, 22)}
      <path className="ev-line" d="M25 25 L21 12 M39 25 L43 12" />
      <path className="ev-line" d="M32 28 L32 42 L38 48 L32 53" />
    </>
  ),
  curl: (
    <>
      {floor}
      {head(30, 13)}
      <path className="ev-line" d="M30 19 L30 37 L24 55 M30 37 L36 55" />
      <path className="ev-line" d="M30 23 L29 34 L39 27" />
      <path className="ev-gear" d="M35 27 L44 27" />
      <circle className="ev-gear-fill" cx="33.5" cy="27" r="2.8" />
      <circle className="ev-gear-fill" cx="45.5" cy="27" r="2.8" />
    </>
  ),
  triceps: (
    <>
      {floor}
      {head(29, 13)}
      <path className="ev-line" d="M29 19 L29 37 L23 55 M29 37 L35 55" />
      <path className="ev-line" d="M29 23 L30 33 L41 40" />
      <path className="ev-gear" d="M46 8 L46 38" />
      <path className="ev-gear" d="M38 40 L45 40" />
    </>
  ),
  core: (
    <>
      {floor}
      {head(17, 31)}
      <path className="ev-line" d="M23 33 L41 36 L54 49 L58 53" />
      <path className="ev-line" d="M24 35 L23 48 L33 48" />
    </>
  ),
  calves: (
    <>
      {floor}
      <path className="ev-gear" d="M30 54 L50 54" />
      {head(28, 13)}
      <path className="ev-line" d="M28 19 L28 35 L29 46 L31 50 L40 53" />
      <path className="ev-line" d="M28 23 L22 34" />
      <path className="ev-line" d="M28 23 L34 34" />
      <path className="ev-gear" d="M47 30 L47 16 M43 20 L47 16 L51 20" />
    </>
  ),
  cardio: (
    <>
      {floor}
      <path className="ev-gear" d="M6 19 L14 19 M4 27 L12 27 M8 35 L14 35" />
      {head(36, 14)}
      <path className="ev-line" d="M36 20 L30 33 L42 39 L44 51 L48 53" />
      <path className="ev-line" d="M30 33 L22 44 L12 47 L8 50" />
      <path className="ev-line" d="M35 24 L43 28 L47 21" />
      <path className="ev-line" d="M33 24 L24 27 L20 20" />
    </>
  ),
  mobility: (
    <>
      {floor}
      {head(30, 15)}
      <path className="ev-line" d="M30 21 L28 36" />
      <path className="ev-line" d="M28 36 L42 40 L42 54 L49 54" />
      <path className="ev-line" d="M28 36 L16 47 L8 52" />
      <path className="ev-line" d="M30 24 L40 12" />
      <path className="ev-gear" d="M40 12 Q50 8 52 18" />
    </>
  ),
  fallback: (
    <>
      {floor}
      {head(32, 14)}
      <path className="ev-line" d="M32 20 L32 38 L25 55 M32 38 L39 55" />
      <path className="ev-line" d="M32 24 L23 34 M32 24 L41 34" />
      <path className="ev-gear" d="M38 33 L44 37" />
      <circle className="ev-gear-fill" cx="37" cy="32" r="2.6" />
      <circle className="ev-gear-fill" cx="45" cy="38" r="2.6" />
    </>
  ),
}

export type ExerciseThumbSize = 'sm' | 'md' | 'lg'

/** Hand-drawn inline SVG pictogram of the movement, tinted by its primary muscle group. */
export function ExerciseThumb({
  id,
  name,
  size = 'md',
  className,
}: {
  id: string
  name: string
  size?: ExerciseThumbSize
  className?: string
}) {
  const { family, group } = exerciseVisual(id, name)
  const photos = exercisePhotosFor(id)
  return (
    <div
      role="img"
      aria-label={name}
      data-family={family}
      className={`ev-thumb ev-thumb--${size} ev-tone--${group}${photos ? ' ev-thumb--photo' : ''}${className ? ` ${className}` : ''}`}
    >
      {photos ? (
        <>
          <img className="ev-thumb-img" src={photos[0]} alt="" width={850} height={567} loading="lazy" decoding="async" />
          <svg className="ev-figure ev-figure--fallback" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
            {PICTOGRAMS[family]}
          </svg>
        </>
      ) : (
        <svg className="ev-figure" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          {PICTOGRAMS[family]}
        </svg>
      )}
    </div>
  )
}
