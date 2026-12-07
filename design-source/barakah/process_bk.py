# Turns the Barakah PNGs into the WebP files the site uses.
#   python3 process_bk.py <source dir> <output dir>
# (There is no seal picture yet: the seal drawn in code-made seal.webp stays until one is added
#  as seal.png in the source folder.)
import sys, os
from PIL import Image, ImageChops
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
def save(im, name, q=80):
    p = os.path.join(OUT, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6)
    print(f'{name}.webp {im.size[0]}x{im.size[1]} {os.path.getsize(p)//1024} KB')
def fit(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS) if im.width > w else im
def white_to_alpha(im):
    im = im.convert('RGBA'); r, g, b, a = im.split()
    low = ImageChops.darker(ImageChops.darker(r, g), b)
    alpha = low.point(lambda v: 0 if v > 246 else 255 if v < 200 else int((246 - v) / 46 * 255))
    im.putalpha(ImageChops.multiply(alpha, a)); return im
def cutout(im):
    # only the white reached from the edges becomes transparent, so the white flowers stay solid
    import numpy as np
    from scipy import ndimage
    rgb = im.convert('RGB'); arr = np.asarray(rgb)
    white = arr.min(axis=2) >= 238
    lab, _ = ndimage.label(white)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    sizes = ndimage.sum(white, lab, range(1, lab.max() + 1))
    big = {i + 1 for i, s in enumerate(sizes) if s >= 400 and arr[lab == i + 1].min() >= 246}
    clear = np.isin(lab, list(edge | big))
    clear = ndimage.binary_dilation(clear, iterations=2)
    soft = np.asarray(white_to_alpha(rgb).getchannel('A'))
    alpha = np.where(clear, soft, 255).astype('uint8')
    out = rgb.convert('RGBA'); out.putalpha(Image.fromarray(alpha))
    box = out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return out.crop(box) if box else out
src = lambda n: Image.open(os.path.join(SRC, n))

# backgrounds: the wide picture as it is; the tall one is cut from the middle of the other
save(fit(src('Ivory Gold Geometric Glow Background.png').convert('RGB'), 1600), 'bg-wide', 78)
tall = src('Elegant Ivory Gold Geometric Bokeh.png').convert('RGB')
w = round(tall.height * 9 / 16); x = (tall.width - w) // 2
save(tall.crop((x, 0, x + w, tall.height)).resize((900, 1600), Image.LANCZOS), 'bg-tall', 78)
# flowers
save(fit(cutout(src('Ivory Roses and Golden Jasmine Corner Arrangement.png')), 600), 'roses', 82)
save(fit(cutout(src('Symmetrical Ivory and Gold Floral Arrangement.png')), 900), 'garland', 82)
if os.path.exists(os.path.join(SRC, 'seal.png')):
    save(fit(cutout(src('seal.png')), 300), 'seal', 82)
# the card, in three pieces: the arched top, a middle that repeats down the page, and the foot
card = src('Ivory Gold Arabesque Wedding Invitation.png').convert('RGB')
TOP, FOOT = 680, 1340
save(fit(card.crop((0, 0, 1024, TOP)), 900), 'card-top')
save(fit(card.crop((0, TOP, 1024, FOOT)), 900), 'card-mid')
save(fit(card.crop((0, FOOT, 1024, card.height)), 900), 'card-foot')
