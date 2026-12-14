# Turn one render (W = LW + 64) into a seamless layer PNG: crop rows, dithered seam cross-fade, alpha from depth.
import sys, numpy as np
from PIL import Image
ROWS = {'sky': (0, 150), 'far': (0, 150), 'mid': (0, 170), 'ground': (150, 240)}
LWS = {'sky': 640, 'far': 960, 'mid': 1280, 'ground': 640}
B = 64
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16

def split(final, depth, layer, out):
    rgb = np.array(Image.open(final).convert('RGB'))
    dep = np.array(Image.open(depth).convert('L'))
    a = np.full(dep.shape, 255, np.uint8) if layer == 'sky' else np.where(dep > 0, 255, 0).astype(np.uint8)
    img = np.dstack([rgb, a])
    y0, y1 = ROWS[layer]; lw = LWS[layer]
    img = img[y0:y1]
    res = img[:, :lw].copy()
    h = res.shape[0]
    th = np.tile(BAYER, (h // 4 + 1, B // 4))[:h, :B]
    t = (np.arange(B) + 0.5) / B                       # 0 at x=0 → take the wrapped copy (px lw + x)
    pick = th[:, :] > t[None, :]                         # True → wrapped copy
    # every plate is painted periodic in main.js (wrapPlate): no cross-fade needed
    Image.fromarray(res, 'RGBA').save(out)
    return res

if __name__ == '__main__':
    split(*sys.argv[1:5])
