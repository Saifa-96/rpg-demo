"""Build the road cast at native scale from the read-only Eastward art reference."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[2]
REF = ROOT / '.local-references/eastward/资源/anim/npc'
DOG_ORIGIN = (32, 36)
NEAREST = Image.Resampling.NEAREST
manifest = {}


def frame(actor, number):
    folder = REF / (actor + '.msprite')
    catalog = json.loads((folder / '动作表.json').read_text())
    data = catalog['frames'][str(number)]
    return Image.open(folder / data['layers']['0']).convert('RGBA'), tuple(data['origin'])


def dog_cell(number):
    im, (dx, dy) = frame('DogJohn', number)
    cell = Image.new('RGBA', (64, 48))
    cell.alpha_composite(im, (32 + dx, 36 + dy))
    return cell


def recolor(im, pairs):
    out = im.copy()
    out.putdata([pairs.get(c[:3], c[:3]) + (c[3],) for c in im.getdata()])
    return out


def export(key, frames, origin, fps, source):
    w, h = frames[0].size
    strip = Image.new('RGBA', (w * len(frames), h))
    for n, im in enumerate(frames):
        assert im.size == (w, h)
        strip.alpha_composite(im, (w*n, 0))
    strip.save(OUT / (key + '.png'))
    manifest[key] = dict(frameWidth=w, frameHeight=h, frames=len(frames), origin=origin,
                         frameRate=fps, source=source)


def walking(index):
    # Hold the body level while front and rear pairs exchange planted feet.
    im, (dx, dy) = frame('DogJohn', 8194)
    src = im.copy()
    for y in range(17, 23):
        for x in range(19, 39):
            im.putpixel((x, y), (0, 0, 0, 0))
    far, near = [(0,0),(-1,1),(-2,2),(0,0),(1,-1),(2,-2)][index]
    for left,right,swing in [(19,23,far),(28,33,near),(23,28,near),(33,38,far)]:
        for y in range(17,23):
            offset = round(swing*(y-16)/6)
            for x in range(left,right):
                pixel = src.getpixel((x,y))
                if pixel[3]:
                    im.putpixel((x+offset, y), pixel)
    cell = Image.new('RGBA',(64,48))
    cell.alpha_composite(im,(32+dx,36+dy))
    return cell


DOG_COATS = {
    'dog-feed': {},
    'stray-feed-umber': {(249,233,165):(181,139,88), (173,148,78):(119,91,65),
        (211,109,69):(139,97,62), (145,83,53):(116,80,54), (213,60,58):(124,91,60)},
    'stray-feed-slate': {(249,233,165):(150,157,148), (173,148,78):(98,109,106),
        (211,109,69):(103,111,106), (145,83,53):(86,92,88), (213,60,58):(104,111,106),
        (91,55,17):(66,67,60)}
}


def feeding(angle, coat, wild):
    im, (dx,dy) = frame('DogJohn',8194)
    # The cheek, ears and nose all turn about the nape. Feet and pelvis stay planted.
    head,legs = Image.new('RGBA', im.size), im.copy()
    for y, edge in enumerate([20,20,20,21,21,21,22,23,23,24,24,23,23,22,21,19,15]):
        for x in range(edge):
            head.putpixel((x,y), im.getpixel((x,y)))
            legs.putpixel((x,y), (0,0,0,0))
    cell = Image.new('RGBA',(64,48))
    point = (32+dx,36+dy)
    cell.alpha_composite(legs,point)
    d=ImageDraw.Draw(cell)
    x,y=point
    d.polygon([(x+18,y+15),(x+20,y+10),(x+24,y+8),(x+28,y+11),
               (x+25,y+17),(x+22,y+17)],fill=(173,148,78))
    layer=Image.new('RGBA',cell.size)
    layer.alpha_composite(head,point)
    cell.alpha_composite(layer.rotate(angle,resample=NEAREST,center=(x+23,y+12)))
    if wild:
        # Break up the two dogs' coats at the back, kept clear of the face and paws.
        d=ImageDraw.Draw(cell)
        patches = [(25,12),(29,12),(30,13),(33,13),(36,15),(35,16)] if wild==1 else [(28,14),(30,14),(33,15),(33,16)]
        for xx,yy in patches:
            if cell.getpixel((x+xx,y+yy))[:3]==(249,233,165):
                d.line([(x+xx,y+yy),(x+xx+1,y+yy)], fill=(173,148,78))
    return recolor(cell,coat)


def body():
    im,_=frame('npc_john',8993)
    # Use a still reclining pose; lower the visible near sleeve and extend the hand.
    im=recolor(im,{(245,85,54):(87,109,114),(247,148,82):(124,143,139),
                   (146,91,34):(66,79,79),(132,156,70):(133,122,90),
                   (96,122,89):(99,99,77),(89,111,122):(84,88,101)})
    cell=Image.new('RGBA',(80,48))
    x,y=11,8
    cell.alpha_composite(im,(x,y))
    d=ImageDraw.Draw(cell)
    def poly(pts,color):
        d.polygon([(x+i,y+j) for i,j in pts], fill=color)
    poly([(25,21),(31,20),(34,22),(32,26),(30,28),(28,30),(25,33),
          (21,33),(19,32),(20,30),(22,28),(24,26)],(40,25,19))
    poly([(25,21),(31,21),(32,23),(29,27),(26,29),(23,27)],(87,109,114))
    poly([(26,21),(30,21),(29,23),(26,26),(25,25)],(124,143,139))
    poly([(23,27),(26,29),(25,30),(22,29)],(66,79,79))
    poly([(22,29),(25,30),(23,32),(20,32),(20,31)],(209,107,70))
    poly([(22,29),(24,30),(22,31),(20,31)],(250,213,137))
    return cell


def native_clip(actor, action, cell_size, anchor):
    catalog = json.loads((REF / (actor + '.msprite') / '动作表.json').read_text())
    sequence = next(row['seq'] for row in catalog['actions'].values() if row['name'] == action)
    cells = []
    for number, *_ in sequence:
        image, (dx, dy) = frame(actor, number)
        cell = Image.new('RGBA', cell_size)
        cell.alpha_composite(image, (anchor[0] + dx, anchor[1] + dy))
        cells.append(cell)
    return cells


for key, action in [('dog-rest', 'z:sleeping'), ('dog-up', 'all:idle')]:
    export(key, native_clip('DogJohn', action, (64, 48), DOG_ORIGIN), DOG_ORIGIN, 5, 'DogJohn.msprite ' + action)
export('sparrow', native_clip('Sparrow', 'all:fly', (48, 48), (24, 24)), (24, 24), 16, 'Sparrow.msprite all:fly')
export('dog-walk-left',[walking(i) for i in range(6)],DOG_ORIGIN,6,
       'DogJohn.msprite #8194，上半身原色，短步足端逐帧调整')
export('dog-run-right',[ImageOps.mirror(dog_cell(i)) for i in range(8204,8210)],DOG_ORIGIN,1000/86,
       'DogJohn.msprite all:run，8204–8209，原作每帧86ms，以画布中心水平镜像')
for variation,(name,coat) in enumerate(DOG_COATS.items()):
    angles = [(39,45,49,43),(46,50,43,37),(34,41,47,40)][variation]
    export(name,[feeding(a,coat,variation) for a in angles],DOG_ORIGIN,5,
           'DogJohn.msprite #8194，原脚位固定，低头动作、毛色与背斑按本分镜适配')
export('roadside-body',[body()],(40,36),0,
       'npc_john.msprite E:recline #8993，横卧轮廓，衣色、近侧下垂袖口和手作本场适配')
(OUT/'clips-source.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
