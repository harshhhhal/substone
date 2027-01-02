'''Run pinned local Bodhan AI models in a separate environment.'''
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess

from ...errors import JobError


CODE_HASH = {
    "core": "212da15650c5317782be8003e27a77af11e4e75724a05f2fc3e3347d1f067a1a",
    "flex": "3bb66aea5a6802d66631c0a8923fbde1fe30bed840fcc6cd3bdc5f03d4f7cf8a",
}


def verify_code(path, profile):
    from .models import indic_files
    digest = hashlib.sha256()
    for file in sorted(indic_files("indic-" + profile)):
        if file.endswith(".py"):
            digest.update((path / file).read_bytes())
    if digest.hexdigest() != CODE_HASH[profile]:
        raise JobError("Indic model code changed. Reinstall the model from Settings.")


def runtime(cfg):
    return cfg.models_dir / ".indic-env" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def ready(cfg):
    return runtime(cfg).is_file() and (runtime(cfg).parent / ".ready").is_file()


def ensure_runtime(cfg, status):
    if ready(cfg):
        return
    if not cfg.allow_model_download:
        raise JobError("Indic runtime missing. Run backend/setup_indic.bat to install it.")
    from ...setup_indic import install
    if status:
        status("Installing the separate Indic runtime")
    try:
        install(cfg)
    except (OSError, subprocess.CalledProcessError) as exc:
        raise JobError("Indic setup failed. Check disk space and retry with backend/setup_indic.bat.") from exc


def decode(cfg, path, wav, language, mode, device, profile, ctx):
    args = [runtime(cfg), "-I", Path(__file__).with_name("indic_worker.py"), path, wav, language, mode, device, profile]
    with (wav.parent / "indic.log").open("w+b") as log:
        process = subprocess.Popen(args, stdout=log, stderr=log)
        try:
            while process.poll() is None:
                ctx.check()
                try:
                    process.wait(timeout=0.3)
                except subprocess.TimeoutExpired:
                    continue
        finally:
            if process.poll() is None:
                process.kill()
                process.wait()
        if process.returncode:
            log.seek(max(0, log.tell() - 1000))
            detail = log.read().decode(errors="replace").strip().splitlines()
            raise JobError("Indic inference failed. Check free memory and backend/setup_indic.bat. "
                           + (detail[-1][:240] if detail else str(process.returncode)))
    return json.loads(wav.with_suffix(".json").read_text())


def segments(result, warnings):
    meta = result["meta"]
    # Both pinned helpers sometimes substitute evenly spaced timestamps.
    if meta["fallback_chunks"] or any("spread evenly" in note for note in meta["warnings"]):
        raise JobError("Indic could not align every word. Try a shorter clip or Faster-Whisper.")
    warnings.extend(meta["warnings"])
    if any(w["low_conf"] for w in result["words"]):
        warnings.append("Some Indic word boundaries have low confidence. Review the timing.")
    words = []
    for w in result["words"]:
        if not (0 <= w["start"] < w["end"] and math.isfinite(w["end"])):
            raise JobError("Indic returned invalid word timings. Try Faster-Whisper.")
        words.append({"text": w["word"], "start": w["start"], "end": w["end"]})
    if not words:
        raise JobError("Indic found no timed speech.")
    return [{"text": result["text"], "start": words[0]["start"], "end": words[-1]["end"], "words": words}]


def run(cfg, path, wav, language, mode, device, profile, ctx, warnings):
    verify_code(path, profile)
    ctx.progress("Transcribing with Indic-Transcribe " + profile.title(), 12)
    try:
        result = decode(cfg, path, wav, language, mode, device, profile, ctx)
    except JobError:
        if device != "cuda":
            raise
        device = "cpu"
        warnings.append("Indic GPU inference failed. Retried on CPU.")
        ctx.progress("Retrying Indic on CPU", 13)
        result = decode(cfg, path, wav, language, mode, device, profile, ctx)
    return segments(result, warnings), device, result["compute"]
