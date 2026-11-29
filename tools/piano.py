#!/usr/bin/env python3
"""Render the piano samples for the Khan battle music (src/assets/piano/pNN.mp3).

The piano is modelled, not recorded, so there is nothing to license: each note is a sum of string partials
with piano inharmonicity, a hammer that strikes 1/7.5 of the way along the string (it shapes which partials
sound), brighter partials dying faster, a two-stage decay (prompt sound, then aftersound), two or three
slightly detuned unison strings that beat against each other, a felt hammer thump and a short soundboard
body. One sample every 6 semitones; the game shifts each by up to 3 semitones (47-music.js).

    python3 tools/piano.py          # needs numpy, scipy and ffmpeg (libmp3lame)
"""
import os, subprocess, tempfile
import numpy as np
import scipy.io.wavfile as wavfile
import scipy.signal as ss

SR = 44100
NOTES = list(range(36, 91, 6))            # C2 F#2 C3 ... F#6
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'piano')
rng = np.random.default_rng(7)


def note(m):
    f0 = 440 * 2 ** ((m - 69) / 12)
    dur = 3.0 if m <= 48 else 2.5 if m <= 66 else 2.0 if m <= 78 else 1.6
    t = np.arange(int(SR * dur)) / SR
    B = 3e-5 * 2 ** ((m - 36) / 12 * .75)                   # inharmonicity grows up the keyboard
    t60 = 14 * (65 / f0) ** .6                              # long bass, short treble
    strings = [0.0] if m < 40 else [-.6, .7] if m < 52 else [-.8, .05, .9]
    y = np.zeros_like(t)
    n = 1
    while True:
        fn = n * f0 * np.sqrt(1 + B * n * n)
        if fn > 11000 or n > 48:
            break
        a = abs(np.sin(np.pi * n / 7.5)) / n ** 1.05          # strike point and string stiffness
        a *= np.exp(-(fn / 4200) ** 1.6)                      # felt hammer: soft highs
        tn = t60 / (1 + 2.5 * (fn / 2200) ** 1.4) / 6.9         # T60 -> time constant, highs die first
        env = .55 * np.exp(-t / (tn * .35)) + .45 * np.exp(-t / (tn * 1.5))
        for c in strings:
            ph = rng.uniform(0, 2 * np.pi)
            y += a * env * np.sin(2 * np.pi * fn * 2 ** (c / 1200) * t + ph) / len(strings)
        n += 1
    # hammer thump: a short low noise burst
    k = int(SR * .012)
    thump = rng.standard_normal(k) * np.exp(-np.arange(k) / (SR * .003))
    b, a2 = ss.butter(2, min(.99, (2.5 * f0 + 400) / (SR / 2)))
    y[:k] += ss.lfilter(b, a2, thump) * .12 * np.max(np.abs(y[:2000]))
    # soundboard body: a short decaying resonance
    L = int(SR * .09)
    ir = rng.standard_normal(L) * np.exp(-np.arange(L) / (SR * .018))
    b, a2 = ss.butter(2, [120 / (SR / 2), 3500 / (SR / 2)], 'band')
    ir = ss.lfilter(b, a2, ir)
    y = y + .25 * ss.fftconvolve(y, ir)[:len(y)] / np.sqrt(np.sum(ir ** 2))
    # 2 ms attack, fade at the end, the same loudness for every sample
    y[:88] *= np.linspace(0, 1, 88)
    fade = int(SR * .3)
    y[-fade:] *= np.linspace(1, 0, fade) ** 2
    y *= .2 / np.sqrt(np.mean(y[:int(SR * .25)] ** 2))
    if np.max(np.abs(y)) > .95:
        y *= .95 / np.max(np.abs(y))
    return y


def main():
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for m in NOTES:
            wav = os.path.join(tmp, 'p%d.wav' % m)
            wavfile.write(wav, SR, (note(m) * 32767).astype(np.int16))
            dst = os.path.join(OUT, 'p%d.mp3' % m)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '64k', dst], check=True)
            print(dst, os.path.getsize(dst))


if __name__ == '__main__':
    main()
