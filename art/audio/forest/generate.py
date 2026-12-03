"""Render the original forest-road cue and gravel foley, with Python's standard library."""
import math
import random
import struct
import wave
from array import array
from pathlib import Path

OUT = Path(__file__).resolve().parent
RATE = 32000
BPM = 88
BEAT = 60 / BPM
TAU = 2 * math.pi


def pcm(name, samples, target_peak):
    gain = target_peak / max(abs(x) for x in samples)
    frames = b''.join(struct.pack('<h', round(x * gain * 32767)) for x in samples)
    with wave.open(str(OUT / name), 'wb') as out:
        out.setparams((1, 2, RATE, len(samples), 'NONE', 'not compressed'))
        out.writeframes(frames)


def pluck(midi, beats, melody):
    """A softly picked string, using damped partials and a separate fingertip attack."""
    freq = 440 * 2 ** ((midi - 69) / 12)
    decay = 0.58 if melody else 0.66
    duration = min(beats * BEAT + 0.28, 3.0)
    release = min(0.22, duration / 3)
    n = round(duration * RATE)
    note = array('d', [0]) * n
    pick = 0.29 if melody else 0.19
    for harmonic in range(1, 8):
        amp = math.sin(math.pi * harmonic * pick) / (harmonic ** 1.6)
        damping = decay / (1 + 0.30 * (harmonic - 1))
        # Iterating sine and exponential decay avoids resampling the finished recording.
        step = TAU * freq * harmonic / RATE
        rotation = 2 * math.cos(step)
        previous, value = -math.sin(step), 0
        envelope, atten = amp, math.exp(-1 / (RATE * damping))
        for i in range(n):
            note[i] += value * envelope
            previous, value = value, value * rotation - previous
            envelope *= atten
    for i in range(n):
        attack = min(1, i / (RATE * 0.009))
        tail = min(1, (n - i - 1) / (RATE * release))
        note[i] *= attack * tail * tail
    return note


def road_theme():
    # 8 bars of 4/4. Keep a gap in the high voice so the pedal and footsteps stay audible.
    chords = [
        (43, 50, 59, 62), (42, 50, 57, 62), (40, 47, 55, 62), (48, 55, 59, 62),
        (47, 50, 55, 62), (45, 50, 57, 62), (48, 55, 59, 64), (38, 50, 57, 62),
    ]
    tune = [
        [(0.52, 67, 0.90), (2.54, 69, 0.42), (3.07, 71, 0.74)],
        [(0.53, 69, 1.45), (2.59, 66, 1.14)],
        [(0.51, 67, 1.34), (2.06, 64, 1.57)],
        [(1.04, 62, 1.56)],
        [(0.53, 67, 1.30), (2.55, 69, 0.45), (3.06, 71, 0.70)],
        [(0.54, 74, 1.33), (2.55, 69, 1.00)],
        [(0.56, 67, 1.47), (2.55, 64, 1.13)],
        [(0.54, 66, 1.05), (2.08, 62, 1.45)],
    ]
    rng = random.Random(417)
    n = round(8 * 4 * BEAT * RATE)
    track = array('d', [0]) * n
    voices = {}

    def play(bar, when, pitch, length, gain, melody=False):
        key = (pitch, length, melody)
        if key not in voices:
            voices[key] = pluck(*key)
        start = round(((bar * 4 + when) * BEAT + rng.uniform(0.006, 0.021)) * RATE)
        gain *= rng.uniform(0.91, 1.05)
        for i, v in enumerate(voices[key]):
            track[(start + i) % n] += v * gain

    for bar, (bass, fifth, mid, high) in enumerate(chords):
        play(bar, 0, bass, 2.14, 0.76)
        play(bar, 0.97, mid, 1.0, 0.30)
        play(bar, 1.54, high, 1.15, 0.25)
        play(bar, 2.01, fifth, 1.35, 0.48)
        play(bar, 3.01 if bar % 2 == 0 else 3.47, mid, 1.05, 0.30)
        for when, pitch, length in tune[bar]:
            play(bar, when, pitch, length, 0.67, True)
    # Circular taps include the previous bar's tail when the score wraps.
    result = array('d', track)
    for delay, gain in [(0.025, 0.10), (0.043, 0.07), (0.102, 0.035)]:
        shift = round(delay * RATE)
        for i in range(n):
            result[i] += gain * track[(i - shift) % n]
    pcm('road-theme.wav', result, 0.40)


def grain(sound, start, length, level, hz, ring, rng):
    """A little stone settling. The noise loses its sharp edge as the contact releases."""
    offset = round(start * RATE)
    n = min(round(length * RATE), len(sound) - offset)
    low = previous = 0.0
    for i in range(n):
        t = i / RATE
        raw = rng.uniform(-1, 1)
        low += (raw - low) * 0.35
        upper = low - previous * 0.94
        previous = low
        env = math.sin(min(1, t / 0.0018) * math.pi / 2) * math.exp(-5.4 * i / n)
        knock = math.sin(TAU * hz * t) * math.exp(-8 * i / n)
        sound[offset + i] += level * env * (0.42 * low + 0.46 * upper + ring * knock)


def paws():
    rng = random.Random(33)
    out = array('d', [0]) * round(0.42 * RATE)
    for start, level, pitch in [(0.012, 0.76, 184), (0.212, 0.61, 213)]:
        grain(out, start, 0.083, level, pitch, 0.46, rng)
        for _ in range(6):
            grain(out, start + rng.uniform(0.006, 0.058), rng.uniform(0.012, 0.037),
                  level * rng.uniform(0.10, 0.28), rng.uniform(670, 1980), 0.34, rng)
    pcm('paw-gravel.wav', out, 0.24)


def wheel():
    rng = random.Random(51)
    out = array('d', [0]) * round(0.96 * RATE)
    low = old = 0.0
    for i in range(len(out)):
        t = i / RATE
        low += 0.095 * (rng.uniform(-1, 1) - low)
        old += 0.019 * (low - old)
        out[i] = 0.21 * (low - old * 0.68) * math.sin(math.pi * i / (len(out) - 1)) ** 2
    for _ in range(58):
        start = rng.uniform(0.04, 0.82)
        env = math.sin(math.pi * start / 0.96) ** 2
        grain(out, start, rng.uniform(0.011, 0.049), rng.uniform(0.035, 0.28) * env,
              rng.uniform(320, 1730), 0.42, rng)
    pcm('wheel-gravel.wav', out, 0.24)


if __name__ == '__main__':
    road_theme()
    paws()
    wheel()
