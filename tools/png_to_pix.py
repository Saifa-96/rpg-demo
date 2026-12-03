"""Convert 8-bit PNG pixels to editable Pixel-DSL grids using Pillow.

    python3 tools/png_to_pix.py sprite.png sprite.pix
    python3 tools/png_to_pix.py source_frames/ pix_frames/
    pixel-dsl build sprite.pix -o roundtrip.png --scale 1
"""

import argparse
import filecmp
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile

from PIL import Image


def convert(source: Path, target: Path, force: bool = False) -> None:
    """Write one PIX. Keep RGBA values, including RGB underneath zero alpha."""
    with source.open('rb') as stream:
        header = stream.read(25)
        if header[:8] != b'\x89PNG\r\n\x1a\n' or len(header) < 25:
            raise ValueError(f'{source}: expected a PNG')
        if header[24] == 16:
            raise ValueError(f'{source}: Pixel-DSL supports 8-bit channels, input is 16-bit')
        stream.seek(0)
        with Image.open(stream) as original:
            if getattr(original, 'n_frames', 1) != 1:
                raise ValueError(f'{source}: export animated PNG frames individually')
            image = original.convert('RGBA')

    counts = sorted(image.getcolors(image.width * image.height), key=lambda item: (-item[0], item[1]))
    transparent = (0, 0, 0, 0)
    names = {transparent: '.'}
    palette = []
    for _, color in counts:
        if color == transparent:
            continue
        code = bytes(color[:3] if color[3] == 255 else color).hex()
        alias = 'c' + str(len(palette))
        names[color] = alias
        palette.append(f'  rgba_{code} {alias} #{code}\n')

    target.parent.mkdir(parents=True, exist_ok=True)
    name = 'img_' + re.sub(r'[^a-zA-Z0-9_]', '_', source.stem)
    out = NamedTemporaryFile('w', encoding='utf-8', dir=target.parent, delete=False)
    tmp = Path(out.name)
    try:
        with out:
            out.write('palette colors {\n')
            out.writelines(palette or ['  clear c0 #00000000\n'])
            out.write(f'}}\n\nsprite {name} {image.width}x{image.height} palette=colors {{\n')
            for y in range(image.height):
                row = image.crop((0, y, image.width, y + 1))
                out.write('  ' + ' '.join(names[pixel] for pixel in row.getdata()) + '\n')
            out.write('}\n')
        if force:
            tmp.replace(target)
        else:
            try:
                os.link(tmp, target)
            except FileExistsError:
                if not filecmp.cmp(tmp, target, shallow=False):
                    raise FileExistsError(f'{target}: already exists with different content (use --force to replace)')
    finally:
        tmp.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path)
    parser.add_argument('--force', action='store_true', help='replace existing edited PIX files')
    args = parser.parse_args()
    try:
        if args.source.is_dir():
            images = sorted(p for p in args.source.rglob('*') if p.is_file() and p.suffix.lower() == '.png')
            if not images:
                raise ValueError(f'{args.source}: no PNG files')
            for image in images:
                convert(image, args.target / image.relative_to(args.source).with_suffix('.pix'), args.force)
            print(f'{len(images)} PNG → {args.target}')
        else:
            if args.target.suffix.lower() != '.pix':
                raise ValueError('single-file output must end in .pix')
            convert(args.source, args.target, args.force)
            print(args.target)
    except (OSError, ValueError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
