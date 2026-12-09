"""Render the campfire music (0.44.0): a looping rest track and the two veil stings.

  ember.ogg        campfire rest loop: harp arpeggios over a warm string bed, a cello sings the chapel
                   theme's rising third, gentler and brighter (the fire is the one safe place)
  ember-kindle.ogg one-shot as the screen covers when he sits: a harp roll up D minor, a string swell
  ember-rise.ogg   one-shot as he stands to leave: the signal falling back (A-F-D), low and soft

Same key (D minor) and motif as score.py / score_tracks.py; reuses their Piece renderer and loudness.
Needs the same tools as score_tracks.py. Run: python3 production/score_rest.py
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from score_tracks import Piece, write, gain_for, OUT  # noqa: E402


def ember():
    """56 bpm, 8 chords of 8 beats (~69 s). Harp ripples each bar; strings hold; cello answers twice."""
    p = Piece(56, 64)
    p.channel(0, 42, 58, 100, 78)   # cello
    p.channel(1, 49, 70, 115, 70)   # slow strings bed
    p.channel(2, 46, 44, 100, 96)   # harp, left of centre
    p.channel(3, 43, 64, 100, 80)   # contrabass
    p.channel(4, 73, 88, 120, 66)   # flute, distant
    chords = [  # bass, bed, harp arpeggio (low to high)
        (38, [57, 62, 65], [50, 57, 62, 65, 69]),
        (34, [58, 62, 65], [46, 53, 58, 62, 65]),
        (41, [57, 60, 65], [53, 60, 65, 69, 72]),
        (36, [55, 60, 64], [48, 55, 60, 64, 67]),
        (38, [57, 62, 65], [50, 57, 62, 65, 69]),
        (43, [58, 62, 67], [55, 62, 67, 70, 74]),
        (34, [58, 62, 65], [46, 53, 58, 62, 65]),
        (33, [57, 61, 64], [45, 52, 57, 61, 64]),
    ]
    for i, (bass, bed, arp) in enumerate(chords):
        t = 8 * i
        p.note(3, bass, t, 8.2, 44)
        for j, k in enumerate(bed):
            p.note(1, k, t + 0.2 + j * 0.15, 7.8, 30 + 2 * j)
        p.swell(1, t, 8, 35, 82, 45)
        # Harp: an unhurried roll up and a few notes back down, twice a chord.
        for half in (0, 4):
            seq = arp + [arp[3], arp[2]] if half == 0 else arp[:4] + [arp[2]]
            for j, k in enumerate(seq):
                p.note(2, k, t + half + j * 0.5, 2.5, 50 - 2 * j if half == 0 else 42 - 2 * j)
    # Cello: the chapel theme's rising third (D-F-E), then its answer (D-C#), warm and slow.
    for k, t, d, v in [(50, 8.5, 2.5, 56), (53, 11.0, 1.8, 54), (52, 12.8, 3.0, 50),
                       (57, 33.0, 2.5, 54), (55, 35.5, 2.0, 50), (53, 37.5, 2.5, 50),
                       (50, 56.5, 3.0, 48), (49, 59.5, 4.0, 44)]:
        p.note(0, k, t, d, v)
    p.swell(0, 8.2, 9, 40, 95, 50)
    p.swell(0, 32.8, 8, 40, 92, 45)
    p.swell(0, 56.2, 8, 35, 85, 30)
    # Flute, far off, once a loop: the third rising an octave up.
    for k, t, d in [(74, 41.0, 2.0), (77, 43.0, 3.5)]:
        p.note(4, k, t, d, 38)
    p.swell(4, 40.8, 6, 30, 75, 10)
    return p.render("ember")


def kindle():
    """One-shot, ~5 s: harp rolls up D minor, strings swell in under it, the bass settles on D."""
    p = Piece(60, 10)
    p.channel(1, 49, 64, 115, 80)
    p.channel(2, 46, 44, 110, 100)
    p.channel(3, 43, 64, 100, 80)
    for j, k in enumerate([38, 45, 50, 53, 57, 62, 65, 69]):
        p.note(2, k, j * 0.16, 3.2, 62 - j * 2)
    for j, k in enumerate([50, 57, 62, 65]):
        p.note(1, k, 0.1, 3.6, 40)
    p.swell(1, 0, 3.8, 30, 90, 0)
    p.note(3, 38, 0.4, 3.2, 46)
    return p.render("ember-kindle")


def rise():
    """One-shot, ~4 s: the signal falls back (A-F-D) on harp over a short string breath."""
    p = Piece(60, 10)
    p.channel(1, 49, 64, 115, 74)
    p.channel(2, 46, 50, 110, 96)
    for k, t in [(69, 0.0), (65, 0.45), (62, 0.9), (57, 1.35)]:
        p.note(2, k, t, 2.6, 56)
    for k in (50, 57, 62):
        p.note(1, k, 0.0, 2.6, 36)
    p.swell(1, 0, 2.8, 25, 75, 0)
    return p.render("ember-rise")


if __name__ == "__main__":
    # The rest loop sits a little under the chapel theme (-15 LUFS); stings near it so they read over it.
    e = ember()
    write("ember", e, gain_for(e, -18))
    k, r = kindle(), rise()
    write("ember-kindle", k, gain_for(k, -17))
    write("ember-rise", r, gain_for(r, -19))
    for n in ["ember", "ember-kindle", "ember-rise"]:
        print(n, (OUT / (n + ".ogg")).stat().st_size // 1024, "KB")
