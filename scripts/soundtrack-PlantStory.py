"""PlantStory soundtrack: non-stop voice + a soft music bed (~11 LU under the voice) + SFX on beats -> public/plant/mix.wav.
Uses the cartoon-3d-short audio kit (own numpy synthesis). All sound is synthesised here; nothing is sampled.
Times are in the video's (voice) clock. Story-clock events go through tw_inv, the same knots as PlantStory.tsx."""
import os, sys
import numpy as np
KIT = os.environ.get("AUDIO_KIT", os.path.join(os.path.dirname(os.path.abspath(__file__)), "audiokit"))
sys.path.insert(0, KIT)
from dsp import SR, ns, rng, read_wav, write_wav, place, st, integrated, norm_to, dbg, lp, hp, bp, colored, fades, true_peak  # noqa: E402
from instruments import m2f, pluck, vibes, musicbox, pad, triangle  # noqa: E402
from sfx_gen import whoosh, creak, bubbles  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
END = 12.8
TW_NEW = [0, 0.1, 1.8, 3.8, 5.9, 7.3, 9.2, 10.4, 12.8]
TW_OLD = [0, 0.1, 3.11, 6.31, 9.79, 12.62, 15.4, 17.84, 21.3]
tw_inv = lambda to: float(np.interp(to, TW_OLD, TW_NEW))
SHOTS_OLD = [3.0, 6.2, 9.6, 12.4, 15.2]
DISSOLVE = 8 / 30

# ---- voice: the Fish take, as is, from 0.1 s
v, sr = read_wav(os.path.join(ROOT, "public", "plant", "voice_take.wav"))
if sr != SR:   # resample (linear is fine for speech at these rates)
    n = int(v.shape[1] * SR / sr); x = np.linspace(0, v.shape[1] - 1, n)
    v = np.stack([np.interp(x, np.arange(v.shape[1]), ch) for ch in v])
voice = np.zeros((2, ns(END))); place(voice, st(v[0]), 0.1)
voice = norm_to(voice, -15.0, "integrated")

# ---- music: 100 bpm, light pizzicato + vibes; mood follows the picture (normal -> lonely -> eerie -> warm)
B = 0.6
music = np.zeros((2, ns(END) + SR * 3)); r = rng(7)
# (start, end, chords as midi roots + triad), melody notes (beat offset, midi) per bar
SECTIONS = [
    (0.0, 1.8, [(48, [60, 64, 67]), (53, [60, 65, 69])], "bright"),       # C, F
    (1.8, 7.3, [(45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62]), (45, [57, 60, 64])], "lonely"),  # Am F G Am
    (7.3, 10.4, [(38, [50, 53, 57]), (40, [52, 55, 59])], "eerie"),        # Dm Em, sparse
    (10.4, END, [(48, [60, 64, 67]), (53, [60, 65, 69]), (48, [60, 64, 67])], "warm"),
]
for a, b, chords, mood in SECTIONS:
    t = a; bar = 0
    while t < b - 0.05:
        root, triad = chords[bar % len(chords)]
        for beat in range(4):
            tb = t + beat * B
            if tb >= b - 0.02: break
            if mood != "eerie" and beat in (0, 2):
                place(music, pluck(m2f(root), 0.75 if beat == 0 else 0.55, r, 0.9), tb, 0.9)
            if mood in ("bright", "warm") and beat in (1, 3):
                for m in triad: place(music, vibes(m2f(m + 12), 0.35, r, 1.0, damp=0.45), tb, 0.35)
            if mood == "lonely" and beat == 1:
                for m in triad: place(music, vibes(m2f(m + 12), 0.3, r, 1.6), tb, 0.3)
            if mood in ("eerie", "warm") and beat in (0, 2):
                mel = triad[(bar + beat // 2) % 3] + 24
                place(music, musicbox(m2f(mel), 0.45, r, 1.4), tb + (0.0 if mood == "warm" else 0.3), 0.5)
        if mood in ("lonely", "eerie", "warm"):
            place(music, pad([m2f(m) for m in triad], min(4 * B, b - t), 0.35 if mood != "warm" else 0.45, r, att=0.3, rel=0.6), t, 1.0)
        t += 4 * B; bar += 1
music = music[:, :ns(END)]
music[:, -ns(0.8):] *= np.linspace(1, 0, ns(0.8))[None, :]
music = norm_to(music, integrated(voice) - 11.0, "integrated")

# ---- SFX (event level = momentary max vs the voice)
sfx = np.zeros((2, ns(END))); V = integrated(voice)
def ev(x, t, lu):
    place(sfx, norm_to(st(x), V + lu, "momentary"), t)
for s in SHOTS_OLD:                                                   # a whoosh into every dissolve
    t0 = tw_inv(s)
    ev(whoosh(0.7, rng(int(s * 10)), peak=0.22, f_lo=300, f_hi=1800, tail=0.2), max(0, t0 - 0.12), -12)
for k in range(0, 4):                                                 # calendar pages tearing (story 3.2 + 0.75 n)
    t0 = tw_inv(3.2 + 0.75 * k + 0.05)
    nz = bp(colored(ns(0.12), rng(30 + k), 0.2), 1800, 6000) * np.exp(-np.arange(ns(0.12)) / SR / 0.03)
    ev(fades(nz, 0.002, 0.02), t0, -14)
ping = triangle(0.6, rng(41), 0.9, f=1760) + triangle(0.4, rng(42), 0.9, f=2349)   # the team chat pinging
for k, to in enumerate([9.8, 10.5, 11.1]):
    ev(ping, tw_inv(to), -16 - 2 * k)
ev(creak(0.9, rng(51), rate0=70, rate1=120), tw_inv(12.55), -13)     # the door as the cleaner comes in
pour0 = tw_inv(15.55)                                                 # watering: trickle + bubbles
tr = bp(colored(ns(1.6), rng(61), 0.0), 900, 5000) * np.minimum(1, np.arange(ns(1.6)) / ns(0.1)) * np.linspace(1, 0.3, ns(1.6))
ev(fades(tr, 0.02, 0.3) + 0.6 * bubbles(1.6, rng(62), 18)[: ns(1.6)], pour0, -16)
for i, m in enumerate([84, 88, 91, 96]):
    ev(musicbox(m2f(m), 0.5, rng(80 + i), 1.4), 10.45 + 0.09 * i, -12)   # "For eleven years": the plant revives

mix = voice + music + sfx
pk = true_peak(mix)
if pk > -1.0: mix *= dbg(-1.0 - pk)
out = os.path.join(ROOT, "public", "plant", "mix.wav")
write_wav(out, mix, 16)
print(f"voice {integrated(voice):.1f}  music {integrated(music):.1f}  sfx {integrated(sfx):.1f}  mix {integrated(mix):.1f} LUFS  peak {true_peak(mix):.1f} dBTP -> {out}")
