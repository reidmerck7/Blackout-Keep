import sys, bpy, numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
def load(path):
    im = bpy.data.images.load(path); im.colorspace_settings.name = "Non-Color"
    w, h = im.size; a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]
    return a
def save(arr, path, size, q=88):
    Image.fromarray(np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(path, quality=q)
for src, dst in [("castle_wall_slates", "brick"), ("medieval_blocks_02", "block"), ("medieval_blocks_05", "floor"), ("dirt", "dirt")]:
    Image.open(f"{SRC}/{src}_diff_2k.jpg").convert("RGB").save(f"{OUT}/{dst}-color.jpg", quality=86)
    n = load(f"{SRC}/{src}_nor_gl_2k.exr")[..., :3]
    save(n, f"{OUT}/{dst}-normal.jpg", 2048, 90)
    rp = f"{SRC}/{src}_rough_2k.jpg"
    try: r = np.asarray(Image.open(rp).convert("L"), np.float32) / 255
    except FileNotFoundError: r = load(f"{SRC}/{src}_rough_2k.exr")[..., 0]
    d = np.asarray(Image.open(f"{SRC}/{src}_disp_2k.png").convert("L"), np.float32) / 255
    blur = np.asarray(Image.fromarray((d * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(18)), np.float32) / 255
    ao = np.clip(1 - 2.2 * np.maximum(blur - d, 0), 0.35, 1)
    orm = np.dstack([ao, r, np.zeros_like(r)])
    save(orm, f"{OUT}/{dst}-orm.jpg", 1024, 88)
    print(dst, "ao mean", ao.mean().round(3), "rough", r.mean().round(3))
