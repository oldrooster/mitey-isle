# Listens to the finished loops the way the game plays them: puts the pieces back together, goes round the join, and asks
# whether the join stands out from the track's own bar changes.     python3 tools/music/check.py [name...]
import json, os, subprocess, sys
import numpy as np
SR, LAP = 44100, .15; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); M = json.load(open(f'{root}/src/core/tracks.json')); bad = 0
dec = lambda f: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32)
for name in sys.argv[1:] or M:
    c = M[name]; n = len(c) - 1; P = [dec(f'{root}/public/music/{name}/{k}.mp3') for k in range(n)]; lap = int(LAP * SR); worst = 1; parts = []
    for k in range(n): # both sides of every piece boundary must hold the same sound
        L = round((c[k + 1] - c[k]) * SR); a = P[k][lap + L - 2000:lap + L + 2000]; b = P[(k + 1) % n][lap - 2000:lap + 2000]; worst = min(worst, float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))); parts.append(P[k][lap:lap + L])
    x = np.concatenate(parts); N = len(x); xx = np.concatenate([x[-SR * 10:], x, x[:SR * 10]]); info = json.load(open(f'{root}/tools/music/loops.json'))[name]; per = N / info['beats']; W = int(per) // 2; w = np.hanning(W)
    feat = lambda s: np.log1p(np.array([z.sum() for z in np.array_split(np.abs(np.fft.rfft(xx[s:s + W] * w))[:W // 4], 48)]))
    def step(t): # change of sound over the beat line, change of loudness, and the sharpest click close to it
        s = int(SR * 10 + t); A = np.mean([feat(s - W * i) for i in (1, 2, 3, 4)], 0); B = np.mean([feat(s + W * i) for i in (0, 1, 2, 3)], 0); r = lambda q: np.sqrt(np.mean(q ** 2) + 1e-9); z = np.abs(np.diff(xx[s - 1500:s + 600], 3)).max(); return np.linalg.norm(A - B), abs(20 * np.log10(r(xx[s:s + 2 * W]) / r(xx[s - 2 * W:s]))), z
    bars = np.array([step(i * per * 4) for i in range(info['beats'] // 4)]); pct = [int(100 * np.mean(bars[1:, i] < bars[0, i])) for i in range(3)]; ok = worst > .97 and max(pct) < 98; bad += not ok
    print(f'{name:8} {N / SR:6.1f}s  pieces agree {worst:.3f}  | join vs its own bar lines (percentile): sound {pct[0]:3} loudness {pct[1]:3} ({bars[0, 1]:.1f} dB) click {pct[2]:3} | {"ok" if ok else "LOOK"}')
print('bad:', bad)
