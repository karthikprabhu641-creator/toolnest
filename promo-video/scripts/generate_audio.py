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

SCENES_VO = [
    (0.45, "Meet ToolNest. Over one hundred eighty browser tools, all in one clean place."),
    (6.25, "Smart tools for students, from SGPA and attendance to flashcards and resumes."),
    (12.25, "A complete PDF suite to merge, edit, scan, OCR, and protect documents."),
    (18.25, "Studio-grade image tools to compress, crop, resize, and build color palettes."),
    (24.25, "Thirty-three audio and video editors, from noise removal to Reels resizing."),
    (30.25, "Twenty-four developer utilities including JSON, Regex, JWT, SQL, and TypeScript."),
    (36.25, "Twenty-nine calculators and time tools for finance, science, and world time zones."),
    (42.25, "Text encryption, speech tools, Pomodoro, invoices, QR codes, and unit converters."),
    (48.25, "Plus classic games like Chess and Memory Match across twelve organized categories."),
    (54.35, "ToolNest. One hundred eighty tools. Your everyday digital toolkit."),
]

VOICE = "en-US-AndrewNeural"


def find_ffmpeg():
    """Find ffmpeg bundled with Remotion in node_modules."""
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
    clips = []
    for idx, (start_sec, text) in enumerate(SCENES_VO):
        mp3_path = os.path.join(TMP_DIR, f"vo_{idx}.mp3")
        wav_path = os.path.join(TMP_DIR, f"vo_{idx}.wav")
        comm = edge_tts.Communicate(text, VOICE, rate="+6%")
        await comm.save(mp3_path)
        subprocess.run(
            [ffmpeg_bin, "-y", "-i", mp3_path, "-ar", str(SR), "-ac", "1", wav_path],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=True,
        )
        sr_read, data = wavfile.read(wav_path)
        if data.dtype != np.float32:
            data = data.astype(np.float32) / np.iinfo(data.dtype).max
        thresh = 0.008
        nonzero = np.where(np.abs(data) > thresh)[0]
        if len(nonzero) > 0:
            end_idx = min(len(data), nonzero[-1] + int(0.08 * SR))
            start_idx = max(0, nonzero[0] - int(0.03 * SR))
            data = data[start_idx:end_idx]
        clips.append((start_sec, data))
    return clips


def generate_background_music():
    """Warm, upbeat acoustic/marimba + felt pad progression for 60s at 120 BPM."""
    left = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    right = np.zeros(TOTAL_SAMPLES, dtype=np.float32)

    chords = [
        [261.63, 329.63, 392.00, 493.88, 587.33],  # Cmaj9
        [196.00, 293.66, 329.63, 392.00, 493.88],  # G6
        [220.00, 261.63, 329.63, 392.00, 523.25],  # Am7
        [174.61, 261.63, 329.63, 440.00, 523.25],  # Fmaj7
    ]

    pad = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    for bar in range(30):  # 30 * 2s = 60s
        chord = chords[bar % len(chords)]
        s0 = int(bar * 2.0 * SR)
        s1 = min(TOTAL_SAMPLES, int((bar + 1) * 2.0 * SR))
        n = s1 - s0
        tb = np.linspace(0, 2.0, n, endpoint=False)
        env = np.minimum(1.0, tb / 0.18) * np.minimum(1.0, (2.0 - tb) / 0.25)
        chord_sig = np.zeros(n, dtype=np.float32)
        for f in chord[:4]:
            chord_sig += 0.22 * np.sin(2 * np.pi * f * tb) + 0.05 * np.sin(2 * np.pi * (f * 2) * tb)
        pad[s0:s1] += chord_sig * env * 0.16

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
        pluck_len = int(0.45 * SR)
        s1 = min(TOTAL_SAMPLES, s0 + pluck_len)
        n = s1 - s0
        tp = np.linspace(0, n / SR, n, endpoint=False)
        env = np.exp(-tp * 9.5) * (1.0 - np.exp(-tp * 180.0))
        tone = (
            0.70 * np.sin(2 * np.pi * note_freq * tp)
            + 0.22 * np.sin(2 * np.pi * note_freq * 2.0 * tp) * np.exp(-tp * 18.0)
            + 0.08 * np.sin(2 * np.pi * note_freq * 4.0 * tp) * np.exp(-tp * 35.0)
        ) * env * 0.16
        pan = 0.5 + (0.22 if step % 2 == 0 else -0.22)
        left[s0:s1] += tone * (1.0 - pan) * 1.4
        right[s0:s1] += tone * pan * 1.4

    b_bp, a_bp = butter(2, [3500 / (SR / 2), 9000 / (SR / 2)], btype="band")
    for beat in range(int(DURATION * 2)):
        t_start = beat * 0.5
        if t_start > 59.0:
            break
        s0 = int(t_start * SR)
        sh_len = int(0.065 * SR)
        s1 = min(TOTAL_SAMPLES, s0 + sh_len)
        n = s1 - s0
        noise = rng.normal(0, 1, n).astype(np.float32)
        noise = filtfilt(b_bp, a_bp, noise)
        env = np.exp(-np.linspace(0, 1, n) * 6.0)
        amp = 0.045 if beat % 2 == 1 else 0.025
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
    """Synthesize crisp paper unfold / slide / fold-snap SFX at all 10 scene boundaries."""
    sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    rng = np.random.default_rng(108)
    b_paper, a_paper = butter(2, [900 / (SR / 2), 5200 / (SR / 2)], btype="band")

    def add_paper_whoosh(time_sec, dur=0.28, amp=0.22, pan=0.5):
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

    def add_paper_pop(time_sec, freq=380, amp=0.14):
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
        add_paper_whoosh(t_scene, dur=0.32, amp=0.26, pan=0.35 if idx % 2 == 0 else 0.65)
        add_paper_pop(t_scene + 0.14, freq=340 + idx * 18, amp=0.11)
        add_paper_pop(t_scene + 0.85, freq=460, amp=0.06)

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
        vo_track[s0:s1] += clip[:actual_len] * 0.92
        pad = int(0.12 * SR)
        d0 = max(0, s0 - pad)
        d1 = min(TOTAL_SAMPLES, s1 + pad)
        duck_env[d0:d1] = np.minimum(duck_env[d0:d1], 0.30)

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
    print(f"Generated 60s mixed audio: {OUT_WAV} ({DURATION}s, {SR}Hz stereo)")


if __name__ == "__main__":
    asyncio.run(main())
