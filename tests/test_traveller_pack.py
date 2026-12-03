import json
from pathlib import Path
import unittest

from PIL import Image


class TravellerPackTest(unittest.TestCase):
    def test_pack_keeps_the_approved_face_and_stance_in_all_directions(self):
        assets = Path(__file__).resolve().parents[1] / 'art/actors/traveller'
        meta = json.loads((assets / 'traveller.json').read_text())
        with Image.open(assets / 'traveller.png') as image:
            actor = image.convert('RGBA')
        with Image.open(assets / 'pocket/pack.png') as image:
            pack = image.convert('RGBA')
        w, h = meta['frameWidth'], meta['frameHeight']
        self.assertEqual(pack.size, (5*w, 4*h))
        for row, direction in enumerate(('right', 'down', 'left', 'up')):
            with self.subTest(direction=direction):
                index = meta['clips'][f'idle-{direction}']['frames'][0]
                x = index % (actor.width // w) * w
                y = index // (actor.width // w) * h
                rest = actor.crop((x, y, x+w, y+h))
                frames = [pack.crop((i*w, row*h, (i+1)*w, (row+1)*h)) for i in range(5)]
                self.assertEqual(frames[0].tobytes(), rest.tobytes())
                self.assertEqual(len({frame.tobytes() for frame in frames}), 5)
                # In profile the backpack crest shares the last rows of the jaw.
                jaw = {'right': (15, 19, w, 22), 'left': (0, 19, w-15, 22),
                       'down': (0, 19, w, 22), 'up': (0, 19, w, 22)}[direction]
                for frame in frames:
                    for box in ((0, 0, w, 19), jaw, (0, 47, w, h)):
                        self.assertEqual(frame.crop(box).tobytes(), rest.crop(box).tobytes())
