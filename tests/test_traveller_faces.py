import json
from pathlib import Path
import unittest

from PIL import Image, ImageOps

ACTOR = Path(__file__).resolve().parents[1] / 'art/actors/traveller'


def upper_face(frame):
    # Register by the first row of hair, allowing the authored gait to bob.
    top = frame.getbbox()[1]
    left = frame.crop((0, top, frame.width, top + 1)).getbbox()[0]
    return frame.crop((left - 13, top, left + 15, top + 17))


class TravellerFaceTest(unittest.TestCase):
    def test_all_visible_exploration_and_story_faces(self):
        meta = json.loads((ACTOR / 'traveller.json').read_text())
        w, h = meta['frameWidth'], meta['frameHeight']
        with Image.open(ACTOR / 'traveller.png') as image:
            hero = image.convert('RGBA')

        def movement_frame(index):
            columns = hero.width // w
            x, y = index % columns * w, index // columns * h
            return hero.crop((x, y, x + w, y + h))

        for name, clip in meta['clips'].items():
            direction = name.split('-')[1]
            rest = movement_frame(meta['clips']['idle-' + direction]['frames'][0])
            for index in clip['frames']:
                with self.subTest(clip=name, frame=index):
                    self.assertEqual(upper_face(rest).tobytes(), upper_face(movement_frame(index)).tobytes())

        # Compare the forehead, eyes and nose against actual gameplay idle pixels.
        # Lower cheeks may legitimately be hidden by the wiping hand.
        rest = movement_frame(meta['clips']['idle-right']['frames'][0])
        rig = json.loads((ACTOR / 'story/poses.json').read_text())
        eyelids = {(23, 11), (24, 11), (25, 11), (23, 12), (24, 12)}
        for name, clip in rig['clips'].items():
            for side in (('right', 'left') if clip['bike'] else ('right',)):
                key = name + ('-right' if clip['bike'] and side == 'right' else '')
                with Image.open(ACTOR / 'story' / f'{key}.png') as sheet:
                    self.assertEqual(sheet.size, (96 * len(clip['frames']), 80))
                    for i, pose in enumerate(clip['frames']):
                        frame = sheet.crop((96*i, 0, 96*(i+1), 80))
                        if side == 'left':
                            frame = ImageOps.mirror(frame)
                        nx, ny = pose['neck']
                        with self.subTest(clip=key, frame=i):
                            for y in range(16):
                                for x in range(w):
                                    color = rest.getpixel((x, y))
                                    if color[3] and not (pose['closed'] and (x, y) in eyelids):
                                        self.assertEqual(frame.getpixel((nx-21+x, ny-21+y)), color)
