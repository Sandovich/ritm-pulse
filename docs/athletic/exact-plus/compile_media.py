"""Compile the public photo inventory and composition tokens into an offline JS asset."""
from pathlib import Path
import json
import sys

root = Path(__file__).resolve().parent
def read(name):
    return json.loads((root / name).read_text(encoding='utf-8'))
assets = read('assets-manifest.json')['assets']
listed = {a['src'] for a in assets}
assert listed == {p.relative_to(root).as_posix() for p in (root/'assets').rglob('*.webp')}
for item in assets:
    for zone in item['faceSafeZones'] + item['textSafeZones']:
        assert all(0 <= v <= 1 for v in zone.values())
        assert zone['x'] + zone['width'] <= 1.0001 and zone['y'] + zone['height'] <= 1.0001
config = dict(tokens=read('image-composition.tokens.json'), assets={a['id']:a for a in assets})
output = '/* Generated with compile_media.py */\nwindow.RitmArt = ' + json.dumps(config,separators=(',',':')) + ';\n'
dest = root/'assets/exact-ui/composition-config.js'
if '--check' in sys.argv:
    assert dest.read_text('utf-8') == output
else:
    dest.write_text(output,encoding='utf-8')
