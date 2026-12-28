# Turns a raw take into a seamless loop, cut into short overlapping pieces the game can stream:
#   python3 tools/music/loop.py take.mp3 cove 96 [seam.wav]        (needs numpy and ffmpeg)
# LEVEL=-21.5 makes it quieter than the usual -19 (the cove is), BARS=40 forces its length.
# The loop starts on a beat, lasts whole 4-bar phrases, and is as long as it can be while the music either side of the join
# still matches in harmony, tone and rhythm. Half a beat of blend hides the join. Pieces overlap, so MP3 padding never shows.
import json, os, subprocess, sys
import numpy as np
src, name, bpm0 = sys.argv[1], sys.argv[2], float(sys.argv[3]); SR = 44100; PIECE, LAP = 20.0, .15; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2); m = x.mean(1)
H, W = 441, 2048  # 10 ms steps
fr = 1 + (len(m) - W) // H; win = np.hanning(W).astype(np.float32); S = np.empty((fr, W // 2 + 1), np.float32)
for i in range(0, fr, 2000): j = np.arange(i, min(fr, i + 2000)); S[i:i + 2000] = np.abs(np.fft.rfft(m[j[:, None] * H + np.arange(W)] * win, axis=1))
f = np.fft.rfftfreq(W, 1 / SR); band = np.clip((np.log2(np.maximum(f, 40) / 40) * 4).astype(int), 0, 35); B = np.stack([S[:, band == b].sum(1) for b in range(36) if (band == b).any()], 1); L = np.log1p(B * 4)
on = np.maximum(np.diff(L, axis=0, prepend=L[:1]), 0).sum(1); on = on - np.convolve(on, np.ones(41) / 41, 'same'); on = np.maximum(on, 0); on /= on.std()
# harmony: longer windows, folded to 12 notes
W2 = 8192; H2 = H * 5; n2 = 1 + (len(m) - W2) // H2; C = np.empty((n2, 12)); f2 = np.fft.rfftfreq(W2, 1 / SR); ok = (f2 > 80) & (f2 < 2500); pc = np.round(12 * np.log2(f2[ok] / 440)).astype(int) % 12; fold = np.eye(12)[pc]; w2 = np.hanning(W2)
for i in range(0, n2, 500): j = np.arange(i, min(n2, i + 500)); C[i:i + 500] = np.sqrt(np.abs(np.fft.rfft(m[j[:, None] * H2 + np.arange(W2)] * w2, axis=1))[:, ok]) @ fold
C /= np.linalg.norm(C, axis=1, keepdims=True) + 1e-9
# tempo, from how well the beats line up over lags of 16 to 128 beats
def score(b):
    p = 6000 / b; s = 0
    for k in (16, 32, 64, 128): l = p * k; a = int(l); t = l - a; q = on[a + 1:] if a + 1 < fr else on[:0]; r = on[a:a + len(q)]; s += np.mean(on[:len(q)] * (r * (1 - t) + q * t))
    return s
g = np.arange(bpm0 * .95, bpm0 * 1.05, .02); bpm = g[np.argmax([score(b) for b in g])]; per = 6000 / bpm
phase = max(np.arange(0, per, .5), key=lambda p: sum(on[np.minimum(fr - 1, np.round(np.arange(p, fr - 1, per)).astype(int) + d)].sum() for d in (-1, 0, 1)))
beats = np.arange(phase, fr - 1, per); nb = len(beats)
rms = np.array([np.sqrt(np.mean(m[int(b * H):int((b + per * 4) * H)] ** 2) + 1e-12) for b in beats[:-4]]); db = 20 * np.log10(rms); med = np.median(db); good = np.convolve(db > med - 3.5, np.ones(4), 'same') >= 3; first = int(np.argmax(good)); last = len(good) - 1 - int(np.argmax(good[::-1]))
# what each quarter beat sounds like: harmony, tone, rhythm
q = np.arange(0, nb * 4) * per / 4 + phase; iq = np.minimum(fr - 1, q.astype(int)); T = np.stack([L[iq + d].T for d in (0, 3, 6) if (iq + d).max() < fr] or [L[iq].T]).mean(0).T; T = T - T.mean(0); T /= T.std(0) + 1e-6; T /= np.sqrt(T.shape[1]); R = np.array([on[max(0, i - 2):i + 3].max() for i in iq]); R /= R.std(); K = C[np.minimum(n2 - 1, np.maximum(0, (iq * H + H2 - W2 // 2) // H2))]
def match(a, b): # how unlike the music is around beats a and b: two bars before, three after
    lo, hi = -32, 48; i, j = np.arange(a * 4 + lo, a * 4 + hi), np.arange(b * 4 + lo, b * 4 + hi); k = (i >= 0) & (j < len(q)); i, j = i[k], j[k]; return 9 * np.mean(1 - (K[i] * K[j]).sum(1)) + np.mean(np.linalg.norm(T[i] - T[j], axis=1)) + .5 * np.mean(np.abs(R[i] - R[j]))
full = last - first; best = []
for a in range(first, first + int(nb * .4)):
    for n in range(16 * int(full * .45 // 16), last - a + 1, 16):
        if a + n + 8 < nb: best.append((match(a, a + n) + 3 * (1 - n / full), a, n))
if os.environ.get('BARS'): best = [b for b in best if b[2] == 4 * int(os.environ['BARS'])]  # to force a length
best.sort(); typical = np.median([b[0] for b in best])
# line the two points up to the sample: the start of the beat first, then the waveform itself
def env(c, r): s = m[c - r:c + r]; e = np.convolve(np.abs(np.diff(s, prepend=s[0])), np.ones(64) / 64, 'same'); return np.maximum(np.diff(e[::16], prepend=e[0]), 0)
def join(a, n):
    i, j = int(beats[a] * H), int(beats[a + n] * H); r, D = int(.4 * SR), 120; A, e = env(i, r), env(j, r + D * 16); c = [np.dot(A, e[d:d + len(A)]) for d in range(2 * D + 1)]; j += (int(np.argmax(c)) - D) * 16
    P = m[i - 2000:i + 6000]; c = np.correlate(m[j - 2000 - 300:j + 6000 + 300], P, 'valid'); return i, j + int(np.argmax(c)) - 300, c.max() / (np.linalg.norm(P) * np.linalg.norm(m[j - 2000:j + 6000]) + 1e-9)
cost, a, n = best[0]; i, j, wave = join(a, n); X = int(per * H / 2)
# blend over the half beat before the join, then make the start of that beat the first thing heard
i0, j0 = max(0, i - 64), j - 64 - max(0, 64 - i); out = x[i0:j0].copy(); t = np.linspace(0, 1, X)[:, None]; h = min(X, i0)
if h > SR * .05: t = np.linspace(0, 1, h)[:, None]; rho = np.clip(np.mean(x[i0 - h:i0] * x[j0 - h:j0]) / (np.sqrt(np.mean(x[i0 - h:i0] ** 2) * np.mean(x[j0 - h:j0] ** 2)) + 1e-9), 0, 1); out[-h:] = (x[j0 - h:j0] * np.cos(t * np.pi / 2) + x[i0 - h:i0] * np.sin(t * np.pi / 2)) / np.sqrt(1 + rho * 2 * np.cos(t * np.pi / 2) * np.sin(t * np.pi / 2))
gain = 10 ** (float(os.environ.get('LEVEL', -19)) / 20) / np.sqrt(np.mean(out ** 2)); gain = min(gain, .97 / np.abs(out).max()); out *= gain
N = len(out); lap = int(LAP * SR); cnt = round(N / SR / PIECE); cut = [round(k * N / cnt) for k in range(cnt + 1)]; d = f'{root}/public/music/{name}'; os.makedirs(d, exist_ok=True); [os.remove(f'{d}/{q}') for q in os.listdir(d)]
for k in range(cnt): seg = out[np.arange(cut[k] - lap, cut[k + 1] + lap) % N]; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', f'{d}/{k}.mp3'], input=seg.astype(np.float32).tobytes(), check=True)
man = f'{root}/src/core/tracks.json'; M = json.load(open(man)) if os.path.exists(man) else {}; M[name] = [round(c / SR, 5) for c in cut]; json.dump(dict(sorted(M.items())), open(man, 'w'), separators=(',', ':'))
man = f'{root}/tools/music/loops.json'; M = json.load(open(man)) if os.path.exists(man) else {}; M[name] = {'bpm': round(float(bpm), 2), 'beats': int(n), 'from': round(i / SR, 3), 'to': round(j / SR, 3), 'match': round(float(match(a, a + n)), 2)}; json.dump(dict(sorted(M.items())), open(man, 'w'), indent=1)
if len(sys.argv) > 4: s = np.concatenate([out[-8 * SR:], out[:8 * SR]]); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', sys.argv[4]], input=s.tobytes(), check=True)
print(f'{name}: {bpm:.2f} bpm (asked {bpm0:g}), {n // 4} bars, {(j - i) / H / per:.3f} beats, loop {N / SR:.1f}s of {len(x) / SR:.1f}s ({100 * N / len(x):.0f}%), from {i / SR:.1f}s, match {match(a, a + n):.2f} (typical {typical:.2f}), wave {wave:.2f}, usable {beats[first] / 100:.0f}-{beats[last] / 100:.0f}s, {cnt} pieces')
