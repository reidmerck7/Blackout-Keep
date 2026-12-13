"""Slim the officer's chest and torso in place (0.45.0).
Moves bind-pose vertex positions only: same bones, weights, UVs and inverse binds, so every animation still
applies. Run: python3 -I chest_slim.py <src.glb> <dst.glb>
Field (glb space, +Z = front, +Y up, X = side):
  depth: verts in front of Z_PIVOT are pulled back by SZ (the barrel chest), the back plate barely moves (SZ_BACK)
  width: |x| scaled by SX toward the centre line
  both fade in with height (smoothstep Y0..Y1 in, Y2..Y3 out) and fade out by the vertex's arm/hand/finger weight
  (clavicle/upper_arm/... ), so shoulders, arms, hands, grips and cape anchors stay where they were.
"""
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hands'))
from glb_io import GLB

SZ, SZ_BACK, Z_PIVOT = 0.74, 0.92, 0.0
SX = 0.87
# 0.45.1 V taper: width and depth vary with height. Waist (<= TAPER[0]) gets SX_WAIST / SZ_WAIST, upper chest
# (>= TAPER[1]) SX_CHEST / SZ_CHEST, smoothstep between, so the chest stays broad and the waist narrows.
SX_WAIST, SX_CHEST = 0.84, 0.97
SZ_WAIST, SZ_CHEST = 0.72, 0.80
TAPER = (1.10, 1.34)
SMOOTH = 40
Y0, Y1, Y2, Y3 = 0.88, 1.00, 1.42, 1.56
ARM = ('clavicle', 'upper_arm', 'forearm', 'hand', 'fingers', 'thumb', 'index', 'middle', 'ring', 'pinky')

def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def main(src, dst):
    g = GLB(src); j = g.j; p = j['meshes'][0]['primitives'][0]; a = p['attributes']
    names = [j['nodes'][i]['name'] for i in j['skins'][0]['joints']]
    isarm = np.array([n.split('.')[0].rstrip('123') in ARM for n in names])
    P = g.acc(a['POSITION']); N = g.acc(a['NORMAL']); J = g.acc(a['JOINTS_0']); W = g.acc(a['WEIGHTS_0'])
    armw = (isarm[J] * W).sum(1) / np.maximum(W.sum(1), 1e-6)
    f = sm(Y0, Y1, P[:, 1]) * (1 - sm(Y2, Y3, P[:, 1])) * (1 - np.clip(armw, 0, 1))
    # Smooth the field over the mesh so the torso/arm seam ramps over several rings of faces instead of one
    # stretched edge; verts that belong mostly to the arm stay pinned at 0. Verts sharing a position (UV seams)
    # are welded first so the two sides of a seam move together.
    key = np.unique(np.round(P / 1e-5).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    I = key[g.acc(p['indices']).reshape(-1, 3)]; n = key.max() + 1
    E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
    deg = np.bincount(E[:, 0], minlength=n).astype(float)
    fw = np.bincount(key, f, n) / np.bincount(key, minlength=n)
    pin = np.bincount(key, armw > 0.5, n) > 0
    for _ in range(SMOOTH):
        fw = 0.5 * fw + 0.5 * np.bincount(E[:, 0], fw[E[:, 1]], n) / np.maximum(deg, 1); fw[pin] = 0
    f = fw[key]
    t = sm(TAPER[0], TAPER[1], P[:, 1])
    sxt = SX_WAIST + (SX_CHEST - SX_WAIST) * t; szt = SZ_WAIST + (SZ_CHEST - SZ_WAIST) * t
    sz = np.where(P[:, 2] > Z_PIVOT, szt, SZ_BACK); sz = 1 + (sz - 1) * f
    sx = 1 + (sxt - 1) * f
    Q = P.copy(); Q[:, 0] *= sx; Q[:, 2] = Z_PIVOT + (P[:, 2] - Z_PIVOT) * sz
    M = N.copy(); M[:, 0] /= sx; M[:, 2] /= sz; M /= np.linalg.norm(M, axis=1, keepdims=True)
    g.write_acc(a['POSITION'], Q.astype(np.float32)); g.write_acc(a['NORMAL'], M.astype(np.float32))
    acc = j['accessors'][a['POSITION']]; acc['min'] = Q.min(0).tolist(); acc['max'] = Q.max(0).tolist()
    g.save(dst)
    moved = np.linalg.norm(Q - P, axis=1)
    print(f'moved {int((moved > 1e-4).sum())} verts, max {moved.max()*100:.1f} cm')
    for y in (1.0, 1.1, 1.2, 1.3, 1.4):
        s = (abs(P[:, 1] - y) < 0.02) & (armw < 0.05)
        print(f'y{y}: front z {P[s,2].max():.3f}->{Q[s,2].max():.3f}  back {P[s,2].min():.3f}->{Q[s,2].min():.3f}  '
              f'half-width {abs(P[s,0]).max():.3f}->{abs(Q[s,0]).max():.3f}')

if __name__ == '__main__':
    main(*sys.argv[1:])
