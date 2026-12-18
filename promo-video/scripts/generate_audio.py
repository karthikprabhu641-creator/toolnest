import asyncio
import os
import glob
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt
import edge_tts

SR = 44100
DURATION = 60.0
TOTAL_SAMPLES = int(SR * DURATION)

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
TMP_DIR = os.path.join(SCRIPT_DIR, "tmp_audio")
OUT_WAV = os.path.join(PROJECT_DIR, "public", "toolnest-audio.wav")

# Clear, natural phrasing with spaced brand/acronyms for crisp pronunciation
SCENES_VO = [
    (0.40, "Meet Tool Nest. Over one hundred eighty browser tools, all in one clean place."),
    (6.20, "Smart tools for students, from S G P A and attendance to flashcards and resumes."),
    (12.20, "A complete P D F suite to merge, edit, scan, extract text, and protect documents."),
    (18.20, "Studio grade image tools to compress, crop, resize, and build color palettes."),
    (24.20, "Thirty three audio and video editors, from noise removal to Reels resizing."),
    (30.20, "Twenty four developer utilities including JSON, Regex, J W T, S Q L, and TypeScript."),
    (36.20, "Twenty nine calculators and time tools for finance, science, and world time zones."),
    (42.20, "Text encryption, speech tools, Pomodoro, invoices, Q R codes, and unit converters."),
    (48.20, "Plus classic games like Chess and Memory Match across twelve organized categories."),
    (54.30, "Tool Nest. Your everyday digital toolkit."),
]

VOICE = "en-US-JennyNeural"


def find_ffmpeg():
    patterns = [
        os.path.join(PROJECT_DIR, "node_modules", "@remotion", "compositor-*", "ffmpeg.exe"),
        os.path.join(PROJECT_DIR, "node_modules", "@remotion", "compositor-*", "ffmpeg"),
    ]
    for pat in patterns:
        matches = glob.glob(pat)
        if matches:
            return matches[0]
    return "ffmpeg"


async def synthesize_vo_clips(ffmpeg_bin):
    os.makedirs(TMP_DIR, exist_ok=True)
    b_hp, a_hp = butter(2, 110 / (SR / 2), btype="high")
    clips = []
    for idx, (start_sec, text) in enumerate(SCENES_VO):
        mp3_path = os.path.join(TMP_DIR, f"vo_{idx}.mp3")
        wav_path = os.path.join(TMP_DIR, f"vo_{idx}.wav")
        comm = edge_tts.Communicate(text, VOICE, rate="-3%")
        await comm.save(mp3_path)
        subprocess.run(
            [ffmpeg_bin, "-y", "-i", mp3_path, "-ar", str(SR), "-ac", "1", wav_path],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=True,
        )
        _, data = wavfile.read(wav_path)
        if data.dtype != np.float32:
            data = data.astype(np.float32) / np.iinfo(data.dtype).max
        # High-pass rumble & normalize each clip for consistent clarity
        data = filtfilt(b_hp, a_hp, data).astype(np.float32)
        thresh = 0.008
        nonzero = np.where(np.abs(data) > thresh)[0]
        if len(nonzero) > 0:
            end_idx = min(len(data), nonzero[-1] + int(0.08 * SR))
            start_idx = max(0, nonzero[0] - int(0.03 * SR))
            data = data[start_idx:end_idx]
        peak = np.max(np.abs(data))
        if peak > 0:
            data = data / peak * 0.88
        clips.append((start_sec, data))
    return clips


def generate_background_music():
    """Gentle, warm background bed that stays clearly beneath the voiceover."""
    left = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    right = np.zeros(TOTAL_SAMPLES, dtype=np.float32)

    chords = [
        [261.63, 329.63, 392.00, 493.88, 587.33],
        [196.00, 293.66, 329.63, 392.00, 493.88],
        [220.00, 261.63, 329.63, 392.00, 523.25],
        [174.61, 261.63, 329.63, 440.00, 523.25],
    ]

    pad = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    for bar in range(30):
        chord = chords[bar % len(chords)]
        s0 = int(bar * 2.0 * SR)
        s1 = min(TOTAL_SAMPLES, int((bar + 1) * 2.0 * SR))
        n = s1 - s0
        tb = np.linspace(0, 2.0, n, endpoint=False)
        env = np.minimum(1.0, tb / 0.18) * np.minimum(1.0, (2.0 - tb) / 0.25)
        chord_sig = np.zeros(n, dtype=np.float32)
        for f in chord[:4]:
            chord_sig += 0.22 * np.sin(2 * np.pi * f * tb)
        pad[s0:s1] += chord_sig * env * 0.10

    left += pad
    right += pad

    rng = np.random.default_rng(42)
    step_sec = 0.25
    num_steps = int(DURATION / step_sec)
    arp_pattern = [0, 2, 4, 2, 1, 3, 4, 2]
    for step in range(num_steps):
        t_start = step * step_sec
        if t_start > 58.8:
            break
        chord_idx = int(t_start // 2.0) % len(chords)
        chord = chords[chord_idx]
        note_freq = chord[arp_pattern[step % len(arp_pattern)]] * (2.0 if step % 4 == 2 else 1.0)
        s0 = int(t_start * SR)
        pluck_len = int(0.42 * SR)
        s1 = min(TOTAL_SAMPLES, s0 + pluck_len)
        n = s1 - s0
        tp = np.linspace(0, n / SR, n, endpoint=False)
        env = np.exp(-tp * 10.0) * (1.0 - np.exp(-tp * 180.0))
        tone = (
            0.75 * np.sin(2 * np.pi * note_freq * tp)
            + 0.18 * np.sin(2 * np.pi * note_freq * 2.0 * tp) * np.exp(-tp * 20.0)
        ) * env * 0.10
        pan = 0.5 + (0.20 if step % 2 == 0 else -0.20)
        left[s0:s1] += tone * (1.0 - pan) * 1.4
        right[s0:s1] += tone * pan * 1.4

    b_bp, a_bp = butter(2, [3500 / (SR / 2), 9000 / (SR / 2)], btype="band")
    for beat in range(int(DURATION * 2)):
        t_start = beat * 0.5
        if t_start > 59.0:
            break
        s0 = int(t_start * SR)
        sh_len = int(0.06 * SR)
        s1 = min(TOTAL_SAMPLES, s0 + sh_len)
        n = s1 - s0
        noise = rng.normal(0, 1, n).astype(np.float32)
        noise = filtfilt(b_bp, a_bp, noise)
        env = np.exp(-np.linspace(0, 1, n) * 6.0)
        amp = 0.028 if beat % 2 == 1 else 0.015
        left[s0:s1] += noise * env * amp
        right[s0:s1] += noise * env * amp

    fade_in = int(0.4 * SR)
    fade_out = int(1.2 * SR)
    left[:fade_in] *= np.linspace(0, 1, fade_in)
    right[:fade_in] *= np.linspace(0, 1, fade_in)
    left[-fade_out:] *= np.linspace(1, 0, fade_out)
    right[-fade_out:] *= np.linspace(1, 0, fade_out)

    return np.stack([left, right], axis=1)


def generate_paper_sfx():
    sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    rng = np.random.default_rng(108)
    b_paper, a_paper = butter(2, [900 / (SR / 2), 5200 / (SR / 2)], btype="band")

    def add_paper_whoosh(time_sec, dur=0.26, amp=0.18, pan=0.5):
        s0 = int(time_sec * SR)
        n = int(dur * SR)
        s1 = min(TOTAL_SAMPLES, s0 + n)
        if s1 <= s0:
            return
        actual_n = s1 - s0
        noise = rng.normal(0, 1, actual_n).astype(np.float32)
        filtered = filtfilt(b_paper, a_paper, noise)
        t_env = np.linspace(0, 1, actual_n)
        env = np.sin(np.pi * t_env) ** 1.4 * np.exp(-t_env * 1.5)
        sig = filtered * env * amp
        sfx[s0:s1, 0] += sig * (1.0 - pan) * 1.4
        sfx[s0:s1, 1] += sig * pan * 1.4

    def add_paper_pop(time_sec, freq=380, amp=0.10):
        s0 = int(time_sec * SR)
        n = int(0.08 * SR)
        s1 = min(TOTAL_SAMPLES, s0 + n)
        if s1 <= s0:
            return
        tp = np.linspace(0, (s1 - s0) / SR, s1 - s0, endpoint=False)
        env = np.exp(-tp * 45.0)
        sig = np.sin(2 * np.pi * (freq + 140 * np.exp(-tp * 30)) * tp) * env * amp
        sfx[s0:s1, 0] += sig
        sfx[s0:s1, 1] += sig

    for idx in range(10):
        t_scene = 0.05 if idx == 0 else idx * 6.0
        add_paper_whoosh(t_scene, dur=0.26, amp=0.18, pan=0.35 if idx % 2 == 0 else 0.65)
        add_paper_pop(t_scene + 0.14, freq=340 + idx * 18, amp=0.09)

    return sfx


async def main():
    ffmpeg_bin = find_ffmpeg()
    vo_clips = await synthesize_vo_clips(ffmpeg_bin)
    music = generate_background_music()
    sfx = generate_paper_sfx()

    vo_track = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    duck_env = np.ones(TOTAL_SAMPLES, dtype=np.float32)

    for start_sec, clip in vo_clips:
        s0 = int(start_sec * SR)
        s1 = min(TOTAL_SAMPLES, s0 + len(clip))
        actual_len = s1 - s0
        vo_track[s0:s1] += clip[:actual_len]
        pad = int(0.15 * SR)
        d0 = max(0, s0 - pad)
        d1 = min(TOTAL_SAMPLES, s1 + pad)
        # Strong ducking so voiceover is crystal clear above music
        duck_env[d0:d1] = np.minimum(duck_env[d0:d1], 0.14)

    window = int(0.08 * SR)
    kernel = np.ones(window, dtype=np.float32) / window
    duck_env = np.convolve(duck_env, kernel, mode="same")

    mix = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    mix[:, 0] = music[:, 0] * duck_env + sfx[:, 0] + vo_track
    mix[:, 1] = music[:, 1] * duck_env + sfx[:, 1] + vo_track

    peak = np.max(np.abs(mix))
    if peak > 0.95:
        mix = mix * (0.95 / peak)

    os.makedirs(os.path.dirname(OUT_WAV), exist_ok=True)
    pcm16 = (mix * 32767.0).astype(np.int16)
    wavfile.write(OUT_WAV, SR, pcm16)
    print(f"Generated clear 60s mixed audio: {OUT_WAV} ({DURATION}s, {SR}Hz stereo)")


if __name__ == "__main__":
    asyncio.run(main())
