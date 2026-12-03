"""Build the pocket action from the active traveller and editable PIX layers.

Usage: python3 tools/build_traveller_pack.py [path/to/pixel-dsl]
The layer sheets have right, front and back rows. Side layers mirror for left.
Each cell covers x=0..32, y=19..46 of a standing frame. Column zero is rest;
the rest sleeve and bag silhouettes identify the pixels they own on the body.
"""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image, ImageChops, ImageOps

ART = Path(__file__).resolve().parents[1] / 'art/actors/traveller'
PARTS = ART / 'pocket'
DIRECTIONS = ('right', 'down', 'left', 'up')
LAYER_Y = 19
LAYER_HEIGHT = 28
FRAME_COUNT = 5


def build(compiler):
    metadata = json.loads((ART / 'traveller.json').read_text())
    width, height = metadata['frameWidth'], metadata['frameHeight']
    with Image.open(ART / 'traveller.png') as image:
        actor = image.convert('RGBA')
    sources = {}
    with TemporaryDirectory() as tmp:
        for name in ('underlay', 'bag', 'arms'):
            output = Path(tmp) / f'{name}.png'
            subprocess.run([compiler, 'build', PARTS / f'{name}.pix', '-o', output, '--scale', '1'], check=True)
            with Image.open(output) as image:
                sources[name] = image.convert('RGBA')

    result = Image.new('RGBA', (width * FRAME_COUNT, height * len(DIRECTIONS)))
    for row, direction in enumerate(DIRECTIONS):
        index = metadata['clips'][f'idle-{direction}']['frames'][0]
        cols = actor.width // width
        x, y = index % cols * width, index // cols * height
        rest = actor.crop((x, y, x + width, y + height))
        source_row = {'right': 0, 'down': 1, 'left': 0, 'up': 2}[direction]

        def layer(name, frame):
            x = frame * width
            y = source_row * LAYER_HEIGHT
            image = sources[name].crop((x, y, x + width, y + LAYER_HEIGHT))
            return ImageOps.mirror(image) if direction == 'left' else image

        moving = ImageChops.lighter(layer('arms', 0).getchannel('A'), layer('bag', 0).getchannel('A'))
        body = rest.copy()
        body.paste((0, 0, 0, 0), (0, LAYER_Y), moving)
        body.alpha_composite(layer('underlay', 0), (0, LAYER_Y))
        for frame in range(FRAME_COUNT):
            pose = body.copy()
            pose.alpha_composite(layer('bag', frame), (0, LAYER_Y))
            pose.alpha_composite(layer('arms', frame), (0, LAYER_Y))
            if frame == 0 and pose.tobytes() != rest.tobytes():
                raise ValueError(f'{direction}: rest layers do not reconstruct the active idle pose')
            result.paste(pose, (frame * width, row * height))
    result.save(PARTS / 'pack.png')


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else 'pixel-dsl')
