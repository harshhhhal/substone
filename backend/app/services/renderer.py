"""Stream transparent frames from the editor's React renderer to FFmpeg."""
from contextlib import ExitStack
import os
import shutil
import subprocess
from pathlib import Path

from ..config import BACKEND_DIR
from ..errors import JobError

ROOT = BACKEND_DIR.parent


def browser_path():
    for name in ("google-chrome", "chromium", "chromium-browser", "msedge"):
        if path := shutil.which(name):
            return path
    for key in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
        if base := os.environ.get(key):
            for rel in ("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"):
                path = Path(base) / rel
                if path.is_file():
                    return str(path)
    return None


def encoding(settings, alpha):
    crf = str(settings["quality"])
    codec = settings["codec"]
    if codec == "ProRes 4444":
        return ["-c:v", "prores_ks", "-profile:v", "4", "-pix_fmt", "yuva444p10le"]
    if codec == "VP9":
        return ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", crf, "-row-mt", "1", "-cpu-used", "4",
                "-auto-alt-ref", "0", "-pix_fmt", "yuva420p" if alpha else "yuv420p"]
    encoder = "libx264" if codec == "H.264" else "libx265"
    return ["-c:v", encoder, "-preset", "fast", "-crf", crf, "-pix_fmt", "yuv420p", "-movflags", "+faststart"]


class Renderer:
    def __init__(self):
        self.browser = browser_path()
        self.reason = ""
        if not self.browser:
            self.reason = "Install Google Chrome, Chromium or Microsoft Edge for caption rendering."
        elif not shutil.which("node") or not all((ROOT / "node_modules" / pkg).exists() for pkg in ("vite", "playwright-core")):
            self.reason = "Install Node.js and run npm install in the project folder."
        self.available = not self.reason

    def render(self, manifest, media_path, output_dir, ctx):
        settings, comp = manifest["settings"], manifest["composition"]
        alpha = settings["kind"] == "overlay"
        draw = alpha or settings["burnIn"]
        if not alpha and not media_path:
            raise JobError("Import a video or audio file before exporting video.")
        if draw and not self.available:
            raise JobError(self.reason)
        self.ff.require()
        info = {} if alpha else self.ff.probe(media_path)
        width, height, fps = comp["width"], comp["height"], comp["fps"]
        if not 0 < fps <= 240 or not 0 < comp["durationInFrames"] or max(width, height) > 7680:
            raise JobError("Choose a valid duration, resolution up to 7680 pixels and frame rate up to 240 fps.")
        duration = comp["durationInFrames"] / fps
        filename = ("overlay" if alpha else "video") + "." + settings["format"].lower()
        target = output_dir / filename
        partial = self.work / filename
        args = [self.ff.ffmpeg, "-nostdin", "-v", "error", "-y"]
        if not alpha:
            args += ["-protocol_whitelist", "file", "-i", str(media_path)]
        if draw:
            args += ["-f", "image2pipe", "-framerate", str(fps), "-c:v", "png", "-i", "pipe:0"]
        if alpha:
            args += ["-map", "0:v:0"]
        else:
            if info["hasVideo"]:
                base = (f"[0:v:0]fps={fps}:start_time=0,scale={width}:{height}:force_original_aspect_ratio=decrease,"
                        f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,tpad=stop_mode=clone:stop_duration={duration}")
            else:
                base = f"color=black:s={width}x{height}:r={fps}:d={duration}"
            if draw:
                base += "[bg];[bg][1:v]overlay=shortest=1:format=auto"
            args += ["-filter_complex", base + "[out]", "-map", "[out]"]
            if info["hasAudio"]:
                audio = "libopus" if settings["format"] == "WebM" else "aac"
                args += ["-map", "0:a:0", "-af", "aresample=async=1:first_pts=0", "-c:a", audio, "-b:a", "192k"]
        args += encoding(settings, alpha) + ["-t", str(duration), str(partial)]
        progress = self.work / "progress"
        with ExitStack() as stack:
            def spawn(command, name, **options):
                log = stack.enter_context((self.work / name).open("w+b"))
                proc = subprocess.Popen(command, stderr=log, **options)
                stack.callback(stop_process, proc)
                return proc, log

            def check_result(proc, log, label):
                if proc.poll() not in (None, 0):
                    log.seek(max(0, log.tell() - 1200))
                    raise JobError(label + " failed. " + log.read().decode(errors="replace").strip())

            source = subprocess.DEVNULL
            if draw:
                ctx.progress("Loading caption styles", 8)
                command = ["node", "render-frames.mjs", str(self.work.resolve()),
                           str((output_dir / "render-job.json").resolve()), self.browser]
                worker, worker_log = spawn(command, "frames.log", cwd=ROOT, stdout=subprocess.PIPE)
                source = worker.stdout
                stack.callback(source.close)
            encoder, log = spawn(args, "encoder.log", stdin=source)
            if draw:
                # Only FFmpeg keeps the read end open. A failed encoder must
                # unblock the producer even when its output pipe is full.
                source.close()
            last = 0
            while True:
                ctx.check()
                if draw:
                    check_result(worker, worker_log, "Caption rendering")
                check_result(encoder, log, "FFmpeg export")
                if encoder.poll() is not None and (not draw or worker.poll() is not None):
                    break
                if draw and worker.poll() is None:
                    try:
                        percent = int(progress.read_text())
                    except (OSError, ValueError):
                        percent = last
                    if percent > last:
                        ctx.progress("Rendering captions", percent)
                        last = percent
                elif last < 96:
                    ctx.progress("Encoding video", 96 if draw else 15)
                    last = 96
                try:
                    active = worker if draw and encoder.poll() is not None else encoder
                    active.wait(timeout=0.2)
                except subprocess.TimeoutExpired:
                    pass
            check_result(encoder, log, "FFmpeg export")
            if draw:
                check_result(worker, worker_log, "Caption rendering")
        if not partial.is_file() or not partial.stat().st_size:
            raise JobError("FFmpeg produced an empty video.")
        ctx.check()
        shutil.move(partial, target)
        return target


def stop_process(proc):
    if proc.poll() is None:
        proc.kill()
        proc.wait()
