"""RickScene soundtrack after the research (D7): one narrator from the first frame (P129, P141); a continuous bed that
never drops out, a steady band under 120 Hz plus thin sustained tonal lines at 0.5-2 kHz and no beat (P127, P130),
sitting 8-13 dB under the voice; sound effects only at the impacts / bursts, under the running voice (P144, P160);
centred, practically mono (P128); master -14 LUFS, true peak under -1 dBTP (P125) -> public/rickscene/mix.wav"""
import os, sys, json, subprocess, shutil
import numpy as np
KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "audiokit"); sys.path.insert(0, KIT)
from dsp import SR, ns, rng, read_wav, write_wav, place, st, integrated, norm_to, true_peak  # noqa: E402
from instruments import m2f, pad, glock, vibes, cymbal  # noqa: E402
from sfx_gen import push_thump, breeze, bird_chirps, clink  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "public", "rickscene")
FF = r"D:\Ricks skill\ffmpeg\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
FF = FF if os.path.exists(FF) else shutil.which("ffmpeg")
subprocess.run([FF, "-y", "-loglevel", "error", "-i", os.path.join(D, "voice.mp3"), "-ar", str(SR), "-ac", "2", os.path.join(D, "voice.wav")], check=True)

WR = json.load(open(os.path.join(D, "words.json")))
fr = lambda s: round(s * 30) / 30
word = lambda pre: next(w[0] for w in WR if w[1].lower().startswith(pre))
END = round((WR[-1][0] + WR[-1][2] + 0.3) * 30) / 30          # same clock as RickScene.tsx
DROP = fr(word("dropped")); CONTACT = DROP + 4 / 30            # the box lands 4 frames after it leaves the hands
HIT = fr(word("winner")) - 2 / 30
sent = [0] + [i for i in range(1, len(WR)) if WR[i - 1][1][-1] in ".!?"]
STORE = fr(WR[sent[3]][0] + 0.15)                               # the first store shot

# ---- voice: as recorded, from the first frame
x, _ = read_wav(os.path.join(D, "voice.wav")); x = st(x[0]) if x.ndim == 2 else st(x)
voice = np.zeros((2, ns(END))); place(voice, x[:, :ns(END)], 0.0)
voice = norm_to(voice, -15.0, "integrated")

# ---- bed: held pads (low root + mid voicing) changing every 2 bars of a slow 76 bpm, and one sustained high tonal
# line at 0.6-1.4 kHz on each chord; no percussion. Outside a little brighter, in the store a little closer.
music = np.zeros((2, ns(END) + SR * 4)); r = rng(7)
CH = [(45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62]), (40, [55, 59, 64])]   # Am F G Em
BAR = 4 * 60 / 76; t = 0.0; k = 0
while t < END:
    root, tri = CH[k % 4]; dur = 2 * BAR + 0.6
    place(music, pad([m2f(root - 12), m2f(root)], dur, 0.5, r, att=0.8, rel=1.2, warm=300.0), t, 1.0)   # the low band
    place(music, pad([m2f(m) for m in tri], dur, 0.28, r, att=0.9, rel=1.2, warm=1400.0), t, 1.0)
    place(music, vibes(m2f(tri[k % 3] + 24), 0.22, r, 2.4, damp=0.25, trem_depth=0.12), t + BAR * 0.5, 0.22)   # thin tonal line
    t += 2 * BAR; k += 1
music = music[:, :ns(END)]
music = norm_to(music, integrated(voice) - 12.0, "integrated")

# ---- SFX: only where something hits or bursts (most effects are silent, P160)
sfx = np.zeros((2, ns(END))); V = integrated(voice)
def ev(s, t, lu):
    if 0 <= t < END - 0.05: place(sfx, norm_to(st(s), V + lu, "momentary"), t)
ev(breeze(STORE, rng(1), level=0.6, bright=1100), 0.0, -24)                 # outside: air
ev(bird_chirps(STORE - 0.3, rng(2), density=0.35), 0.4, -22)                # and a few birds
ev(push_thump(rng(3)), CONTACT, -8)                                           # the box hits the ground
ev(clink(rng(4), dur=0.12), CONTACT + 0.03, -18)                              # something inside rattles
for i, m in enumerate([79, 84, 88, 91]): ev(glock(m2f(m), 0.7, rng(10 + i)), HIT + 0.05 * i, -10)   # WINNER! sting
ev(cymbal(0.5, rng(20), dur=1.6, bright=1.3), HIT, -16)                     # the burst's shimmer

mix = voice + music + sfx
mid, side = (mix[0] + mix[1]) / 2, (mix[0] - mix[1]) / 2
mix = np.stack([mid + 0.35 * side, mid - 0.35 * side])   # practically mono: side 21-32 dB under mid (P128)
mix = norm_to(mix, -14.0, "integrated")   # this dsp.integrated agrees with ffmpeg ebur128 here
thr, ceil = 0.62, 0.8   # soft limiter: keep the true peak near -2 dBTP at -14 LUFS
a = np.abs(mix); over = a > thr
mix[over] = np.sign(mix[over]) * (thr + (ceil - thr) * np.tanh((a[over] - thr) / (ceil - thr)))
out = os.path.join(D, "mix.wav"); write_wav(out, mix, 16)
print(f"END {END:.2f}  DROP {DROP:.2f}  HIT {HIT:.2f}  voice {integrated(voice):.1f}  music {integrated(music):.1f}  mix {integrated(mix):.1f}  peak {true_peak(mix):.1f} dBTP -> {out}")
