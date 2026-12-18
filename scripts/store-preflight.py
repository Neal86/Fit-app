"""Read-only release inventory; verify bundle CRC + existing release binding + PNG dimensions."""
import argparse, json, struct, subprocess, sys, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def png(path):
    raw=path.read_bytes()[:33]
    if raw[:8]!=b'\x89PNG\r\n\x1a\n' or raw[12:16]!=b'IHDR':raise ValueError('invalid PNG '+str(path))
    w,h,depth,color=struct.unpack('>IIBB',raw[16:26])
    # PNG indexed transparency and tRNS are disallowed by a conservative gate.
    alpha=color in (4,6) or b'tRNS' in path.read_bytes()
    return {'file':str(path.relative_to(ROOT)),'width':w,'height':h,'depth':depth,'color_type':color,'alpha':alpha,'bytes':path.stat().st_size}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('aab');p.add_argument('sha');a=p.parse_args()
    with zipfile.ZipFile(a.aab) as z:
        bad=z.testzip()
        if bad:raise SystemExit('ZIP CRC mismatch')
        if 'base/manifest/AndroidManifest.xml' not in z.namelist():raise SystemExit('AAB manifest missing')
    proof=json.loads(subprocess.check_output([sys.executable,str(ROOT/'scripts'/'verify-aab.py'),a.aab,a.sha],text=True))
    files=list(sorted((ROOT/'docs/store').glob('*.png')))+[ROOT/'public/icon-512.png',ROOT/'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png']
    report=[]
    for f in files:
        d=png(f);w,h=d['width'],d['height']
        if f.name=='feature.png':d['play_feature_geometry']=w==1024 and h==500 and not d['alpha'] and d['depth']==8 and d['color_type']==2
        elif f.name in ('icon-512.png','play-icon.png','AppIcon-512@2x.png'):
            d['expected_icon_geometry']=(w,h)==((1024,1024) if 'AppIcon' in f.name else (512,512))
            if 'AppIcon' in f.name:d['apple_no_alpha']=not d['alpha']
            else:d['play_icon_format']=d['depth']==8 and d['color_type']==6 and d['bytes']<=1024000
        else:d['play_screenshot_geometry']=min(w,h)>=320 and max(w,h)<=3840 and max(w,h)<=2.3*min(w,h) and d['bytes']<=8000000 and not d['alpha'] and d['depth']==8 and d['color_type']==2;d['origin']='web capture, not native'
        report.append(d)
    print(json.dumps({'aab_crc':'pass','release_binding':proof,'signed':bool(proof['signatureFiles']),'assets':report,'native_capture_verified':False,'store_ready':False},indent=2))
if __name__=='__main__':main()
