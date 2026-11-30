# Draws home-screen icons in the house style: flat square background, one simple light shape.
# python3 tools/icon.py [outdir]   (the house style of Gluminou/app-common tools/icons.py)   writes icon-512.png, icon-192.png, icon-180.png
import sys
from PIL import Image, ImageDraw

S = 2048  # drawn large, then scaled down for clean edges
def rr(d, box, r, fill=None, outline=None, width=0):
    d.rounded_rectangle([int(v) for v in box], radius=int(r), fill=fill, outline=outline, width=int(width))

def chinese(d):  # speech bubble with the four tone marks
    W = '#FFFFFF'; R = '#B8322A'
    rr(d, (330, 420, 1718, 1420), 220, fill=W)
    d.polygon([(620, 1380), (560, 1700), (900, 1400)], fill=W)
    w = 100
    marks = [[(430, 920), (630, 920)], [(760, 1040), (940, 800)], [(1070, 840), (1170, 1040), (1270, 840)], [(1400, 800), (1580, 1040)]]
    for m in marks:
        d.line(m, fill=R, width=w, joint='curve')
        for p in m:
            d.ellipse((p[0]-w/2, p[1]-w/2, p[0]+w/2, p[1]+w/2), fill=R)
    return R

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    bg = chinese(ImageDraw.Draw(Image.new('RGB', (1, 1))))
    im = Image.new('RGB', (S, S), bg); chinese(ImageDraw.Draw(im))
    for n in (512, 192, 180):
        im.resize((n, n), Image.LANCZOS).save(f'{out}/icon-{n}.png', optimize=True)
