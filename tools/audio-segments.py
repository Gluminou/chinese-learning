# Finds the spoken parts of a CD track, to cut it into lines.
#   python3 tools/audio-segments.py track.mp3 [gap_seconds]
# Prints each spoken part (start, end, length), a rough syllable count and the pitch every 40 ms
# (Hz, "." = silence), so each part can be matched to its line by length and by tones.
# Needs ffmpeg and numpy.
import subprocess, sys
import numpy as np

f = sys.argv[1]; gap = float(sys.argv[2]) if len(sys.argv) > 2 else 0.6
raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768; sr = 16000; hop = 160; win = 400
e = np.array([np.sqrt(np.mean(x[i:i + win] ** 2)) for i in range(0, len(x) - win, hop)])
on = 20 * np.log10(e + 1e-9) > -38
parts = []; i = 0
while i < len(on):
    if on[i]:
        j = i
        while j < len(on) and on[j]: j += 1
        a, b = i * hop / sr, j * hop / sr
        if parts and a - parts[-1][1] < gap: parts[-1][1] = b
        else: parts.append([a, b])
        i = j
    else: i += 1
parts = [p for p in parts if p[1] - p[0] > 0.2]

def yin(buf):
    W = len(buf) // 2; maxT = int(sr / 65); minT = int(sr / 550)
    if np.sqrt(np.mean(buf ** 2)) < .01: return 0
    d = np.array([np.sum((buf[:W] - buf[t:t + W]) ** 2) for t in range(maxT + 1)])
    c = np.ones_like(d); run = np.cumsum(d[1:]); c[1:] = d[1:] * np.arange(1, maxT + 1) / np.maximum(run, 1e-9)
    for t in range(minT, maxT):
        if c[t] < .15:
            while t + 1 < maxT and c[t + 1] < c[t]: t += 1
            return sr / t
    return 0

env = np.convolve(e, np.ones(7) / 7, 'same')
for a, b in parts:
    seg = env[int(a * sr / hop):int(b * sr / hop)]; thr = seg.max() * .25
    peaks = sum(1 for k in range(4, len(seg) - 4) if seg[k] > thr and seg[k] == seg[k - 4:k + 5].max())
    pitch = []
    for t in np.arange(a, b, .04):
        v = yin(x[int(t * sr):int(t * sr) + 1024]); pitch.append(str(round(v)) if v else '.')
    print(f"{a:6.2f} {b:6.2f}  {b - a:4.2f}s  ~{peaks} syl  {' '.join(pitch)}")
