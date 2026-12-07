"""Minimal BVH reader with forward kinematics (numpy)."""
import numpy as np


def _rot(axis, deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    if axis == 'X':
        return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    if axis == 'Y':
        return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class BVH:
    def __init__(self, path):
        tokens = open(path).read().split()
        self.names, self.parents, self.offsets, self.channels = [], [], [], []
        i, stack = 0, []
        while tokens[i] != 'MOTION':
            t = tokens[i]
            if t in ('ROOT', 'JOINT'):
                self.names.append(tokens[i + 1])
                self.parents.append(stack[-1] if stack else -1)
                stack.append(len(self.names) - 1)
                i += 2
            elif t == 'End':
                self.names.append(self.names[stack[-1]] + '_end')
                self.parents.append(stack[-1])
                stack.append(len(self.names) - 1)
                self.channels.append([])
                i += 2
            elif t == 'OFFSET':
                self.offsets.append([float(x) for x in tokens[i + 1:i + 4]])
                i += 4
            elif t == 'CHANNELS':
                n = int(tokens[i + 1])
                self.channels.append(tokens[i + 2:i + 2 + n])
                i += 2 + n
            elif t == '}':
                stack.pop()
                i += 1
            else:
                i += 1
        i += 1
        assert tokens[i] == 'Frames:'
        nframes = int(tokens[i + 1])
        self.dt = float(tokens[i + 4])
        vals = np.array([float(x) for x in tokens[i + 5:]]).reshape(nframes, -1)
        self.offsets = np.array(self.offsets)
        self.frames = vals
        self.n = nframes

    def index(self, name):
        return self.names.index(name)

    def fk(self):
        """World positions (F,J,3) and rotations (F,J,3,3)."""
        F, J = self.n, len(self.names)
        pos = np.zeros((F, J, 3))
        rot = np.zeros((F, J, 3, 3))
        for f in range(F):
            col = 0
            for j in range(J):
                ch = self.channels[j]
                local_r = np.eye(3)
                local_t = self.offsets[j].copy()
                for c in ch:
                    v = self.frames[f, col]
                    col += 1
                    if c.endswith('position'):
                        local_t[' XYZ'.index(c[0]) - 1] = v if self.parents[j] < 0 else local_t[' XYZ'.index(c[0]) - 1]
                    else:
                        local_r = local_r @ _rot(c[0], v)
                p = self.parents[j]
                if p < 0:
                    pos[f, j] = local_t
                    rot[f, j] = local_r
                else:
                    pos[f, j] = pos[f, p] + rot[f, p] @ local_t
                    rot[f, j] = rot[f, p] @ local_r
        return pos, rot

    def rest(self):
        """World positions and rotations with all channels zero."""
        J = len(self.names)
        pos = np.zeros((J, 3))
        for j in range(J):
            p = self.parents[j]
            pos[j] = self.offsets[j] if p < 0 else pos[p] + self.offsets[j]
        return pos
