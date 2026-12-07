# Turns the Emerald Arch PNGs into the WebP files the site uses.
#   python3 process_ea.py <source dir> <output dir>
import sys, os
from collections import deque
from PIL import Image, ImageChops, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
def save(im, name, q=82):
    p = os.path.join(OUT, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6)
    print(f'{name}.webp {im.size[0]}x{im.size[1]} {os.path.getsize(p)//1024} KB')
def fit(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS) if im.width > w else im
def white_to_alpha(im):
    im = im.convert('RGBA'); r, g, b, a = im.split()
    low = ImageChops.darker(ImageChops.darker(r, g), b)
    alpha = low.point(lambda v: 0 if v > 246 else 255 if v < 200 else int((246 - v) / 46 * 255))
    im.putalpha(ImageChops.multiply(alpha, a)); return im
def trim(im):
    box = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(box) if box else im
src = lambda n: Image.open(os.path.join(SRC, n))

# backgrounds
save(fit(src('Emerald Ramadan Mosque Under Stars.png').convert('RGB'), 900), 'bg-tall', 78)
save(fit(src('Emerald Night Mosque Silhouette.png').convert('RGB'), 1600), 'bg-wide', 78)
# lantern and the spray of flowers: already cut out
save(fit(trim(src('Ornate Moroccan Golden Lantern.png').convert('RGBA')), 300), 'lantern')
save(fit(trim(src('Ivory Roses and Golden Foliage Garland.png').convert('RGBA')), 900), 'spray')

# the opening arch: white outside and inside → transparent; plus a mask of the inside (where the doors go)
arch = src('Antique Gold Moorish Arch with Roses.png').convert('RGB')
w, h = arch.size; px = arch.load()
inside = Image.new('L', (w, h), 0); mp = inside.load()
q = deque([(w // 2, h * 2 // 3)]); seen = set(q)
while q:
    x, y = q.popleft()
    if min(px[x, y]) < 236: continue
    mp[x, y] = 255
    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen:
            seen.add((nx, ny)); q.append((nx, ny))
# outside: the white reached from the picture's edges (the white flowers stay solid)
outside = Image.new('L', (w, h), 0); op = outside.load()
q = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]); seen = set(q)
while q:
    x, y = q.popleft()
    if min(px[x, y]) < 236: continue
    op[x, y] = 255
    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen:
            seen.add((nx, ny)); q.append((nx, ny))
# small pockets of pure white shut in between the flowers and the arch
import numpy as np
from scipy import ndimage
arr = np.asarray(arch)
pure = arr.min(axis=2) >= 247
lab, n = ndimage.label(pure)
sizes = ndimage.sum(pure, lab, range(1, n + 1))
pockets = np.isin(lab, [i + 1 for i, sz in enumerate(sizes) if sz >= 250])
outside = ImageChops.lighter(outside, Image.fromarray((pockets * 255).astype('uint8')))
# clear where the white was reached (a little past it, with soft edges); everything else stays solid
clear = ImageChops.lighter(outside, inside).filter(ImageFilter.MaxFilter(5))
soft = white_to_alpha(arch).getchannel('A')
cut = arch.convert('RGBA')
cut.putalpha(ImageChops.lighter(soft, ImageChops.invert(clear)))
box = cut.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
cut, inside = cut.crop(box), inside.crop(box)
ib = inside.getbbox()
print('arch box', cut.size, 'inside', ib, [round(v / s * 100, 2) for v, s in zip(ib, (cut.width, cut.height) * 2)])
save(fit(cut, 700), 'arch', 80)
# the inside, grown a few pixels so the doors tuck under the frame's edge
from PIL import ImageFilter
m = fit(inside.filter(ImageFilter.MaxFilter(9)), 400)
mask = Image.new('RGBA', m.size, (0, 0, 0, 0)); mask.putalpha(m)
mask.save(os.path.join(OUT, 'arch-inside.png'), optimize=True); print('arch-inside.png', m.size, os.path.getsize(os.path.join(OUT, 'arch-inside.png')) // 1024, 'KB')

# the card, in three pieces: the arched top, a middle that repeats down the page, and the foot
card = src('Ornate Emerald Arabesque Wedding Arch.png').convert('RGB')
TOP, FOOT = 720, 1376
save(fit(card.crop((0, 0, 1024, TOP)), 900), 'card-top', 80)
save(fit(card.crop((0, TOP, 1024, FOOT)), 900), 'card-mid', 80)
save(fit(card.crop((0, FOOT, 1024, card.height)), 900), 'card-foot', 80)
