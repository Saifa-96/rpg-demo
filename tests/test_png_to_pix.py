"""Run with python3 -m unittest discover -s tests (requires Pillow)."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from PIL import Image

from tools.png_to_pix import convert


class PngToPixTest(unittest.TestCase):
    def test_palette_transparency_and_rerunning_after_an_edit(self):
        with TemporaryDirectory() as folder:
            png = Path(folder) / 'indexed.png'
            pix = png.with_suffix('.pix')
            image = Image.new('P', (4, 1))
            image.putpalette([0, 0, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90] + [0] * 756)
            image.putdata([0, 1, 2, 3])
            image.save(png, transparency=bytes([0, 0, 128, 255]))

            convert(png, pix)
            converted = pix.read_text()
            self.assertIn('c0 #0a141e00', converted)
            self.assertIn('c1 #28323c80', converted)
            self.assertIn('c2 #46505a', converted)
            self.assertIn('  . c0 c1 c2\n', converted)
            convert(png, pix)

            pix.write_text('// edited palette')
            with self.assertRaises(FileExistsError):
                convert(png, pix)
            self.assertEqual(pix.read_text(), '// edited palette')
            convert(png, pix, force=True)
            self.assertEqual(pix.read_text(), converted)
