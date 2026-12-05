# Per-frame mouth openness from a voice wav (16-bit PCM): RMS per frame -> 0..1, light smoothing.
# usage: python scripts/talk_env.py voice.wav out.json [fps]   (also prints the speech/silence segments)
import array, json, math, sys, wave

src, out = sys.argv[1], sys.argv[2]
fps = int(sys.argv[3]) if len(sys.argv) > 3 else 30
with wave.open(src) as w:
    assert w.getsampwidth() == 2, "16-bit PCM only"
    ch, sr = w.getnchannels(), w.getframerate()
    a = array.array("h", w.readframes(w.getnframes()))
mono = a[::ch]
hop = sr / fps
rms = []
for i in range(int(len(mono) / hop)):
    seg = mono[int(i * hop):int((i + 1) * hop)]
    rms.append(math.sqrt(sum(x * x for x in seg) / max(1, len(seg))))
peak = sorted(rms)[int(0.95 * len(rms))] or 1
env, prev = [], 0.0
for r in rms:
    v = min(1.0, max(0.0, (r / peak - 0.08) / 0.92)) ** 0.7  # gate the noise floor, lift quiet syllables
    prev = v if v > prev else prev * 0.55 + v * 0.45            # fast open, softer close
    env.append(round(prev, 3))
json.dump({"fps": fps, "talk": env}, open(out, "w"))
print(f"{len(env)} frames = {len(env) / fps:.2f} s")
on, start = False, 0
for i, v in enumerate(env + [0]):
    if v > 0.08 and not on: on, start = True, i
    elif v <= 0.08 and on and all(x <= 0.08 for x in env[i:i + 6]): on = False; print(f"  speech {start / fps:.2f}-{i / fps:.2f} s")
