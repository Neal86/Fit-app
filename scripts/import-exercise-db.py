"""Import the free-exercise-db library (github.com/yuhonas/free-exercise-db, The Unlicense) into
public/exercise-db/: index.json (fetched by the app on demand, never bundled) and two small WebP photos per
exercise (start and end position, 360 px wide).

Usage: python scripts/import-exercise-db.py [path/to/exercises.json]
Without a path the JSON is downloaded. Photos already converted are kept, so re-runs only fetch new ones.
"""
import io, json, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'exercise-db')
IMG = os.path.join(OUT, 'img')
RAW = 'https:' + '/' + '/raw.githubusercontent.com/yuhonas/free-exercise-db/main/'

# primary muscle -> app category (names the built-in library already uses, so tc() translates them)
CATEGORY = {
    'quadriceps': 'Legs', 'hamstrings': 'Hamstrings', 'glutes': 'Glutes', 'calves': 'Calves',
    'adductors': 'Legs', 'abductors': 'Hips', 'chest': 'Chest', 'shoulders': 'Shoulders',
    'lats': 'Back', 'middle back': 'Upper back', 'lower back': 'Back', 'traps': 'Upper back',
    'biceps': 'Arms', 'triceps': 'Arms', 'forearms': 'Arms', 'abdominals': 'Core', 'neck': 'Upper back',
}
# equipment -> the training settings that can do it (gym covers everything)
SETTINGS = {
    'body only': ['gym', 'dumbbells', 'bodyweight'], 'dumbbell': ['gym', 'dumbbells'], 'kettlebells': ['gym', 'dumbbells'],
    'bands': ['gym', 'dumbbells', 'bodyweight'], 'exercise ball': ['gym', 'dumbbells', 'bodyweight'],
    'foam roll': ['gym', 'dumbbells', 'bodyweight'], 'medicine ball': ['gym'], 'barbell': ['gym'],
    'e-z curl bar': ['gym'], 'cable': ['gym'], 'machine': ['gym'], 'other': ['gym'],
}
LEVEL = {'beginner': 'Beginner', 'intermediate': 'Intermediate', 'expert': 'Advanced'}
SKIP_CATEGORY = {'strongman'}  # tyre flips, yoke walks: not for an app-guided plan


def slug(s):
    out = 'fdb-' + re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
    # workouts mark repeats with -2, -3, so a library id never ends in a number
    return out + '-x' if re.search(r'-[0-9]+$', out) else out


def load():
    if len(sys.argv) > 1:
        return json.load(open(sys.argv[1], encoding='utf-8'))
    with urllib.request.urlopen(RAW + 'dist/exercises.json', timeout=60) as r:
        return json.load(r)


def photo(job):
    src, dst = job
    if os.path.exists(dst):
        return True
    for attempt in range(5):
        try:
            with urllib.request.urlopen(RAW + 'exercises/' + src, timeout=60) as r:
                im = Image.open(io.BytesIO(r.read())).convert('RGB')
            if im.width > 360:
                im = im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS)
            im.save(dst, 'WEBP', quality=62, method=6)
            return True
        except Exception as e:  # the CDN rate-limits bursts; back off and retry
            err = e
            time.sleep(2 + attempt * 3)
    print('photo failed', src, err)
    return False


def main():
    data = load()
    os.makedirs(IMG, exist_ok=True)
    items, jobs, seen = [], [], set()
    for e in sorted(data, key=lambda x: x['name'].lower()):
        cat = e.get('category')
        if cat in SKIP_CATEGORY:
            continue
        sid = slug(e['id'])
        if sid in seen:
            continue
        seen.add(sid)
        primary = e.get('primaryMuscles') or []
        if cat in ('cardio', 'plyometrics'):
            category = 'Cardio'
        elif cat == 'stretching':
            category = 'Mobility'
        else:
            category = CATEGORY.get(primary[0] if primary else '', 'Full body')
        equipment = e.get('equipment') or 'body only'
        imgs = (e.get('images') or [])[:2]
        has = len(imgs) == 2
        if has:
            for i, src in enumerate(imgs):
                jobs.append((src, os.path.join(IMG, f'{sid}-{i}.webp'), sid))
        items.append({
            'id': sid,
            'name': e['name'],
            'category': category,
            'equipment': SETTINGS.get(equipment, ['gym']),
            'gear': equipment,
            'level': LEVEL.get(e.get('level'), 'Intermediate'),
            'weighted': equipment not in ('body only', 'foam roll', 'exercise ball', 'bands') and cat not in ('stretching', 'cardio'),
            'kind': 'mobility' if cat == 'stretching' else 'cardio' if cat in ('cardio', 'plyometrics') else 'strength',
            'primary': primary,
            'secondary': e.get('secondaryMuscles') or [],
            'steps': [s.strip() for s in (e.get('instructions') or []) if s.strip()],
            'photos': has,
        })
    with ThreadPoolExecutor(3) as pool:
        ok = list(pool.map(photo, [(a, b) for a, b, _ in jobs]))
    bad = {jobs[i][2] for i, good in enumerate(ok) if not good}
    # only exercises with both photos ship, so every library entry shows its real demonstration
    items = [it for it in items if it['photos'] and it['steps'] and it['id'] not in bad]
    keep = {it['id'] for it in items}
    for n in os.listdir(IMG):
        if n.rsplit('-', 1)[0] not in keep:
            os.remove(os.path.join(IMG, n))
    meta = {'source': 'free-exercise-db (github.com/yuhonas/free-exercise-db), The Unlicense / public domain',
            'count': len(items), 'exercises': items}
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    size = sum(os.path.getsize(os.path.join(IMG, n)) for n in os.listdir(IMG))
    print(f"{len(items)} exercises, {len(bad)} dropped for missing photos, "
          f"images {size // 1024} KB, index {os.path.getsize(os.path.join(OUT, 'index.json')) // 1024} KB")


if __name__ == '__main__':
    main()
