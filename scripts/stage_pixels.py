"""Integer-grid tools for the original Seungsa sprites. Pillow, no external art."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math, json

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage01'
OUT.mkdir(exist_ok=True)
ink = '#100f20'

class Pen:
    def __init__(self, image, x=0, y=0):
        self.image, self.draw, self.x, self.y = image, ImageDraw.Draw(image), x, y

    def at(self, x, y):
        return Pen(self.image, round(self.x+x), round(self.y+y))

    def pts(self, a):
        return [(round(x+self.x), round(y+self.y)) for x, y in zip(a[::2], a[1::2])]

    def p(self, c, *a):
        self.draw.polygon(self.pts(a), c)

    def l(self, c, *a, w=1):
        self.draw.line(self.pts(a), c, width=w)

    def r(self, c, x, y, w, h):
        self.draw.rectangle(self.pts((x, y, x+w-1, y+h-1)), c)

    def link(self, start, end, corners, c):
        """Paint a tapered section specified in cross/longitudinal coordinates."""
        x, y = start
        dx, dy = end[0]-x, end[1]-y
        d = math.hypot(dx, dy) or 1
        self.draw.polygon([(round(self.x+x+dx*t+dy*k/d), round(self.y+y+dy*t-dx*k/d))
                           for k,t in zip(corners[::2], corners[1::2])], c)

def canvas(w,h):
    return Image.new('RGBA',(w,h))

def outline(im):
    mask = im.getchannel('A')
    border = ImageChops.lighter(mask.filter(ImageFilter.MaxFilter(3)),mask)
    bg = Image.new('RGBA',im.size,ink)
    bg.putalpha(border)
    bg.alpha_composite(im)
    return bg

def pack(name, images, cols):
    w,h = images[0].size
    sheet = canvas(w*cols,h*math.ceil(len(images)/cols))
    for i,im in enumerate(images):
        sheet.paste(im, (w*(i%cols),h*(i//cols)))
    sheet.save(OUT/(name+'.png'), optimize=True)
    return dict(src=name+'.png', cols=cols, w=w, h=h)
