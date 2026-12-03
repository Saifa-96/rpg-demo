"""Compile first-act strips from the approved idle face and the original joint poses.

body-layers.pix contains one column per pose, with the far limbs, clothed body,
and foreground arm in successive rows. poses.json gives integer neck sockets in
the original 96×80 action cells. The bicycle sits between the far and near layers.
Run with python3 tools/build_traveller_story.py [path/to/pixel-dsl].
"""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'art/actors/traveller'
STORY = ART / 'story'
BIKES = ROOT / 'local-review/角色研究/林缘人车/bicycle'
CELL = (96, 80)


def side_faces():
    meta = json.loads((ART / 'traveller.json').read_text())
    w, h = meta['frameWidth'], meta['frameHeight']
    index = meta['clips']['idle-right']['frames'][0]
    with Image.open(ART / 'traveller.png') as sheet:
        x = index % (sheet.width // w) * w
        y = index // (sheet.width // w) * h
        head = sheet.crop((x, y, x + w, y + 24)).convert('RGBA')
    # The crest of the pack and the scarf share rows with the jaw and neck.
    for y, start in enumerate((13, 14, 15, 19, 22), 19):
        head.paste((0, 0, 0, 0), (0, y, start, y + 1))
    sleeping = head.copy()
    skin, crease = head.getpixel((23, 13)), head.getpixel((25, 10))
    for at in ((23, 11), (24, 11), (25, 11), (23, 12), (24, 12)):
        sleeping.putpixel(at, skin)
    for at in ((23, 12), (24, 12), (25, 11)):
        sleeping.putpixel(at, crease)
    return head, sleeping


def build(compiler):
    rig = json.loads((STORY / 'poses.json').read_text())
    x, y, right, bottom = rig['layerBox']
    w, h = right - x, bottom - y
    with TemporaryDirectory() as tmp:
        file = Path(tmp) / 'body.png'
        subprocess.run([compiler, 'build', STORY / 'body-layers.pix', '-o', file, '--scale', '1'], check=True)
        with Image.open(file) as image:
            layers = image.convert('RGBA')
    heads = side_faces()
    bikes = {}
    for side in ('right', 'left'):
        with Image.open(BIKES / f'side-mount-{side}.png') as image:
            bikes[side] = image.convert('RGBA')
    column = 0
    for action, clip in rig['clips'].items():
        frames = clip['frames']
        for side in (('right', 'left') if clip['bike'] else ('right',)):
            strip = Image.new('RGBA', (CELL[0] * len(frames), CELL[1]))
            for i, frame in enumerate(frames):
                planes = []
                for row in range(3):
                    left = (column + i) * w
                    pixels = layers.crop((left, row*h, left+w, (row+1)*h))
                    plane = Image.new('RGBA', CELL)
                    plane.paste(pixels, (x, y))
                    planes.append(plane)
                far, body, arm = planes
                nx, ny = frame['neck']
                body.alpha_composite(heads[frame['closed']], (nx - 21, ny - 21))
                if side == 'left':
                    far, body, arm = map(ImageOps.mirror, (far, body, arm))
                if clip['bike']:
                    far.alpha_composite(bikes[side], (20 if side == 'left' else 26, 34))
                far.alpha_composite(body)
                far.alpha_composite(arm)
                strip.paste(far, (CELL[0] * i, 0))
            key = action + ('-right' if clip['bike'] and side == 'right' else '')
            strip.save(STORY / f'{key}.png')
        column += len(frames)
    if layers.size != (column * w, 3 * h):
        raise ValueError('Pose frame count and body layer sheet disagree')


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else 'pixel-dsl')
