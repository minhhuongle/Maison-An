"""Build the Maison An 1080p30 showcase. Python 3.10+, FFmpeg and FFprobe."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from fractions import Fraction

ROOT = Path(__file__).resolve().parent
CLIPS = ROOT / "clips"
NORM = ROOT / "_norm"
LIST = ROOT / "concat.txt"
MERGED = ROOT / "_merged.mp4"
JOINED = ROOT / "_a4_joined.mp4"
MASTER = ROOT / "Maison_An_Aurelia_V4_1080p30.mp4"
OUTPUT = ROOT / "Maison_An_Showcase_1080p30.mp4"
STYLE = (
    "FontName=Arial,FontSize=20,PrimaryColour=&H00F7F4EF,"
    "BackColour=&H990F172A,BorderStyle=4,Alignment=2,MarginV=36"
)
ORDER = ("A1", "A2", "A3", "A4", "A5", "A6", "B1", "B2", "B3", "B4")
A4_PARTS = ("A4a", "A4b", "A4c")
TIMES = (0, 30, 90, 120, 190, 210, 270)


def tool(name: str) -> str:
    override = os.environ.get(name.upper())
    found = shutil.which(override or name)
    if not found and not override:
        if name == "ffmpeg":
            try:
                import imageio_ffmpeg
                found = imageio_ffmpeg.get_ffmpeg_exe()
            except (ImportError, RuntimeError):
                pass
        elif os.environ.get("LOCALAPPDATA"):
            bundled = (Path(os.environ["LOCALAPPDATA"]) / "MaisonAn/video-tools"
                       / "node_modules/@ffprobe-installer/win32-x64/ffprobe.exe")
            if bundled.is_file():
                found = str(bundled)
    if not found:
        raise RuntimeError(f"Missing {name}. Install FFmpeg with FFprobe on PATH "
                           f"or set {name.upper()} to the executable path.")
    subprocess.run([found, "-version"], cwd=ROOT, stdout=subprocess.DEVNULL, check=True)
    return found


def probe(path: Path) -> tuple[float, float]:
    info = json.loads(subprocess.check_output([
        FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries",
        "stream=avg_frame_rate,r_frame_rate,duration:format=duration",
        "-of", "json", str(path)
    ], cwd=ROOT))
    if not info.get("streams"):
        raise RuntimeError(f"No video stream in {path.name}")
    stream = info["streams"][0]
    fps = 0.0
    for field in ("avg_frame_rate", "r_frame_rate"):
        try:
            fps = float(Fraction(stream.get(field, "0/0")))
            if fps > 0:
                break
        except (ValueError, ZeroDivisionError):
            continue
    duration = stream.get("duration")
    if duration in (None, "N/A"):
        duration = info.get("format", {}).get("duration")
    if not duration or duration == "N/A" or float(duration) <= 0:
        raise RuntimeError(f"Missing video duration in {path.name}")
    return fps, float(duration)


def encode(destination: Path, *args: str) -> None:
    # Publish only complete outputs. A failed rerun leaves the previous MP4 intact.
    partial = destination.with_suffix(".partial.mp4")
    subprocess.run([FFMPEG, "-nostdin", "-hide_banner", "-loglevel", "error",
                    "-y", *args, str(partial)], cwd=ROOT, check=True)
    probe(partial)
    partial.replace(destination)


def normalize(name: str, src: Path, start: int = 0, length: int | None = None) -> Path:
    rate, seconds = probe(src)
    blend = name.startswith("A4") or rate < 26
    count = max(1, round((length or seconds) * 30))
    print(f"{name}  {src.name}  {rate:.3f} fps -> 30 fps  "
          f"{'blend' if blend else 'CFR'}  {count} frames", flush=True)
    seek = ["-ss", str(start)] if start else []
    limit = ["-t", str(length)] if length else []
    # Supply end samples to the interpolator, then trim back to the original duration.
    cadence = "minterpolate=fps=30:mi_mode=blend" if blend else "fps=30"
    filters = (
        f"setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=4,{cadence},"
        f"trim=end_frame={count},setpts=N/(30*TB),"
        "scale=w='max(2,trunc(min(1920,1080*dar)/2)*2)':"
        "h='max(2,trunc(min(1080,1920/dar)/2)*2)':flags=lanczos,"
        "setsar=1,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0F172A,format=yuv420p"
    )
    dst = NORM / f"{name}.mp4"
    encode(dst, *seek, *limit, "-i", str(src), "-map", "0:v:0", "-an", "-vf", filters,
           "-c:v", "libx264", "-preset", "veryfast", "-crf", "14",
           "-r", "30", "-video_track_timescale", "90000")
    if abs(probe(dst)[1] * 30 - count) > 0.5:
        raise RuntimeError(f"Unexpected frame count after normalizing {name}.")
    return dst


def concatenate(inputs: list[Path], dst: Path) -> None:
    # Only generated ASCII relative names enter the demuxer, even on Windows.
    LIST.write_text("".join(f"file '{p.relative_to(ROOT).as_posix()}'\n" for p in inputs),
                    encoding="utf-8", newline="\n")
    encode(dst, "-f", "concat", "-safe", "1", "-i", LIST.name,
           "-map", "0:v:0", "-an", "-c:v", "copy")


def build(keep: bool) -> None:
    if not CLIPS.is_dir():
        raise RuntimeError(f"Missing clips directory: {CLIPS}. Create it beside this script.")
    if not (ROOT / "subs_vi.srt").is_file():
        raise RuntimeError("Missing subs_vi.srt beside build_showcase.py.")
    sources = {p.stem.lower(): p for p in CLIPS.iterdir()
               if p.is_file() and p.suffix.lower() == ".mp4"}
    parts = [sources.get(n.lower()) for n in A4_PARTS]
    join_a4 = "a4" not in sources and all(parts)
    names = [n for n in ORDER if n.lower() in sources or (n == "A4" and join_a4)]
    if "a4" not in sources and any(parts) and not join_a4:
        print("WARNING: Incomplete A4a/A4b/A4c set. Skipping A4.")
    # This V4 checkout stores 24 individual takes, with overlapping dissolves.
    # Preserve those edits only when there are no named sequence inputs.
    use_master = not names and MASTER.is_file() and (ROOT / "shots.json").is_file()
    if use_master:
        if abs(probe(MASTER)[1] - TIMES[-1]) > 1/60:
            raise RuntimeError("V4 master must be exactly 04:30 for the bundled cue sheet.")
        print("No named sequence clips. Using the local 04:30 V4 master for A1-A6.")
        names = list(ORDER[:6])
    if not names:
        raise RuntimeError("No usable clips. Provide A1.mp4 ... A6.mp4 or B1.mp4 ... B4.mp4 in clips/.")
    print("WARNING: Output is 30 fps. Blending cannot recover missing detail or "
          "increase the live 3D application's runtime frame rate.", flush=True)
    NORM.mkdir(exist_ok=True)
    generated = []
    if join_a4:
        # Conform the three sources before stream-copy joining, including mixed sizes/FPS.
        normalized = [normalize(n, p) for n, p in zip(A4_PARTS, parts)]
        generated.extend(normalized)
        concatenate(normalized, JOINED)
        shutil.copyfile(JOINED, NORM / "A4.mp4")
    sequence = []
    for i, name in enumerate(names):
        if use_master:
            path = normalize(name, MASTER, TIMES[i], TIMES[i+1] - TIMES[i])
        elif name == "A4" and join_a4:
            path = NORM / "A4.mp4"
        else:
            path = normalize(name, sources[name.lower()])
        generated.append(path)
        sequence.append(path)
        if name.startswith("A"):
            j = int(name[1])
            if j != i+1 or abs(probe(path)[1] - (TIMES[j] - TIMES[j-1])) > 1/60:
                print(f"WARNING: {name} differs from the cue sheet. SRT timecodes remain fixed.")
    concatenate(sequence, MERGED)
    audio = ROOT / "vo_en.wav"
    sound = (["-i", audio.name, "-map", "0:v:0", "-map", "1:a:0",
              "-c:a", "aac", "-b:a", "192k", "-shortest"] if audio.is_file()
             else ["-map", "0:v:0", "-an"])
    # cwd=ROOT + a fixed relative filename keeps drive colons, quotes and backslashes
    # out of libass filter syntax. All arguments bypass the PowerShell parser.
    subtitles = f"subtitles=filename='subs_vi.srt':charenc=UTF-8:force_style='{STYLE}'"
    print(f"Exporting {OUTPUT.name} ({'AAC 192k' if audio.is_file() else 'video only'})", flush=True)
    encode(OUTPUT, "-i", MERGED.name, *sound, "-vf", subtitles, "-c:v", "libx264",
           "-crf", "18", "-preset", "slow", "-r", "30", "-pix_fmt", "yuv420p",
           "-movflags", "+faststart")
    if not keep:
        for file in generated:
            file.unlink(missing_ok=True)
        if not any(NORM.iterdir()):
            NORM.rmdir()
        LIST.unlink(missing_ok=True)
    print(f"Done: {OUTPUT.name} ({probe(OUTPUT)[1]:.3f}s)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--keep-temp", action="store_true", help="Keep _norm/ and concat.txt.")
    args = parser.parse_args()
    try:
        FFMPEG, FFPROBE = tool("ffmpeg"), tool("ffprobe")
        build(args.keep_temp)
    except (OSError, RuntimeError, ValueError, subprocess.CalledProcessError) as exc:
        sys.exit(f"Showcase build failed: {exc}")
