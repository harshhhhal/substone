"""Make a browser-playable preview copy of a file the browser can't open (AVI, some MKV/MOV)."""
from pathlib import Path

from ..config import Settings
from .ffmpeg import FFmpeg


def run_proxy(payload: dict, ctx) -> dict:
    cfg = Settings(**payload["config"])
    out = Path(payload["work_dir"]) / "preview.mp4"
    ctx.progress("Making a preview copy", 1)
    FFmpeg(cfg.ffmpeg_path, cfg.ffprobe_path).make_preview(
        Path(payload["media_path"]), out, payload["media_info"],
        lambda p: ctx.progress("Making a preview copy", 1 + 97 * p), lambda: ctx.cancelled)
    return {"file": str(out)}
