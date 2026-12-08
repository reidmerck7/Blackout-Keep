"""Render the exploration and boss scores (0.25.0) as seamless looping stems.

  undercroft.ogg       exploration: drones, a distant bell, the theme's rising third now and then, long gaps
  bellkeeper.ogg       boss, phase one: string ostinato, timpani and taiko, brass, choir on the signal
  bellkeeper-rise.ogg  boss, phase two layer (same grid): high strings, toms, full choir, the bell

Same key (D minor) and motif as score.py (the chapel theme, now the rest/title music).
Needs: fluidsynth (CLI), the MuseScore General soundfont (MIT; apt musescore-general-soundfont), mido, numpy, ffmpeg.
Each piece is written twice and the second pass is kept, so reverb tails wrap across the loop point.
Run: python3 production/score_tracks.py
"""
import subprocess, tempfile, wave
from pathlib import Path
import mido
import numpy as np

SF = "/usr/share/sounds/sf3/MuseScore_General.sf3"
RATE = 44100
OUT = Path(__file__).resolve().parents[1] / "assets" / "audio"
TPB = 480


class Piece:
    def __init__(self, bpm, beats):
        self.bpm, self.beats, self.ev, self.setup = bpm, beats, [], []

    def channel(self, ch, program, pan=64, reverb=90, volume=100):
        self.setup += [(ch, "program_change", program), (ch, 10, pan), (ch, 91, reverb), (ch, 7, volume), (ch, 11, 100)]

    def note(self, ch, key, t, dur, vel):
        for rep in range(2):
            b = t + rep * self.beats
            self.ev.append((b, 1, ch, key, int(vel)))
            self.ev.append((b + dur, 0, ch, key, 0))

    def swell(self, ch, t, dur, lo, hi, end, step=0.25):
        """Expression (cc11) rising lo->hi over the first 40%, falling to end."""
        n = int(dur / step)
        for rep in range(2):
            for i in range(n + 1):
                f = i / n
                v = lo + (hi - lo) * f / 0.4 if f < 0.4 else hi + (end - hi) * (f - 0.4) / 0.6
                self.ev.append((t + rep * self.beats + i * step, 2, ch, 11, int(v)))

    def render(self, name, scale=None):
        mid = mido.MidiFile(ticks_per_beat=TPB)
        tr = mido.MidiTrack()
        mid.tracks.append(tr)
        tr.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(self.bpm)))
        for ch, kind, val in self.setup:
            if kind == "program_change":
                tr.append(mido.Message("program_change", channel=ch, program=val))
            else:
                tr.append(mido.Message("control_change", channel=ch, control=kind, value=val))
        last = 0
        # note-offs before note-ons at the same tick
        for t, kind, ch, a, b in sorted(self.ev, key=lambda e: (e[0], e[1])):
            tick = int(round(t * TPB))
            dt, last = tick - last, tick
            if kind == 1:
                m = mido.Message("note_on", channel=ch, note=a, velocity=max(1, min(127, b)))
            elif kind == 0:
                m = mido.Message("note_off", channel=ch, note=a)
            else:
                m = mido.Message("control_change", channel=ch, control=a, value=max(0, min(127, b)))
            tr.append(m.copy(time=dt))
        tail = int(round(2 * self.beats * TPB)) - last
        tr.append(mido.MetaMessage("end_of_track", time=max(0, tail) + TPB * 8))
        with tempfile.TemporaryDirectory() as tmp:
            mp, wp = Path(tmp) / "s.mid", Path(tmp) / "s.wav"
            mid.save(mp)
            subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.5", "-r", str(RATE),
                            "-o", "synth.reverb.room-size=0.82", "-o", "synth.reverb.width=0.9",
                            "-o", "synth.reverb.level=0.75", "-F", str(wp), SF, str(mp)], check=True,
                           stdout=subprocess.DEVNULL)
            with wave.open(str(wp)) as w:
                data = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, 2).astype(np.float32)
        span = round(self.beats * 60 / self.bpm * RATE)
        return data[span:2 * span]


def write(name, samples, gain):
    pcm = np.clip(samples * gain, -32767, 32767).astype("<i2")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "-",
                    "-c:a", "libvorbis", "-q:a", "1", str(OUT / (name + ".ogg"))], input=pcm.tobytes(), check=True)


def undercroft():
    """60 bpm, 8 chords of 12 s (96 s). Strings breathe in and out; chords 4 and 8 thin to bass and air."""
    p = Piece(60, 96)
    p.channel(0, 43, 58, 100, 92)   # contrabass
    p.channel(1, 49, 70, 110, 88)   # slow strings
    p.channel(2, 53, 48, 120, 78)   # choir oohs
    p.channel(3, 14, 92, 127, 70)   # tubular bell, far right and wet
    p.channel(4, 41, 40, 110, 84)   # viola
    chords = [  # bass, strings, choir top (None = rest)
        (38, [50, 57, 65], None),
        (34, [46, 53, 62], 65),
        (31, [50, 55, 58], 62),
        (33, [], None),
        (38, [53, 57, 62], 69),
        (36, [48, 53, 57], None),
        (34, [50, 55, 62], 67),
        (33, [], 61),
    ]
    for i, (bass, triad, top) in enumerate(chords):
        t = 12 * i
        p.note(0, bass + 12, t, 12.6, 40)
        p.swell(0, t, 12, 55, 95, 60)
        if triad:
            for j, k in enumerate(triad):
                p.note(1, k, t + 0.4 + j * 0.35, 11.6 - j * 0.35, 36 + 2 * j)
            p.swell(1, t, 12, 20, 92, 28)
        if top:
            p.note(2, top, t + 3.0, 8.0, 40)
            p.swell(2, t + 3.0, 8, 15, 80, 10)
    # A distant bell: once deep, once on the fifth.
    p.note(3, 50, 20.5, 6, 58)
    p.note(3, 45, 69.5, 6, 46)
    # The chapel theme's rising third, once a loop, alone; and a falling answer near the end.
    for k, t, d, v in [(62, 50.0, 2.2, 52), (65, 52.4, 1.6, 50), (64, 54.2, 4.0, 46),
                       (64, 86.5, 1.8, 40), (61, 88.5, 5.0, 38)]:
        p.note(4, k, t, d, v)
    p.swell(4, 49.6, 9, 40, 90, 30)
    p.swell(4, 86.0, 8, 30, 80, 20)
    return p.render("undercroft")


PHRASES = [  # 4-bar phrases of chord roots (bass octave) for the boss, 24 bars at 100 bpm
    [38, 38, 34, 33], [38, 31, 34, 33], [38, 38, 34, 36], [31, 31, 33, 33], [38, 34, 31, 33], [38, 34, 33, 33]]
TRIADS = {38: [62, 65, 69], 34: [58, 62, 65], 33: [57, 61, 64], 31: [55, 58, 62], 36: [55, 60, 64]}


def bellkeeper():
    base, rise = Piece(100, 96), Piece(100, 96)
    base.channel(0, 48, 56, 70, 112)   # strings ostinato
    base.channel(1, 43, 64, 70, 96)    # contrabass
    base.channel(2, 47, 70, 80, 118)   # timpani
    base.channel(3, 116, 50, 70, 104)  # taiko
    base.channel(4, 61, 76, 85, 92)    # brass section
    base.channel(5, 52, 60, 100, 98)   # choir aahs
    base.channel(6, 60, 44, 95, 96)    # horn
    rise.channel(0, 48, 80, 80, 92)    # high strings
    rise.channel(1, 117, 40, 70, 96)   # toms
    rise.channel(2, 52, 64, 100, 92)   # full choir
    rise.channel(3, 14, 64, 110, 100)  # the bell
    rise.channel(4, 57, 60, 80, 96)    # trombones on the accents
    rise.channel(9, 0, 64, 60, 100)    # drums: bass drum only
    bar = 0
    for pi, phrase in enumerate(PHRASES):
        for bi, r in enumerate(phrase):
            t = 4 * bar
            triad = TRIADS[r]
            # Ostinato in 3-3-2 eighths: root, root, octave...
            for j, off in enumerate([0, 0, 12, 0, 0, 12, 7, 12]):
                acc = j in (0, 3, 6)
                base.note(0, r + 12 + off, t + j * 0.5, 0.42, 98 if acc else 66)
            base.note(1, r, t, 3.9, 84)
            base.note(2, r if r >= 36 else r + 12, t, 1.2, 112)
            base.note(2, r if r >= 36 else r + 12, t + 2, 1.2, 86)
            if bi == 3:  # roll into the next phrase
                for j in range(8):
                    base.note(2, r if r >= 36 else r + 12, t + 2 + j * 0.25, 0.3, 60 + j * 8)
            for b, v in [(0, 118), (1.5, 88), (3, 100)]:
                base.note(3, 45, t + b, 0.8, v)
            if bi == 0:
                for k in triad:
                    base.note(4, k - 12, t, 1.4, 96)
            if pi >= 2:
                for k in triad:
                    base.note(4, k - 12, t + 2, 1.8, 64)
            # Phase-two layer on the same grid
            hi = [triad[2] + 12, triad[1] + 12]
            for j in range(16):
                rise.note(0, hi[j % 2], t + j * 0.25, 0.22, 76 if j % 4 == 0 else 56)
            for j in range(4):
                rise.note(1, 45 + (3 - j) * 2, t + 3 + j * 0.25, 0.24, 70 + j * 12)
            for k in triad:
                rise.note(2, k, t, 3.9, 74)
            for b, v in [(0, 110), (1.5, 84), (3, 96)]:
                rise.note(4, r + 12, t + b, 0.5, v)
                rise.note(9, 36, t + b, 0.5, v)
            if bi == 0:
                rise.note(3, r + 24, t, 4, 104)
            bar += 1
    # Choir: the signal (a rising minor third), now loud, in phrases 2 and 4.
    for t, k, d in [(16, 62, 4), (20, 65, 7.5), (48, 67, 4), (52, 70, 4), (56, 69, 7.5)]:
        base.note(5, k, t, d, 96)
        base.swell(5, t, d, 60, 115, 80)
    # Horn: the chapel theme in long notes (phrases 3, 5, 6).
    horn = [(32, 62, 2), (34, 65, 1), (35, 64, 1), (36, 62, 4), (40, 58, 1.5), (41.5, 60, 0.5), (42, 62, 2), (44, 64, 4),
            (64, 65, 2), (66, 69, 1), (67, 67, 1), (68, 65, 2), (70, 62, 2), (72, 62, 4), (76, 61, 4),
            (80, 62, 2), (82, 65, 1), (83, 64, 1), (84, 65, 2), (86, 62, 2), (88, 61, 2), (90, 64, 2), (92, 61, 4)]
    for t, k, d in horn:
        base.note(6, k, t, d * 0.96, 92)
    return base.render("bellkeeper"), rise.render("bellkeeper-rise")


def lufs(samples):
    """Integrated loudness via ffmpeg ebur128."""
    pcm = np.clip(samples, -32767, 32767).astype("<i2").tobytes()
    r = subprocess.run(["ffmpeg", "-hide_banner", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "-",
                        "-af", "ebur128", "-f", "null", "-"], input=pcm, capture_output=True)
    lines = [l for l in r.stderr.decode().splitlines() if l.strip().startswith("I:")]
    return float(lines[-1].split()[1])


def gain_for(samples, target):
    g = 10 ** ((target - lufs(samples)) / 20)
    peak = np.max(np.abs(samples)) * g
    return g if peak < 30000 else 30000 / np.max(np.abs(samples))


if __name__ == "__main__":
    # Targets (LUFS): the chapel theme (vigil) sits at -15; exploration about 8 dB under it;
    # the boss phase one level with it; the rise layer shares its gain so it adds on top (score.js leaves
    # headroom: stems play at ~0.4 of full scale).
    u = undercroft()
    write("undercroft", u, gain_for(u, -23))
    b, r = bellkeeper()
    g = min(gain_for(b, -15), 30000 / np.max(np.abs(r)))
    write("bellkeeper", b, g)
    write("bellkeeper-rise", r, g)
    for n in ["undercroft", "bellkeeper", "bellkeeper-rise"]:
        print(n, (OUT / (n + ".ogg")).stat().st_size // 1024, "KB")
