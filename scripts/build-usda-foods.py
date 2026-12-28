# Build OkiFit's generic food database from USDA FoodData Central SR Legacy (public domain, CC0).
# Output: compact JSON rows [id, name, category, kcal, protein, carbs, fat, fiber, sugar, sodium_mg, portionLabel, portionGrams]
# All nutrient values per 100 g.
import io, json, os, sys, urllib.request, zipfile
HERE = os.path.dirname(os.path.abspath(__file__))
URL = 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_json_2018-04.zip'
ZIP = os.path.join(HERE, 'sr_legacy.zip')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'usda-foods.json')
if not os.path.exists(ZIP):
    data = urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0'}), timeout=180).read()
    open(ZIP, 'wb').write(data)
z = zipfile.ZipFile(ZIP)
name = [n for n in z.namelist() if n.endswith('.json')][0]
raw = json.load(io.TextIOWrapper(z.open(name), encoding='utf-8'))
foods = raw.get('SRLegacyFoods') or raw[list(raw)[0]]
SKIP_CAT = {'Baby Foods', 'American Indian/Alaska Native Foods', 'Spices and Herbs'}
SKIP_WORDS = ('infant formula', 'babyfood', 'child formula', 'usda commodity', 'school lunch')
NUT = {'1008': 'kcal', '1003': 'p', '1005': 'c', '1004': 'f', '1079': 'fib', '2000': 'sug', '1093': 'na'}
NUT_ALT = {'2047': 'kcal', '2048': 'kcal'}
def r1(x):
    return round(float(x), 1)
rows = []
for fd in foods:
    cat = (fd.get('foodCategory') or {}).get('description', '')
    desc = fd.get('description', '').strip()
    low = desc.lower()
    if cat in SKIP_CAT or any(w in low for w in SKIP_WORDS):
        continue
    v = {}
    for n in fd.get('foodNutrients', []):
        num = str((n.get('nutrient') or {}).get('id', ''))
        key = NUT.get(num) or NUT_ALT.get(num)
        if key and 'amount' in n and key not in v:
            v[key] = n['amount']
    if 'kcal' not in v or 'p' not in v or 'f' not in v:
        continue
    c = v.get('c')
    if c is None:
        c = 0.0
    label, grams = '100 g', 100.0
    portions = [p for p in fd.get('foodPortions', []) if p.get('gramWeight')]
    portions.sort(key=lambda p: p.get('sequenceNumber', 99))
    if portions:
        p0 = portions[0]
        amt = p0.get('amount') or 1
        mod = (p0.get('modifier') or '').strip()
        unit = ((p0.get('measureUnit') or {}).get('name') or '').strip()
        unit = '' if unit in ('undetermined', 'Undetermined') else unit
        text = ' '.join(x for x in [('%g' % amt), unit, mod] if x).strip()
        g = float(p0['gramWeight'])
        if 1 <= g <= 1500 and text:
            label, grams = '%s (%g g)' % (text, round(g, 1)), round(g, 1)
    rows.append([fd['fdcId'], desc, cat, round(float(v['kcal'])), r1(v['p']), r1(c), r1(v['f']), r1(v.get('fib', 0)), r1(v.get('sug', 0)), round(float(v.get('na', 0))), label, grams])
rows.sort(key=lambda r: (len(r[1]), r[1]))
CATS = sorted({r[2] for r in rows})
for r in rows:
    r[2] = CATS.index(r[2])
meta = {'source': 'USDA FoodData Central, SR Legacy (April 2018), public domain (CC0)', 'unit': 'per 100 g', 'categories': CATS, 'fields': ['id', 'name', 'categoryIndex', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodiumMg', 'portionLabel', 'portionGrams']}
json.dump({'meta': meta, 'rows': rows}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
cats = {}
for r in rows:
    cats[CATS[r[2]]] = cats.get(CATS[r[2]], 0) + 1
print('rows', len(rows), 'bytes', os.path.getsize(OUT))
print(sorted(cats.items(), key=lambda x: -x[1])[:30])
