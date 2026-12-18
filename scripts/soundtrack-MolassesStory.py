"""MolassesStory soundtrack: the edge-tts voice runs unbroken from 0.1 s (same clock as MolassesStory.tsx) + an original
score by section that never drops out + synthesized SFX on the beats -> public/molasses/mix.wav (48 kHz, ~-14 LUFS)."""
import os, sys, json, subprocess, shutil
import numpy as np
KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "audiokit"); sys.path.insert(0, KIT)
from dsp import SR, ns, rng, read_wav, write_wav, place, st, integrated, norm_to, dbg, bp, colored, fades, true_peak  # noqa: E402
from instruments import m2f, pluck, vibes, musicbox, pad, glock, brush, cymbal  # noqa: E402
from sfx_gen import whoosh, clink, bubbles, bolt_snap, splash_big, water_bed, chain_groan, wood_crack, push_thump, bird_chirps, breeze, stroll_step  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "public", "molasses")
FF = r"D:\Ricks skill\ffmpeg\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
FF = FF if os.path.exists(FF) else shutil.which("ffmpeg")
subprocess.run([FF, "-y", "-loglevel", "error", "-i", os.path.join(D, "voice.mp3"), "-ar", str(SR), "-ac", "2", os.path.join(D, "voice.wav")], check=True)

WR = json.load(open(os.path.join(D, "words.json")))
w = lambda i: WR[i][0]
END = round((WR[-1][0] + WR[-1][2] + 0.3) * 30) / 30
T_BURST = w(101)

# ---- voice: as recorded, from the first frame
x, sr = read_wav(os.path.join(D, "voice.wav")); x = st(x[0]) if x.ndim == 2 else st(x)
voice = np.zeros((2, ns(END))); place(voice, x[:, :ns(END)], 0.0)
voice = norm_to(voice, -15.0, "integrated")

# ---- music: 112 bpm; sly pizzicato for the scheme, a low pulse for the disaster, a cold pad for the stuck, bright to end
B = 60 / 112
music = np.zeros((2, ns(END) + SR * 4)); r = rng(31)
C, F, G, Am, Dm, Em, E = (48, [60, 64, 67]), (53, [60, 65, 69]), (43, [55, 59, 62]), (45, [57, 60, 64]), (38, [50, 53, 57]), (40, [52, 55, 59]), (40, [52, 56, 59])
SECTIONS = [
    (0.0, w(15), [Am, Am, E, E], "tense"),         # hook: the wave in the street
    (w(15), w(94), [C, Am, F, G], "sly"),          # the tank, the money guy, the test, the leaks, the paint
    (w(94), w(139), [Am, Dm, E, Am], "tense"),     # the burst and the wave
    (w(139), w(167), [F, C, G, C], "sly"),         # luckily / unluckily / honey
    (w(167), w(198), [Am, F, Dm, E], "cold"),      # stuck, rescue
    (w(198), END, [C, F, G, C], "bright"),         # the harbor, the rule, the sweet street
]
for a, b, chords, mood in SECTIONS:
    t = a; bar = 0
    while t < b - 0.02:
        root, triad = chords[bar % len(chords)]
        for beat in range(4):
            tb = t + beat * B
            if tb >= b - 0.02: break
            if mood in ("sly", "bright") and beat in (0, 2): place(music, pluck(m2f(root), 0.75 if beat == 0 else 0.55, r, 0.9), tb, 0.85)
            if mood == "sly" and beat in (1, 3): place(music, pluck(m2f(triad[(bar + beat) % 3] + 12), 0.45, r, 0.5, bright=0.7), tb + B * 0.5, 0.45)
            if mood == "bright" and beat in (1, 3):
                for m in triad: place(music, vibes(m2f(m + 12), 0.33, r, 1.0, damp=0.45), tb, 0.33)
            if mood == "tense":   # eighth-note low pulse + brush
                for h in (0, 0.5): place(music, pluck(m2f(root - 12), 0.8, r, 0.4), tb + h * B, 0.8)
                if beat in (1, 3): place(music, brush(0.5, r), tb, 0.5)
        if mood in ("cold", "tense"):
            place(music, pad([m2f(m) for m in triad], min(4 * B, b - t), 0.3 if mood == "cold" else 0.2, r, att=0.3, rel=0.6), t, 1.0)
        if mood == "cold": place(music, musicbox(m2f(triad[bar % 3] + 24), 0.3, r, 1.6), t + 2 * B, 0.3)
        t += 4 * B; bar += 1
for i, m in enumerate([72, 76, 79, 84]): place(music, glock(m2f(m), 0.5, r), END - 1.6 + 0.12 * i, 0.5)   # end sting
music = music[:, :ns(END)]
music = norm_to(music, integrated(voice) - 11.0, "integrated")

# ---- SFX (level = momentary max vs the voice, in LU)
sfx = np.zeros((2, ns(END))); V = integrated(voice)
def ev(s, t, lu):
    if 0 <= t < END - 0.05: place(sfx, norm_to(st(s), V + lu, "momentary"), t)
CUTS = [w(i) for i in (15, 34, 49, 73, 78, 94, 102, 119, 139, 145, 150, 167, 191, 198, 204, 219)]
for i, c in enumerate(CUTS): ev(whoosh(0.6, rng(100 + i), peak=0.2, f_lo=300, f_hi=1800, tail=0.2), max(0, c - 0.12), -16)
ev(water_bed(3.4, rng(1), close=1.0, slosh_rate=1.6), 0.0, -12)                           # hook: the wave roaring in
for k in range(6): ev(stroll_step(rng(10 + k)), 0.2 + 0.28 * k, -16)                      # running feet
for k in range(3): ev(clink(rng(20 + k), dur=0.15), w(47) + 0.08 * k, -13)                # coins: the money guy
ev(bubbles(1.2, rng(2), 30, f_lo=500, f_hi=2200), w(63), -16)                              # the bucket of water
for k in range(8): ev(bubbles(0.12, rng(30 + k), 6, f_lo=250, f_hi=900), w(73) + 0.34 * k, -18)   # drips
ev(breeze(1.4, rng(3), level=0.8, bright=1400), w(85), -20)                                 # the paint roller
for k in range(7): ev(bolt_snap(rng(40 + k)), T_BURST - 0.35 + 0.07 * k, -8)              # rivets go like gunshots
ev(wood_crack(rng(4)), T_BURST + 0.05, -8)
ev(splash_big(rng(5)), T_BURST + 0.15, -7)
ev(water_bed(9.0, rng(6), close=1.0, slosh_rate=1.2), T_BURST + 0.3, -13)                 # the wave rolls
ev(wood_crack(rng(7)), w(120), -9)                                                          # building shoved
ev(chain_groan(1.4, rng(8), i0=0.5, i1=1.0), w(125), -10)                                   # steel bends
ev(water_bed(3.0, rng(9), close=0.6, slosh_rate=0.3), w(145), -18)                          # the slow, sticky sheet
for k in range(4): ev(bubbles(0.35, rng(50 + k), 8, f_lo=120, f_hi=500), w(146) + 0.45 * k, -15)   # feet sucked in
ev(glock(m2f(88), 0.6, rng(11)), w(159), -16)                                               # warm: it pours
ev(clink(rng(12), dur=0.2), w(164), -12)                                                    # cold: the spoon stands
for k in range(6): ev(bubbles(0.4, rng(60 + k), 6, f_lo=100, f_hi=400), w(184) + 0.55 * k, -16)   # pulling, sinking
ev(water_bed(2.0, rng(13), close=0.8, slosh_rate=0.6), w(191), -15)                         # rescuers wading
ev(bird_chirps(1.8, rng(14), density=0.4), w(198) + 0.2, -20)                               # gulls over the harbor
ev(push_thump(rng(15)), w(218), -10)                                                        # APPROVED stamp
ev(bird_chirps(3.5, rng(16), density=0.5), w(219), -20); ev(breeze(3.5, rng(17), level=0.6), w(219), -24)   # summer street

mix = voice + music + sfx
mix = norm_to(mix, -14.0 + 6.4, "integrated")   # dsp.integrated reads ~6.2 dB hotter than ffmpeg ebur128: -14 LUFS real
thr, ceil = 0.62, 0.8   # soft limiter: keep the true peak near -2 dBTP at -14 LUFS
a = np.abs(mix); over = a > thr
mix[over] = np.sign(mix[over]) * (thr + (ceil - thr) * np.tanh((a[over] - thr) / (ceil - thr)))
out = os.path.join(D, "mix.wav"); write_wav(out, mix, 16)
print(f"END {END:.2f}  voice {integrated(voice):.1f}  music {integrated(music):.1f}  sfx {integrated(sfx):.1f}  mix {integrated(mix):.1f} LUFS  peak {true_peak(mix):.1f} dBTP -> {out}")
