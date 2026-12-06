"""StickyStory soundtrack: edge-tts voice (from 0.3 s) + an original light score by mood + synthesized SFX on beats
-> public/sticky/mix.wav (48 kHz, 74.4 s). All sound is synthesised with the cartoon-3d-short audio kit; nothing is sampled.
Times are video seconds = words.json time + VO (0.3)."""
import os, sys, subprocess
import numpy as np
KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "audiokit"); sys.path.insert(0, KIT)
from dsp import SR, ns, rng, read_wav, write_wav, place, st, integrated, norm_to, dbg, bp, colored, fades, true_peak  # noqa: E402
from instruments import m2f, pluck, vibes, musicbox, pad, triangle, glock, cymbal, brush  # noqa: E402
from sfx_gen import whoosh, stick_slip, crickets, applause, stroll_step, push_thump  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "public", "sticky")
END, VO = 74.4, 0.3
v = lambda s: s + VO
FF = r"D:\Ricks skill\ffmpeg\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
if not os.path.exists(FF): FF = "ffmpeg"   # CI runner
if FF != "ffmpeg" or not os.path.exists(os.path.join(D, "voice.wav")): subprocess.run([FF, "-y", "-loglevel", "error", "-i", os.path.join(D, "voice.mp3"), "-ar", str(SR), "-ac", "2", os.path.join(D, "voice.wav")], check=True)

# ---- voice
x, sr = read_wav(os.path.join(D, "voice.wav"))
voice = np.zeros((2, ns(END))); place(voice, st(x[0]), VO)
voice = norm_to(voice, -15.0, "integrated")

# ---- music: 104 bpm pizzicato + vibes; the mood follows the picture
B = 60 / 104
music = np.zeros((2, ns(END) + SR * 4)); r = rng(11)
C, F, G, Am, Dm, Em = (48, [60, 64, 67]), (53, [60, 65, 69]), (43, [55, 59, 62]), (45, [57, 60, 64]), (38, [50, 53, 57]), (40, [52, 55, 59])
SECTIONS = [
    (0.0, v(15.0), [C, F, C, G], "bright"),          # the proud chemist, the glue up close
    (v(15.0), v(21.0), [Am, F, Am, G], "lonely"),    # nobody wants it, for years
    (v(21.0), v(29.5), [F, C, Dm, G], "choir"),      # Art in the choir
    (v(29.5), v(42.0), [C, F, C, G], "bright"),      # it stays! notes everywhere at 3M
    (v(42.0), v(54.6), [Am, Em, Am, Dm], "lonely"),  # nobody outside, the flop, the insight
    (v(54.6), END, [C, F, G, C], "march"),           # Boise, the launch, today
]
for a, b, chords, mood in SECTIONS:
    t = a; bar = 0
    while t < b - 0.05:
        root, triad = chords[bar % len(chords)]
        for beat in range(4):
            tb = t + beat * B
            if tb >= b - 0.02: break
            if mood in ("bright", "march", "lonely") and beat in (0, 2):
                place(music, pluck(m2f(root), 0.75 if beat == 0 else 0.55, r, 0.9), tb, 0.9 if mood != "lonely" else 0.6)
            if mood in ("bright", "march") and beat in (1, 3):
                for m in triad: place(music, vibes(m2f(m + 12), 0.33, r, 1.0, damp=0.45), tb, 0.33)
            if mood == "march" and beat in (1, 3): place(music, brush(0.5, r), tb, 0.5)
            if mood == "march" and beat == 0: place(music, glock(m2f(triad[bar % 3] + 24), 0.4, r), tb, 0.4)
            if mood == "lonely" and beat == 1:
                for m in triad: place(music, vibes(m2f(m + 12), 0.28, r, 1.6), tb, 0.28)
        if mood in ("lonely", "choir"):
            place(music, pad([m2f(m) for m in triad] + ([m2f(triad[0] - 12)] if mood == "choir" else []), min(4 * B, b - t), 0.42 if mood == "choir" else 0.32, r, att=0.4, rel=0.7), t, 1.0)
        if mood == "choir":
            for k, m in enumerate(triad): place(music, musicbox(m2f(m + 24), 0.35, r, 1.6), t + k * B, 0.35)
        t += 4 * B; bar += 1
for i, m in enumerate([72, 76, 79, 84]): place(music, glock(m2f(m), 0.6, r), END - 2.4 + 0.12 * i, 0.6)   # end sting
music = music[:, :ns(END)]
music[:, -ns(0.6):] *= np.linspace(1, 0, ns(0.6))[None, :]
music = norm_to(music, integrated(voice) - 10.0, "integrated")

# ---- SFX (level = momentary max vs the voice, in LU)
sfx = np.zeros((2, ns(END))); V = integrated(voice)
def ev(x, t, lu):
    if t < END - 0.05: place(sfx, norm_to(st(x), V + lu, "momentary"), t)
CUTS = [v(4.4), v(6.2), v(8.3), v(15.0), v(21.0), v(29.5), v(34.8), v(39.7), v(42.0), v(45.3), v(51.7), v(54.6), v(62.3), v(67.1), v(69.7)]
for i, c in enumerate(CUTS): ev(whoosh(0.6, rng(100 + i), peak=0.2, f_lo=300, f_hi=1800, tail=0.2), max(0, c - 0.12), -15)
tick = lambda k: fades(bp(colored(ns(0.05), rng(200 + k), 0.3), 1500, 5000) * np.exp(-np.arange(ns(0.05)) / SR / 0.012), 0.001, 0.01)
peel = lambda k, d=0.35: stick_slip(d, 60, rng(300 + k), jitter=0.2)
ev(peel(0, 0.5), v(5.0), -13); ev(push_thump(rng(1)), v(5.9), -11)                          # the paper slides off, hits the floor
ev(peel(1, 0.6), v(14.2), -12)                                                                # micro: the sheet lets go
for k in range(9): ev(tick(k), v(18.9) + k * 0.23, -16)                                       # calendar pages, "for years"
ev(whoosh(0.5, rng(5), peak=0.15, f_lo=600, f_hi=3000, tail=0.15), v(26.6), -16)              # the bookmark falls
ev(triangle(0.6, rng(6), 1.0, f=1760), v(31.8), -13)                                          # "stayed"
ev(peel(2), v(32.9), -13)                                                                     # peels off clean
ev(peel(3, 0.15), v(36.0), -15); ev(push_thump(rng(7)), v(38.9), -14)                         # notes on reports, the boss sticks one back
for k in range(24): ev(tick(20 + k), v(40.0) + 1.8 * (k / 24) ** 0.8, -18)                     # notes popping all over 3M
ev(crickets(3.0, rng(8)), v(42.2), -19); ev(crickets(1.6, rng(9)), v(50.2), -19)             # nobody outside / nobody bought one
ev(applause(4.5, rng(10), people=40), v(59.9), -14)                                           # nine out of ten
for k in range(16): ev(whoosh(0.3, rng(400 + k), peak=0.1, f_lo=900, f_hi=4000, tail=0.1), v(58.7) + 0.32 * k, -21)   # notes fluttering
for k in range(30): ev(tick(60 + k), v(63.2) + 3.4 * (k / 30) ** 0.9, -18)                     # the wall fills up
ev(cymbal(0.5, rng(11), 2.0, bright=0.8), v(66.0), -15)                                       # "Post-it Notes"
ev(whoosh(0.7, rng(12), peak=0.12, f_lo=500, f_hi=2500, tail=0.2), v(71.6), -15); ev(tick(99), v(72.6), -13)   # the last note lets go

mix = voice + music + sfx
pk = true_peak(mix)
if pk > -1.0: mix *= dbg(-1.0 - pk)
out = os.path.join(D, "mix.wav"); write_wav(out, mix, 16)
print(f"voice {integrated(voice):.1f}  music {integrated(music):.1f}  sfx {integrated(sfx):.1f}  mix {integrated(mix):.1f} LUFS  peak {true_peak(mix):.1f} dBTP -> {out}")
