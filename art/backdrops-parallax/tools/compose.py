# Preview: the game view (640x240) at world scroll X, layers tiled at their rates; and a 2x-tiled seam check.
import sys, numpy as np
from PIL import Image
RATE = {'sky': .05, 'far': .25, 'mid': .55, 'ground': 1.0}
Y = {'sky': 0, 'far': 0, 'mid': 0, 'ground': 150}
def view(area_dir, area, X):
    out = Image.new('RGBA', (640, 240), (0, 0, 0, 255))
    for L in ['sky', 'far', 'mid', 'ground']:
        im = Image.open(f'{area_dir}/{area}_{L}.png'); w = im.width
        off = int(X * RATE[L]) % w
        strip = Image.new('RGBA', (640 + w, im.height))
        for k in range(0, 640 + w, w): strip.paste(im, (k, 0))
        out.alpha_composite(strip.crop((off, 0, off + 640, im.height)), (0, Y[L]))
    return out
if __name__ == '__main__':
    d, area, out = sys.argv[1:4]
    vs = [view(d, area, X) for X in (0, 700, 1900)]
    sheet = Image.new('RGBA', (640, 240 * 3 + 8))
    for i, v in enumerate(vs): sheet.paste(v, (0, i * 244))
    sheet.resize((1280, sheet.height * 2), Image.NEAREST).save(out)
