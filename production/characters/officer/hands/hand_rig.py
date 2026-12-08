"""Officer finger bones (build 0.19.0): patch assets/characters/officer.glb in place.

The Rodin rig had one `fingers` bone (all four as a mitten) and one `thumb` bone per hand. This adds three
bones per finger (index/middle/ring/pinky 1-3) and three for the thumb (thumb1 = metacarpal, 2, 3), all
children of `hand`, measured from the mesh, and re-weights only the hand vertices. Body, textures and every
other weight are untouched. The old `fingers`/`thumb` bones stay in the skeleton with no weight.

Each new bone's frame: +Y along the bone, +Z toward the palm (the way it flexes), X = Y x Z. So a positive
turn about the bone's own X curls it into the palm, and a turn about Z spreads it.

Measuring: the four fingers are separate geometry below y=CUT (glb, A-pose rest); each finger's centreline
is the chain of centroids of slices across its main axis, from where it leaves the palm to the tip. The
knuckle (MCP) sits MCP_BACK above that, along the hand; phalanx lengths split the finger 0.45 / 0.30 / 0.25.
The thumb is separate below y=THUMB_CUT; its metacarpal runs from the old thumb bone's head.

Usage: python3 -I hand_rig.py in.glb out.glb [report.json]
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import networkx as nx
from glb_io import GLB, worlds
from scipy.spatial.transform import Rotation as R

CUT, THUMB_CUT, MCP_BACK = 0.866, 0.925, 0.03
PHAL = (0.45, 0.30, 0.25)
FINGERS = ['index', 'middle', 'ring', 'pinky']
BLEND = 0.007  # half-width of the weight blend across a joint (m)


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def main(src, dst, report=None):
    g = GLB(src); j = g.j
    prim = j['meshes'][0]['primitives'][0]
    P = g.acc(prim['attributes']['POSITION']).astype(float)
    F = g.acc(prim['indices']).reshape(-1, 3)
    JN = g.acc(prim['attributes']['JOINTS_0']).astype(int)
    WT = g.acc(prim['attributes']['WEIGHTS_0']).astype(float)
    skin = j['skins'][0]
    jnodes = skin['joints']
    names = [j['nodes'][k]['name'] for k in jnodes]
    if 'index1.L' in names:
        raise SystemExit('already patched')
    W, par = worlds(j)
    _, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True)
    weld = weld.ravel()

    def graph(mask):
        G = nx.Graph()
        idx = np.where(mask)[0]
        for i in idx:
            G.add_edge(int(i), -1 - int(weld[i]), w=0.0)
        for f in F:
            m = mask[f]
            for a, b in ((0, 1), (1, 2), (2, 0)):
                if m[a] and m[b]:
                    G.add_edge(int(f[a]), int(f[b]), w=float(np.linalg.norm(P[f[a]] - P[f[b]])))
        return G

    def comps(mask):
        G = graph(mask)
        out = [np.array(sorted(x for x in c if x >= 0)) for c in nx.connected_components(G)]
        return sorted([c for c in out if len(c)], key=len, reverse=True), G

    def centreline(comp, G, top):
        """Centroids of slices across the piece's main axis, from where it leaves the palm to the tip."""
        q = P[comp]; base = q[q[:, 1] > top - 0.004].mean(0)
        c = q.mean(0); d = np.linalg.svd(q - c)[2][0]
        if (c - base) @ d < 0:
            d = -d
        u = (q - base) @ d
        # Each slice's centre is the middle of its extent (vertex density on the decimated glove is uneven,
        # so plain centroids wander); a quadratic through the centres smooths the line.
        e1 = np.cross(d, [0, 0, 1.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(d, e1)
        us, cs = [0.0], [base]
        for a in np.arange(0.006, u.max() - 0.004, 0.006):
            sel = (u >= a - 0.003) & (u < a + 0.003)
            if sel.sum() >= 4:
                r = q[sel] - base
                a1, a2 = r @ e1, r @ e2
                us.append(a); cs.append(base + d * a + e1 * (a1.min() + a1.max()) / 2 + e2 * (a2.min() + a2.max()) / 2)
        us, cs = np.array(us), np.array(cs)
        fit = [np.polyfit(us, cs[:, k], 2, w=np.r_[4.0, np.ones(len(us) - 1)]) for k in range(3)]
        t = np.linspace(0, u.max(), 9)
        return np.stack([np.polyval(fit[k], t) for k in range(3)], 1)

    def along(pl, s):
        seg = np.linalg.norm(np.diff(pl, axis=0), axis=1); c = np.concatenate([[0], np.cumsum(seg)])
        s = np.clip(s, 0, c[-1]); k = min(np.searchsorted(c, s, 'right') - 1, len(seg) - 1)
        return pl[k] + (pl[k + 1] - pl[k]) * ((s - c[k]) / max(seg[k], 1e-9))

    def project(pl, x):
        """Arc-length of the closest point on polyline pl to x, and the distance."""
        best = (1e9, 0.0); c = 0.0
        for a, b in zip(pl[:-1], pl[1:]):
            ab = b - a; L = np.linalg.norm(ab)
            if L < 1e-9:
                continue
            t = np.clip((x - a) @ ab / (L * L), 0, 1)
            dd = np.linalg.norm(a + ab * t - x)
            if dd < best[0]:
                best = (dd, c + t * L)
            c += L
        return best[1], best[0]

    new_bones = []   # (name, parentName, head, tail, zdir)
    newW = {}        # vertex -> {bone: w}
    rep = {}
    for side, s in (('L', 1), ('R', -1)):
        hb = names.index('hand.' + side)
        wrist = W[jnodes[hb]][:3, 3]
        old = {names.index(n + '.' + side) for n in ('hand', 'fingers', 'thumb')}
        handv = np.array([i for i in range(len(P)) if any(JN[i][k] in old and WT[i][k] > 0 for k in range(4))])
        region = np.zeros(len(P), bool); region[handv] = True
        region &= (P[:, 1] < wrist[1] + 0.02)
        fc, G = comps(region & (P[:, 1] < CUT))
        fc = [c for c in fc[:4]]
        assert len(fc) == 4 and min(len(c) for c in fc) > 30, [len(c) for c in fc]
        fc.sort(key=lambda c: -P[c, 2].mean())  # index is forward (+z), pinky at the back
        tc, Gt = comps(region & (P[:, 1] < THUMB_CUT))
        thumbc = min(tc[:2], key=len)  # the palm+fingers piece is the big one
        assert 30 < len(thumbc) < 200, len(thumbc)
        lines = [centreline(c, G, CUT) for c in fc]
        bases = np.array([l[0] for l in lines])
        handdir = bases.mean(0) - wrist; handdir /= np.linalg.norm(handdir)
        knuck = bases[0] - bases[3]
        palmN = np.cross(knuck, handdir); palmN /= np.linalg.norm(palmN)
        tl = centreline(thumbc, Gt, THUMB_CUT)
        if (tl[0] - bases.mean(0)) @ palmN < 0:  # the thumb sits on the palm's side
            palmN = -palmN
        rep[side] = {'palmN': palmN.round(3).tolist(), 'fingers': {}}
        flines = []
        for nm, pl, comp in zip(FINGERS, lines, fc):
            mcp = pl[0] - handdir * MCP_BACK
            full = np.vstack([mcp, pl])
            L = np.linalg.norm(np.diff(full, axis=0), axis=1).sum()
            pip = along(full, L * PHAL[0]); dip = along(full, L * (PHAL[0] + PHAL[1])); tip = full[-1]
            js = [mcp, pip, dip, tip]
            for k in range(3):
                new_bones.append((f'{nm}{k+1}.{side}', 'hand.' + side if k == 0 else f'{nm}{k}.{side}', js[k], js[k + 1], palmN))
            rep[side]['fingers'][nm] = {'len': round(float(L), 4), 'joints': np.round(js, 4).tolist(), 'verts': len(comp)}
            flines.append((nm, full, comp, [0, L * PHAL[0], L * (PHAL[0] + PHAL[1]), L]))
        # Thumb: metacarpal from the old thumb bone's head to where the thumb leaves the palm.
        cmc = W[jnodes[names.index('thumb.' + side)]][:3, 3]
        tmcp = tl[0]
        tfull = np.vstack([cmc, tl])
        Lt = np.linalg.norm(np.diff(tl, axis=0), axis=1).sum()
        tip_ = along(tl, 0.55 * Lt)
        tjs = [cmc, tmcp, tip_, tl[-1]]
        toward = bases[1] - tmcp  # the thumb flexes across the palm, toward the middle finger's base
        for k in range(3):
            new_bones.append((f'thumb{k+1}.{side}', 'hand.' + side if k == 0 else f'thumb{k}.{side}', tjs[k], tjs[k + 1], toward / np.linalg.norm(toward)))
        rep[side]['thumb'] = {'joints': np.round(tjs, 4).tolist(), 'verts': len(thumbc)}
        tcum = [0, np.linalg.norm(tmcp - cmc), np.linalg.norm(tmcp - cmc) + 0.55 * Lt, np.linalg.norm(tmcp - cmc) + Lt]

        def chain_w(cum, names3, a):
            """Weights along a 3-bone chain at arc length a (joints at cum[1], cum[2]), blended across joints."""
            w1 = 1 - sm(cum[1] - BLEND, cum[1] + BLEND, a)
            w3 = sm(cum[2] - BLEND, cum[2] + BLEND, a)
            return {names3[0]: w1, names3[1]: max(0.0, 1 - w1 - w3), names3[2]: w3}

        fset = {}
        for nm, full, comp, cum in flines:
            for i in comp:
                fset[int(i)] = nm
        tset = {int(i) for i in thumbc}
        for i in handv:
            if not region[i]:
                continue
            x = P[i]
            keep = {names[JN[i][k]]: WT[i][k] for k in range(4) if WT[i][k] > 0 and JN[i][k] not in old}
            rest = 1 - sum(keep.values())
            if rest <= 1e-4:
                continue
            ws = {}
            if i in fset:
                nm = fset[i]
                full, cum = next((fl[1], fl[3]) for fl in flines if fl[0] == nm)
                a, _ = project(full, x)
                ws = chain_w(cum, [f'{nm}{k}.{side}' for k in (1, 2, 3)], a)
            elif i in tset:
                a, _ = project(tfull, x)
                ws = chain_w(tcum, [f'thumb{k}.{side}' for k in (1, 2, 3)], a)
            else:
                # Palm: the web below the knuckles follows the nearest two proximal phalanges; the thenar
                # (along the thumb's metacarpal) follows thumb1; the rest is the hand.
                h = {}
                dl = []
                for nm, full, comp, cum in flines:
                    mcp, base = full[0], full[1]
                    ab = base - mcp; t = (x - mcp) @ ab / (ab @ ab)
                    near = mcp + ab * np.clip(t, 0, 1)
                    dl.append((np.linalg.norm(x - near), nm, t * np.linalg.norm(ab)))
                dl.sort()
                (d0, n0, t0), (d1, n1, t1) = dl[0], dl[1]
                share0 = d1 / (d0 + d1 + 1e-9)
                for (dd, nm, t), sh in ((dl[0], share0), (dl[1], 1 - share0)):
                    w = sm(-0.006, 0.010, t) * sh
                    if w > 0:
                        h[f'{nm}1.{side}'] = w
                ab = tmcp - cmc; t = np.clip((x - cmc) @ ab / (ab @ ab), 0, 1)
                dth = np.linalg.norm(cmc + ab * t - x)
                wt = (1 - sm(0.014, 0.03, dth)) * sm(0.15, 0.6, t)
                if wt > 0 and dth < d0:
                    h['thumb1.' + side] = wt
                tot = sum(h.values())
                if tot > 1:
                    h = {k: v / tot for k, v in h.items()}; tot = 1
                h['hand.' + side] = 1 - tot
                ws = h
            tot = sum(ws.values()) or 1
            out = dict(keep)
            for k, v in ws.items():
                out[k] = out.get(k, 0) + rest * v / tot
            newW[int(i)] = out

    # New joints: nodes under the hand, frames as described above.
    nodes = j['nodes']; name2node = {n.get('name'): k for k, n in enumerate(nodes)}
    worldR = {}
    ibms = list(g.acc(skin['inverseBindMatrices']).reshape(-1, 16))
    for nm, pn, head, tail, zdir in new_bones:
        y = tail - head; y /= np.linalg.norm(y)
        z = zdir - y * (zdir @ y); z /= np.linalg.norm(z)
        x = np.cross(y, z)
        M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, y, z, head
        pk = name2node[pn]
        PW = worldR[pn] if pn in worldR else W[pk]
        Lm = np.linalg.inv(PW) @ M
        q = R.from_matrix(Lm[:3, :3]).as_quat()
        # extras.tip: the bone's tail in its own frame (three.js puts it in userData), for the grip solver.
        nodes.append({'name': nm, 'translation': Lm[:3, 3].tolist(), 'rotation': q.tolist(),
                      'extras': {'tip': [0, float(np.linalg.norm(tail - head)), 0]}})
        k = len(nodes) - 1
        nodes[pk].setdefault('children', []).append(k)
        name2node[nm] = k; worldR[nm] = M
        jnodes.append(k); names.append(nm)
        ibms.append(np.linalg.inv(M).T.reshape(16))
    skin['inverseBindMatrices'] = g.add_acc(np.array(ibms, np.float32), 5126, 'MAT4')
    assert len(names) < 256
    idx = {n: k for k, n in enumerate(names)}
    for i, ws in newW.items():
        top = sorted(ws.items(), key=lambda kv: -kv[1])[:4]
        tot = sum(v for _, v in top)
        JN[i] = 0; WT[i] = 0
        for k, (n, v) in enumerate(top):
            JN[i][k] = idx[n]; WT[i][k] = v / tot
    g.write_acc(prim['attributes']['JOINTS_0'], JN)
    g.write_acc(prim['attributes']['WEIGHTS_0'], WT.astype(np.float32))
    g.save(dst)
    rep['reweighted'] = len(newW)
    print(json.dumps({k: (v if k == 'reweighted' else {'palmN': v['palmN'], 'thumb': v['thumb'], 'lens': {f: v['fingers'][f]['len'] for f in FINGERS}}) for k, v in rep.items()}, indent=1))
    if report:
        json.dump(rep, open(report, 'w'), indent=1)


if __name__ == '__main__':
    main(*sys.argv[1:])
