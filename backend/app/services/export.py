"""Create the render manifest and publish completed exports."""
import json
import math
from pathlib import Path

from .renderer import Renderer
from .ffmpeg import FFmpeg


def get_renderer() -> Renderer:
    return Renderer()


def composition(settings: dict, media_info: dict | None, duration: float) -> dict:
    """Output size and timing for the render."""
    info = media_info or {}
    width, height = info.get("width") or 1920, info.get("height") or 1080
    choice = settings["resolution"]
    if choice == "Custom":
        width, height = settings["customWidth"], settings["customHeight"]
    elif choice != "Original":
        short = {"720p": 720, "1080p": 1080, "4K": 2160}[choice]
        scale = short / min(width, height)
        width, height = width * scale, height * scale
    even = lambda v: max(2, int(round(v / 2)) * 2)
    fps = (info.get("fps") or 30) if settings["frameRate"] == "Original" else float(settings["frameRate"])
    total = duration or info.get("duration") or 0
    return {"width": even(width), "height": even(height), "fps": fps, "durationInFrames": math.ceil(total * fps)}


def build_manifest(request: dict, media_info: dict | None) -> dict:
    project = {k: v for k, v in request["project"].items() if k != "exports"}
    # A transparent overlay can use the project's canvas without uploading video.
    if not media_info and isinstance(project.get("media"), dict):
        media_info = {k: v for k, v in project["media"].items() if k in ("width", "height", "fps", "duration")
                      and isinstance(v, (int, float)) and math.isfinite(v) and v > 0}
    return {
        "version": 1,
        "composition": composition(request["settings"], media_info, project.get("duration", 0)),
        "settings": request["settings"],
        "media_id": request.get("media_id"),
        "project": project,
        "animations": request.get("animations", []),
    }


def run_export(payload: dict, ctx) -> dict:
    ctx.progress("Preparing composition", 5)
    out = Path(payload["config"]["exports_dir"]) / payload["job_id"]
    out.mkdir(parents=True, exist_ok=True)
    (out / "render-job.json").write_text(json.dumps(payload["manifest"], ensure_ascii=False, indent=2), encoding="utf-8")
    media = Path(payload["media_path"]) if payload.get("media_path") else None
    renderer = get_renderer()
    cfg = payload["config"]
    renderer.ff = FFmpeg(cfg["ffmpeg_path"], cfg["ffprobe_path"])
    renderer.work = Path(payload["work_dir"])
    output = renderer.render(payload["manifest"], media, out, ctx)
    return {"file": output.name}
