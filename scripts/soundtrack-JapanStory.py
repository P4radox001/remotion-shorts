"""JapanStory soundtrack: edge-tts voice laid out paragraph by paragraph on the video clock (same LEAD/GAPS as JapanStory.tsx)
+ an original light score by mood + synthesized SFX on beats -> public/japan/mix.wav (48 kHz). Nothing is sampled."""
import os, sys, json, subprocess
import numpy as np
KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "audiokit"); sys.path.insert(0, KIT)
from dsp import SR, ns, rng, read_wav, write_wav, place, st, integrated, norm_to, dbg, bp, colored, fades, true_peak  # noqa: E402
from instruments import m2f, pluck, vibes, musicbox, pad, triangle, glock, cymbal, brush  # noqa: E402
from sfx_gen import whoosh, clink, bubbles, stroll_step, push_thump, hammer_hit, crickets  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "public", "japan")
FF = r"D:\Ricks skill\ffmpeg\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
if os.path.exists(FF): subprocess.run([FF, "-y", "-loglevel", "error", "-i", os.path.join(D, "voice.mp3"), "-ar", str(SR), "-ac", "2", os.path.join(D, "voice.wav")], check=True)

# ---- the video clock (mirror of JapanStory.tsx)
WR = json.load(open(os.path.join(D, "words.json"))); P = json.load(open(os.path.join(D, "paras.json")))
LEAD, GAPS, TAIL = 0.6, [1.4, 1.2, 2.0, 0.9, 1.6, 2.2, 1.4, 1.3, 1.4], 2.6
PV = []
for k, (a, b, _) in enumerate(P): PV.append(PV[k - 1] + (P[k - 1][1] - P[k - 1][0]) + GAPS[k - 1] if k else LEAD)
END = round((PV[-1] + P[-1][1] - P[-1][0] + TAIL) * 30) / 30
def v(w):
    k = max(i for i in range(len(P)) if w >= P[i][0] - 0.05) if w >= P[0][0] - 0.05 else 0
    return PV[k] + (w - P[k][0])
vw = lambda i: v(WR[i][0])

# ---- voice: each paragraph cut from voice.wav and placed at its video start
x, sr = read_wav(os.path.join(D, "voice.wav")); x = st(x[0]) if x.ndim == 2 else st(x)
voice = np.zeros((2, ns(END)))
for k, (a, b, _) in enumerate(P):
    s0, s1 = ns(max(0, a - 0.05)), min(x.shape[1], ns(b + 0.3))
    seg = x[:, s0:s1].copy(); seg[:, -ns(0.05):] *= np.linspace(1, 0, ns(0.05))[None, :]
    place(voice, seg, PV[k] - 0.05)
voice = norm_to(voice, -15.0, "integrated")

# ---- music: 100 bpm pizzicato + vibes; sly-bright in the office, lonely in the window seat and the room
B = 60 / 100
music = np.zeros((2, ns(END) + SR * 4)); r = rng(21)
C, F, G, Am, Dm, Em = (48, [60, 64, 67]), (53, [60, 65, 69]), (43, [55, 59, 62]), (45, [57, 60, 64]), (38, [50, 53, 57]), (40, [52, 55, 59])
SECTIONS = [
    (0.0, PV[3] - 0.4, [C, F, C, G], "bright"),          # Dan, the law, fired and back
    (PV[3] - 0.4, PV[4], [Am, Dm, Am, Em], "sly"),        # "a quieter way"
    (PV[4], PV[6], [Am, F, Am, G], "lonely"),             # window seat, expulsion room
    (PV[6], PV[8], [Am, Dm, Am, Em], "sly"),              # the clean resignation, the report
    (PV[8], PV[9], [C, F, G, C], "march"),                # the courts side with workers
    (PV[9], END, [Am, F, Am, G], "lonely"),               # very, very bored
]
for a, b, chords, mood in SECTIONS:
    t = a; bar = 0
    while t < b - 0.05:
        root, triad = chords[bar % len(chords)]
        for beat in range(4):
            tb = t + beat * B
            if tb >= b - 0.02: break
            if mood != "lonely" or beat == 0:
                if beat in (0, 2): place(music, pluck(m2f(root), 0.75 if beat == 0 else 0.55, r, 0.9), tb, 0.9 if mood != "lonely" else 0.55)
            if mood in ("bright", "march") and beat in (1, 3):
                for m in triad: place(music, vibes(m2f(m + 12), 0.33, r, 1.0, damp=0.45), tb, 0.33)
            if mood == "sly" and beat in (1, 3): place(music, pluck(m2f(triad[(bar + beat) % 3] + 12), 0.45, r, 0.5, bright=0.7), tb + B * 0.5, 0.45)
            if mood == "march" and beat in (1, 3): place(music, brush(0.5, r), tb, 0.5)
            if mood == "march" and beat == 0: place(music, glock(m2f(triad[bar % 3] + 24), 0.4, r), tb, 0.4)
        if mood == "lonely":
            place(music, pad([m2f(m) for m in triad], min(4 * B, b - t), 0.32, r, att=0.4, rel=0.7), t, 1.0)
            place(music, musicbox(m2f(triad[bar % 3] + 24), 0.3, r, 1.6), t + 2 * B, 0.3)
        t += 4 * B; bar += 1
for i, m in enumerate([69, 72, 76, 81]): place(music, glock(m2f(m), 0.55, r), END - 2.2 + 0.14 * i, 0.55)   # end sting
music = music[:, :ns(END)]
music[:, -ns(0.6):] *= np.linspace(1, 0, ns(0.6))[None, :]
music = norm_to(music, integrated(voice) - 10.0, "integrated")

# ---- SFX (level = momentary max vs the voice, in LU)
sfx = np.zeros((2, ns(END))); V = integrated(voice)
def ev(s, t, lu):
    if 0 <= t < END - 0.05: place(sfx, norm_to(st(s), V + lu, "momentary"), t)
CUTS = [vw(10), vw(19), PV[1], vw(31), vw(54), PV[2], vw(66), vw(73), PV[3] - 0.4, PV[4], vw(102), PV[5], vw(126), vw(135), PV[6], PV[7], vw(172), PV[8], PV[9]]
for i, c in enumerate(CUTS): ev(whoosh(0.6, rng(100 + i), peak=0.2, f_lo=300, f_hi=1800, tail=0.2), max(0, c - 0.12), -16)
tick = lambda k: fades(bp(colored(ns(0.05), rng(200 + k), 0.3), 1500, 5000) * np.exp(-np.arange(ns(0.05)) / SR / 0.012), 0.001, 0.01)
ding = lambda k, f=1320.0: triangle(0.6, rng(300 + k), 1.0, f=f)
ev(clink(rng(1), dur=0.15), vw(5) + 0.1, -12); ev(bubbles(0.5, rng(2), 40, f_lo=400, f_hi=1800), vw(5) + 0.25, -17)   # the mug tips, coffee spills
ev(ding(0), vw(23), -14)                                                          # TOKYO
ev(ding(1, 1100), vw(32), -14)                                                    # ARTICLE 16
ev(push_thump(rng(3)), vw(57), -10)                                               # INVALID stamps on
for k in range(5): ev(stroll_step(rng(400 + k)), vw(64) + 0.3 + 0.42 * k, -18)    # Dan walks out
ev(hammer_hit(rng(4), 0.8), vw(70), -9)                                           # gavel
for k in range(4): ev(stroll_step(rng(410 + k)), vw(73) + 0.42 * k, -18)          # Dan walks back in
ev(ding(2, 1760), vw(78), -13)                                                    # BACK PAY
ev(glock(m2f(84), 0.6, rng(5)), vw(84), -14)                                      # the idea
ev(crickets(3.0, rng(6)), vw(107), -20)                                           # no meetings, no emails
hum = lambda d, k: fades(0.6 * bp(colored(ns(d), rng(500 + k), 0.0), 95, 130) + 0.4 * bp(colored(ns(d), rng(510 + k), 0.0), 2000, 4000) * 0.15, 0.3, 0.5)
ev(hum(PV[6] - PV[5], 0), PV[5], -24); ev(hum(END - PV[9], 1), PV[9], -24)         # the fluorescent tube in the expulsion room
for k in range(16): ev(tick(k), vw(126) + 8.0 * (k / 16), -18)                    # pointless forms pile up
ev(whoosh(0.5, rng(7), peak=0.15, f_lo=600, f_hi=3000, tail=0.15), vw(146) - 0.2, -16)   # the letter slides over
ev(push_thump(rng(8)), vw(150), -10)                                              # APPROVED stamp
ev(whoosh(0.7, rng(9), peak=0.12, f_lo=500, f_hi=2500, tail=0.2), PV[7], -16)     # newspaper
ev(hammer_hit(rng(10), 1.0), vw(186), -8); ev(cymbal(0.4, rng(11), 1.6, bright=0.8), vw(186) + 0.05, -16)   # courts side with workers

mix = voice + music + sfx
pk = true_peak(mix)
if pk > -1.0: mix *= dbg(-1.0 - pk)
out = os.path.join(D, "mix.wav"); write_wav(out, mix, 16)
print(f"END {END:.2f}  voice {integrated(voice):.1f}  music {integrated(music):.1f}  sfx {integrated(sfx):.1f}  mix {integrated(mix):.1f} LUFS  peak {true_peak(mix):.1f} dBTP -> {out}")
