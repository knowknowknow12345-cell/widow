"""Image tools for standing illustrations cut into a fixed head base and expression parts
(scripts/build_widow_standing.py). Nothing here draws a face: pixels come from the originals, holes are
filled from the colours around them, and only lines hidden under a removed eye or brow are joined up."""
import cv2
import numpy as np
from PIL import Image

SS = 4  # mask supersampling


def load(path):
    """RGBA as float: the figure and its soft edge only (faint noise outside removed, inside made opaque)."""
    from scipy import ndimage as nd
    a = np.array(Image.open(path).convert('RGBA')).astype(np.float64)
    al = a[..., 3]
    lab, n = nd.label(al > 128)
    size = nd.sum(al > 128, lab, range(1, n + 1))
    near = nd.binary_dilation(np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 200]), iterations=3)
    al = np.clip((al - 10) / (246 - 10), 0, 1) * 255
    al[~near] = 0
    a[..., 3] = al
    a[al == 0] = 0
    return a


def poly(shape, *polys):
    """Antialiased mask 0..1 of polygons in px coordinates."""
    out = np.zeros(shape[:2])
    for p in polys:
        p = np.float64(p)
        x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + 2, (shape[1], shape[0]))
        if x1 <= x0 or y1 <= y0:
            continue
        m = np.zeros(((y1 - y0) * SS, (x1 - x0) * SS), np.uint8)
        cv2.fillPoly(m, [np.int32(np.round((p - (x0, y0)) * SS))], 255)
        m = cv2.resize(m, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA) / 255
        out[y0:y1, x0:x1] = np.maximum(out[y0:y1, x0:x1], m)
    return out


def spline(pts, n=24):
    """Smooth curve through the points (Catmull-Rom)."""
    p = np.float64(pts)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    out = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
           for a, b, c, d in zip(q, q[1:], q[2:], q[3:])]
    return np.vstack(out + [p[-1:]])


def stroke(img, pts, widths, color, alpha=(1, 1)):
    """A line of the given widths and opacity (first..last point, linear) over img, antialiased."""
    c = spline(pts)
    k = np.linspace(0, 1, len(c))
    w = np.interp(k, np.linspace(0, 1, len(widths)), widths) / 2
    al = np.interp(k, np.linspace(0, 1, len(alpha)), alpha)
    t = np.gradient(c, axis=0)
    t /= np.hypot(*t.T)[:, None]
    nrm = np.c_[-t[:, 1], t[:, 0]]
    quads = np.float64([[c[i] + nrm[i] * w[i], c[i + 1] + nrm[i + 1] * w[i + 1], c[i + 1] - nrm[i + 1] * w[i + 1], c[i] - nrm[i] * w[i]]
                        for i in range(len(c) - 1)])
    x0, y0 = np.floor(quads.min((0, 1))).astype(int) - 2
    x1, y1 = np.ceil(quads.max((0, 1))).astype(int) + 3
    fine = np.zeros(((y1 - y0) * 8, (x1 - x0) * 8), np.uint8)
    for q, k in zip(quads, al):
        cv2.fillPoly(fine, [np.int32(np.round((q - (x0, y0)) * 128 - 8))], int(255 * k), cv2.LINE_8, 4)
    m = cv2.resize(fine, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)[..., None] / 255
    box = img[y0:y1, x0:x1]
    box[..., :3] = box[..., :3] * (1 - m) + np.float64(color) * m


def spread(rgb, known, sigmas=(4, 12, 40)):
    """Colour field that carries the known pixels smoothly into the unknown ones. Wide blurs run on a smaller copy."""
    h, w = known.shape
    src = np.dstack([rgb * known[..., None], known]).astype(np.float32)
    out = np.zeros(rgb.shape, np.float32)
    left = np.ones((h, w, 1), np.float32)
    for s in sigmas:
        q = max(1, int(s // 4))
        small = cv2.resize(src, (-(-w // q), -(-h // q)), interpolation=cv2.INTER_AREA) if q > 1 else src
        v = cv2.GaussianBlur(small, (0, 0), s / q)
        v = cv2.resize(v, (w, h), interpolation=cv2.INTER_LINEAR) if q > 1 else v
        k = v[..., -1:]
        f = v[..., :-1] / np.maximum(k, 1e-7)
        share = left * np.clip((k - 0.02) / 0.1, 0, 1) if s != sigmas[-1] else left
        out += f * share
        left = left - share
    return out.astype(np.float64)


def like(rgb, color, tol):
    return (np.abs(rgb - np.float64(color)).max(-1) < tol).astype(np.float64)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def shifted(img, M, size):
    """img seen in base coordinates; M maps base px -> img px. Whole-pixel moves keep every pixel as it is."""
    M = np.float64(M)
    h, w = size
    exact = np.allclose(M[:, :2], np.eye(2)) and np.allclose(M[:, 2], np.round(M[:, 2]))
    f = cv2.INTER_NEAREST if exact else cv2.INTER_CUBIC
    return np.clip(cv2.warpAffine(img, M, (w, h), flags=f | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT), 0, 255)


def part(C, B, mask, t0=7, t1=20, solid=True):
    """
    The layer that turns the base B into the picture C inside mask: transparent where they agree, opaque inside
    closed shapes, and at soft edges a true matte (line colour with partial alpha, so no skin rim is carried along).
    """
    from scipy import ndimage as nd
    d = np.abs(C - B).max(-1)
    w = smooth(d, t0, t1) * mask
    dark = ((B - C) / np.maximum(B, 1)).max(-1)
    light = ((C - B) / np.maximum(255 - B, 1)).max(-1)
    a = np.clip(np.maximum(dark, light), 1e-3, 1)
    if solid:
        body = nd.binary_fill_holes((d > 26) & (mask > 0.5))
        core = nd.binary_erosion(body, iterations=1)
        w = np.where(core, mask, w)
        a = np.where(core, 1, a)
    F = np.clip(B + (C - B) / a[..., None], 0, 255)
    out = np.dstack([F, a * w * 255])
    out[out[..., 3] < 1.5] = 0
    lab, n = nd.label(out[..., 3] > 0, np.ones((3, 3)))   # no lone specks
    small = np.flatnonzero(nd.sum(out[..., 3] > 0, lab, range(n + 1)) < 14)
    out[np.isin(lab, small[small > 0])] = 0
    return out


def over(B, P):
    a = P[..., 3:] / 255
    out = B.copy()
    out[..., :3] = B[..., :3] * (1 - a) + P[..., :3] * a
    return out


def crop(P, pad=2):
    ys, xs = np.nonzero(P[..., 3] > 0)
    if not len(xs):
        return None
    x0, y0, x1, y1 = max(0, xs.min() - pad), max(0, ys.min() - pad), xs.max() + 1 + pad, ys.max() + 1 + pad
    return int(x0), int(y0), P[y0:y1, x0:x1]


def u8(a):
    return np.clip(np.round(a), 0, 255).astype(np.uint8)
