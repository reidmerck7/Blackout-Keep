"""Decal atlas, 2x2 cells of 512: 0 crack, 1 damp stain, 2 old blood/rust stain, 3 scorch/soot. RGBA: RGB colour, A coverage."""
import sys, numpy as np, random
from PIL import Image, ImageDraw, ImageFilter
random.seed(3); np.random.seed(3); S = 512
def noise(s, scale):
    n = np.zeros((s, s))
    for o in range(5):
        k = max(2, int(scale * 2 ** o)); g = np.random.rand(k, k)
        n += np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((s, s), Image.BICUBIC), float) / 255 / 2 ** o
    return n / n.max()
def radial(s):
    y, x = np.mgrid[0:s, 0:s] / (s - 1) * 2 - 1; return np.sqrt(x * x + y * y)
def crack():
    im = Image.new("L", (S, S), 0); d = ImageDraw.Draw(im)
    def branch(x, y, a, w, n):
        for _ in range(n):
            a += random.uniform(-0.5, 0.5); l = random.uniform(8, 22)
            nx, ny = x + l * np.cos(a), y + l * np.sin(a); d.line([x, y, nx, ny], fill=255, width=max(1, int(w))); x, y = nx, ny; w *= 0.93
            if random.random() < 0.16 and w > 1.2: branch(x, y, a + random.choice([-1, 1]) * random.uniform(0.6, 1.2), w * 0.7, n // 2)
            if not (10 < x < S - 10 and 10 < y < S - 10): break
    branch(S / 2, 20, np.pi / 2, 6, 34)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.8)), float) / 255
    halo = np.asarray(im.filter(ImageFilter.GaussianBlur(7)), float) / 255 * 0.35
    alpha = np.clip(a + halo, 0, 1); rgb = np.full((S, S, 3), 0.03)
    return rgb, alpha
def stain(col, edge, scale):
    r = radial(S); n = noise(S, scale)
    base = np.clip((1 - r) * 1.4 + (n - 0.5) * 1.1 - 0.15, 0, 1)
    ring = np.exp(-((base - 0.12) ** 2) / 0.003) * edge
    alpha = np.clip(base ** 0.8 * 0.7 + ring * 0.5, 0, 1) * np.clip((1 - r) / 0.35, 0, 1)
    rgb = np.ones((S, S, 3)) * np.array(col) * (0.7 + 0.6 * n[..., None])
    return rgb, alpha
cells = [crack(), stain((0.05, 0.06, 0.05), 1.0, 4), stain((0.16, 0.035, 0.02), 0.6, 6), stain((0.02, 0.02, 0.02), 0.2, 3)]
out = np.zeros((2 * S, 2 * S, 4))
for i, (rgb, a) in enumerate(cells):
    y, x = (i // 2) * S, (i % 2) * S; out[y:y + S, x:x + S, :3] = rgb; out[y:y + S, x:x + S, 3] = a
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), "RGBA").save(sys.argv[1], optimize=True)
