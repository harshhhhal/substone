"""
FFmpeg and FFprobe. Commands are argument lists (never a shell string), input is limited to the local
`file` protocol, and only ordinary media containers are accepted, so a crafted playlist file cannot
make FFmpeg read other files or reach the network.
"""
import json
import logging
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable
from fractions import Fraction
from pathlib import Path

from ..config import BACKEND_DIR
from ..errors import Cancelled, JobError, MediaError

log = logging.getLogger(__name__)

ALLOWED_CONTAINERS = {"mov", "mp4", "m4a", "3gp", "3g2", "mj2", "matroska", "webm", "avi", "mp3", "wav", "aac", "flac", "ogg"}
ALLOWED_EXTENSIONS = {".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v", ".mp3", ".wav", ".aac", ".m4a", ".flac", ".ogg"}

Progress = Callable[[float], None]  # 0..1
IsCancelled = Callable[[], bool]


def _locate(name: str, explicit: str) -> str | None:
    if explicit:
        return explicit if Path(explicit).is_file() else None
    local = BACKEND_DIR / "bin" / (name + (".exe" if sys.platform == "win32" else ""))
    return str(local) if local.is_file() else shutil.which(name)


class FFmpeg:
    def __init__(self, ffmpeg_path: str = "", ffprobe_path: str = ""):
        self.ffmpeg = _locate("ffmpeg", ffmpeg_path)
        self.ffprobe = _locate("ffprobe", ffprobe_path)
        self._version: str | None = None

    @property
    def available(self) -> bool:
        return bool(self.ffmpeg and self.ffprobe)

    def require(self) -> None:
        if not self.available:
            err = JobError("FFmpeg was not found. Install it (see README, 'Install FFmpeg'), then restart the backend.")
            err.status = 503
            raise err

    def version(self) -> str | None:
        if self._version is None and self.ffmpeg:
            try:
                out = subprocess.run([self.ffmpeg, "-version"], capture_output=True, text=True, timeout=20).stdout
                self._version = out.splitlines()[0].split()[2]
            except (OSError, subprocess.SubprocessError, IndexError):
                return None
        return self._version

    def probe(self, path: Path) -> dict:
        self.require()
        cmd = [self.ffprobe, "-v", "error", "-protocol_whitelist", "file", "-print_format", "json", "-show_format", "-show_streams", str(path)]
        try:
            done = subprocess.run(cmd, capture_output=True, timeout=120)
            data = json.loads(done.stdout.decode("utf-8", "replace") or "{}")
        except (subprocess.TimeoutExpired, json.JSONDecodeError) as e:
            raise MediaError("This file could not be read. It may be damaged.") from e
        fmt = data.get("format") or {}
        containers = set((fmt.get("format_name") or "").split(","))
        if done.returncode != 0 or not fmt:
            log.info("ffprobe rejected %s: %s", path.name, done.stderr.decode("utf-8", "replace")[-500:])
            raise MediaError("This file could not be read. It may be damaged, incomplete, or not a media file.")
        if not containers & ALLOWED_CONTAINERS:
            raise MediaError(f"Unsupported file type ({fmt.get('format_name')}). Use MP4, MOV, MKV, AVI, WebM, MP3, WAV, AAC, M4A, FLAC or OGG.")

        streams = data.get("streams") or []
        video = next((s for s in streams if s.get("codec_type") == "video" and not (s.get("disposition") or {}).get("attached_pic")), None)
        audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
        if not video and not audio:
            raise MediaError("This file has no video or audio track.")
        duration = _number(fmt.get("duration")) or max((_number(s.get("duration")) for s in streams), default=0.0)
        if duration <= 0:
            raise MediaError("The length of this file could not be determined. It may be damaged.")

        width = height = 0
        fps = None
        rotation = 0
        if video:
            width, height = int(video.get("width") or 0), int(video.get("height") or 0)
            rotation = _rotation(video)
            if rotation % 180 == 90:  # phone videos: report the size as it is displayed
                width, height = height, width
            fps = _rate(video.get("avg_frame_rate")) or _rate(video.get("r_frame_rate"))
        return {
            "container": fmt.get("format_name"),
            "duration": round(duration, 3),
            "width": width,
            "height": height,
            "fps": fps,
            "rotation": rotation,
            "hasVideo": video is not None,
            "hasAudio": audio is not None,
            "videoCodec": video.get("codec_name") if video else None,
            "pixelFormat": video.get("pix_fmt") if video else None,
            "audioCodec": audio.get("codec_name") if audio else None,
            "sampleRate": int(audio.get("sample_rate") or 0) if audio else 0,
            "channels": int(audio.get("channels") or 0) if audio else 0,
        }

    def extract_audio(self, src: Path, dst: Path, duration: float, on_progress: Progress | None = None, cancelled: IsCancelled = lambda: False) -> None:
        """16 kHz mono PCM. `first_pts=0` pads a late-starting audio track so timestamps match the video."""
        self._convert(src, ["-map", "0:a:0", "-vn", "-sn", "-dn", "-af", "aresample=async=1:first_pts=0",
                            "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le"], dst, duration, on_progress, cancelled,
                      "The audio track could not be decoded. The file may be damaged.")

    def make_preview(self, src: Path, dst: Path, info: dict, on_progress: Progress | None = None, cancelled: IsCancelled = lambda: False) -> None:
        """An MP4 the browser can play. Streams that are already compatible are copied, not re-encoded."""
        args = ["-map", "0:v:0?", "-map", "0:a:0?", "-sn", "-dn"]
        if info["hasVideo"]:
            if info["videoCodec"] == "h264" and info["pixelFormat"] in ("yuv420p", "yuvj420p"):
                args += ["-c:v", "copy"]
            else:
                args += ["-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p"]
        if info["hasAudio"]:
            args += ["-c:a", "copy"] if info["audioCodec"] in ("aac", "mp3") else ["-c:a", "aac", "-b:a", "192k"]
        args += ["-movflags", "+faststart", "-f", "mp4"]
        self._convert(src, args, dst, info["duration"], on_progress, cancelled, "A preview copy could not be made from this file.")

    def _convert(self, src: Path, args: list[str], dst: Path, duration: float, on_progress, cancelled, failure: str) -> None:
        self.require()
        cmd = [self.ffmpeg, "-nostdin", "-hide_banner", "-v", "error", "-y", "-protocol_whitelist", "file,pipe",
               "-i", str(src), *args, "-progress", "pipe:1", "-nostats", str(dst)]
        with tempfile.TemporaryFile() as errors:
            proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=errors, text=True)
            try:
                for line in proc.stdout:  # FFmpeg reports about twice a second
                    if cancelled():
                        raise Cancelled()
                    key, _, value = line.strip().partition("=")
                    if key == "out_time_us" and on_progress and duration > 0 and value.isdigit():
                        on_progress(min(1.0, int(value) / 1e6 / duration))
                code = proc.wait()
            finally:
                if proc.poll() is None:
                    proc.kill()
                    proc.wait()
                proc.stdout.close()
            if code != 0 or not dst.is_file():
                errors.seek(0)
                log.error("ffmpeg failed (%s): %s", code, errors.read().decode("utf-8", "replace")[-1500:])
                dst.unlink(missing_ok=True)
                raise JobError(failure)


def _number(value) -> float:
    try:
        return max(0.0, float(value))
    except (TypeError, ValueError):
        return 0.0


def _rate(value: str | None) -> float | None:
    try:
        rate = float(Fraction(value))
    except (TypeError, ValueError, ZeroDivisionError):
        return None
    return round(rate, 3) if 0 < rate <= 1000 else None


def _rotation(stream: dict) -> int:
    for side in stream.get("side_data_list") or []:
        if "rotation" in side:
            return int(side["rotation"]) % 360
    return int(_number((stream.get("tags") or {}).get("rotate"))) % 360
