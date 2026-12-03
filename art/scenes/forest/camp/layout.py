"""原生像素的延长段。返回值沿用林缘生成器的根点、覆盖图与图块约定。"""
import random
from PIL import Image, ImageFilter, ImageOps

WIDTH = 4080
START = 880
FOREST = 'deck/env/Dungeon/DungeonForest.decks.psd/'
SAND = 'deck/env/Greenberg/GreenbergTown.decks.psd/SandGround'


def copy_tree(g, template, x, y):
    name, art, (ox, oy), (tx, ty), radius = template
    root = (g.LEFT + x, g.TOP + y)
    return name, art, (root[0] + ox - tx, root[1] + oy - ty), root, radius


def object_at(g, name, x, y):
    """x 是轮廓中心，y 是最低落脚像素。保留树桩/横杆的原生拼距。"""
    art = g.deck(FOREST + name)[0]
    if name=='SignHost':
        post=g.deck(FOREST+'FenceWood.B')[0]
        art,_=g.merge([(post,((art.width-post.width)//2,art.height-11)),(art,(0,0))])
    root = (g.LEFT + x, g.TOP + y)
    return name, art, (root[0] - art.width // 2, root[1] - art.height + 1), root, 0


def road_props(g, original):
    rng = random.Random(7210)
    pine = [p for p in original if p[0].startswith('OB_Tree_GreenBlue') and 90 < p[1].height < 125]
    spruce = [p for p in original if p[0].startswith('OB_Tree_Green_') and 90 < p[1].height < 125]
    dry = [p for p in original if p[0].startswith('OB_Tree_DryYellow') and 90 < p[1].height < 125]
    arranged = []
    # 林带有密处、林窗和小片枯树。疏林间保留远、近两排的空间。
    stands = [
        (928, 1115, 38, 151, 9), (1168, 1380, 25, 106, 7), (1470, 1588, 47, 143, 6),
        (1745, 1972, 33, 152, 11), (2048, 2210, 50, 124, 7), (2310, 2485, 30, 143, 9),
        (2570, 2695, 18, 102, 5), (2848, 2985, 38, 114, 5), (3078, 3375, 40, 148, 12),
        (3535, 3685, 22, 124, 7), (3790, 4070, 35, 147, 12),
    ]
    for i, (left, right, far, near, count) in enumerate(stands):
        for depth_y in (far, near):
            count_in_row = (count+1)//2
            for j in range(count_in_row):
                x = round(left + (right-left)*j/max(1, count_in_row-1)) + rng.randint(-14,14)
                y = depth_y + rng.randint(-13,13)
                group = dry if i in (5,6,7) and rng.random()<.55 else rng.choice([spruce, pine, pine])
                arranged.append(copy_tree(g,rng.choice(group),x,y))
    for start,end,count in [(948,1140,4),(1305,1424,3),(1810,1970,5),(2190,2370,4),
                            (2450,2550,3),(2940,3060,4),(3340,3500,4),(3670,3800,3),(3900,4060,4)]:
        for i in range(count):
            x = round(start+(end-start)*i/max(1,count-1))+rng.randint(-15,15)
            arranged.append(copy_tree(g, rng.choice(pine if i%3 else spruce), x,rng.randint(366,403)))
    # Northern landmarks attach to the terrain; the clear opening at 2650–2950 is for the pack.
    placements = [('LogA',1066,184),('StoneB.C',1114,183),('SignBusStop',1405,172),
                  ('Barrel',1445,168),('StoneD.E',1857,135),('LogB',2046,176),
                  ('SignHost',2235,162),('StoneD.C',2488,177),('StoneA.D',2546,169),
                  ('StoneD.E',3013,141),('LogA',3197,167),('IronTower',3433,159),
                  ('Barrel',3453,158),('StoneD.B',3481,163),('LogC',3716,180),
                  ('LogB',1201,313),('StoneD.C',1510,310),('StoneC.C',1768,307),
                  ('StoneA.F',2076,324),('LogA',2285,334),('StoneD.E',2570,348),
                  ('StoneD.B',2937,307),('LogB',3235,328),('StoneA.F',3648,305),
                  ('Bush.A',1170,175),('Bush.B',1814,167),('Bush.B',2481,179),
                  ('Bush.A',3185,179),('Bush.B',3889,177)]
    arranged.extend(object_at(g,*p) for p in placements)
    # Two spans meet the same post as in HunterHut; cropped from their shared world coordinates.
    boards = g.deck(FOREST+'FenceWood.Span')[0]
    post = g.deck(FOREST+'FenceWood.B')[0]
    short = g.deck(FOREST+'FenceWood.Span_Break')[0]
    pieces = [(post,(0,2)),(boards,(9,5)),(post,(69,2)),(ImageOps.mirror(short),(78,6))]
    fence, _ = g.merge(pieces)
    root = (g.LEFT+1655, g.TOP+273)
    arranged.append(('FenceWood.HunterHut',fence,(root[0]-fence.width//2,root[1]-fence.height+1),root,0))
    return arranged


def ground_cover(g, ground, paths):
    rng = random.Random(31871)
    grass = ['GrassLi','GrassTexture1','GrassTexture2','GrassTexture3','Ground01.D','Ground01.H','Ground02.B','Ground02.G']
    # Lay foliage clusters with quiet spaces in between, using the same cutouts as Forest_01.
    for band in (0,1):
        x = START
        while x<WIDTH:
            span = rng.randint(58,146)
            center_y = rng.randint(12,157) if band==0 else rng.randint(297,385)
            for i in range(rng.randint(14,30)):
                im=g.deck(paths[rng.choice(grass)])[0]
                left=x+rng.randint(0,span); y=center_y+rng.randint(-28,28)
                if 2640<left<2950 and 154<y+im.height and y<207: continue
                if y+im.height<=201 or y>=264:ground.alpha_composite(im,(left,y))
            x += span+rng.randint(3,42)
    # Worn grass near the road edges gives them a local rhythm without altering their rows.
    for x in range(902,WIDTH-25,59):
        left=x+rng.randint(-16,16); north=rng.random()<.52
        if 2610<left<2930 and north:continue
        im=g.deck(paths[rng.choice(grass)])[0]
        y=(204-im.height-rng.randint(0,11)) if north else (260+rng.randint(0,13))
        ground.alpha_composite(im,(left,y))
    for x in range(906,WIDTH-30,138):
        offset=rng.choice([-8,0,22,32])
        patch=g.deck(SAND+'5')[0]
        ground.alpha_composite(patch,(x+rng.randint(-20,28),204+offset))
    for x in range(893,1220,12):
        im=g.deck(paths[rng.choice(['Pebble.A','Pebble.C','Pebble.E'])])[0]
        if x<993 or rng.random()<(1220-x)/360:ground.alpha_composite(im,(x,204+rng.randint(8,43)))


def surface_shadows(g, props, standard):
    """Bake ground-level contact for stones, logs and wooden posts under the same fixed sun."""
    from PIL import ImageChops
    mask = standard(props)
    shadow = Image.new('L',(g.W,g.H))
    for name, art, (left,top), (cx,cy), r in props:
        x,y=cx-g.LEFT,cy-g.TOP
        if x<START or art.getbbox() is None or name.startswith('OB_Tree'):continue
        left-=g.LEFT; top-=g.TOP
        # Cast each opaque row toward the lower right about its ground contact.
        for row in range(art.height):
            above=max(0,y-top-row)
            projected=art.getchannel('A').crop((0,row,art.width,row+1))
            px=left+round(.48*above);py=y+round(.49*above)
            shadow.paste(135,(px,py,px+art.width,py+1),projected)
    return ImageChops.lighter(mask,shadow.filter(ImageFilter.GaussianBlur(.85)))
