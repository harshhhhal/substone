"""The transcription job: audio extraction, model, transcription, optional alignment, captions."""
import logging
import time
import wave
from pathlib import Path

import numpy as np

from ...config import Settings
from ...core.languages import CORE, FLEX, WHISPER, NAMES, resolve_language
from ...errors import JobError
from .. import captions, hardware
from ..ffmpeg import FFmpeg
from . import align, detection, engine, indic, models

log = logging.getLogger(__name__)


def read_wav(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as f:
        data = f.readframes(f.getnframes())
    return np.frombuffer(data, dtype="<i2").astype(np.float32) / 32768.0


def build_options(cfg: Settings, request: dict) -> tuple[dict, bool]:
    s = request["settings"]
    language, hinglish = resolve_language(s["language"])
    prompt = s.get("initialPrompt", "").strip()
    if hinglish:
        language = cfg.hinglish_language
        prompt = f"{cfg.hinglish_prompt} {prompt}".strip()
    options = {
        "language": language,
        "task": "transcribe",  # never translate
        "beam_size": cfg.beam_size,
        "word_timestamps": True,
        "vad_filter": s["vadFilter"],
        "initial_prompt": prompt or None,
        "language_detection_segments": 3,
    }
    if s["vadFilter"]:
        options["vad_parameters"] = {"min_silence_duration_ms": 500}
    return options, hinglish


def assemble(segments: list[dict], grouping: dict, duration: float) -> list[dict]:
    words = [w for s in segments for w in s["words"]]
    return captions.group(captions.clean_words(words, duration), grouping)


def route(settings, language, hinglish):
    choice = settings.get("engine", "whisper")
    mode = settings.get("mode", "native")
    if choice == "auto":
        if language not in FLEX or (language == "en" and not hinglish):
            choice = "whisper"
        else:
            choice = "flex" if hinglish or language not in CORE or mode != "native" else "core"
            if hinglish and mode == "native":
                mode = "mixed"
    if language not in {"core": CORE, "flex": FLEX, "whisper": WHISPER}[choice]:
        raise JobError(f"{choice} does not support {NAMES.get(language, language)}. Choose another engine.")
    return choice, mode if choice == "flex" else "native"


def whisper_segments(raw):
    segments = []
    for seg in raw:
        if not seg.text.strip():
            continue
        words = [{"text": w.word.strip(), "start": float(w.start), "end": float(w.end),
                  "confidence": float(w.probability)} for w in seg.words or [] if w.word.strip()]
        if not words:
            raise JobError("Whisper returned no word timings. Try a larger model.")
        segments.append({"start": round(float(seg.start), 3), "end": round(float(seg.end), 3),
                         "text": seg.text.strip(), "words": words})
    return segments


def run_transcription(payload: dict, ctx) -> dict:
    cfg = Settings(**payload["config"])
    if "model_action" in payload:
        return models.manage(cfg, payload["name"], payload["model_action"], ctx)
    request, info = payload["request"], payload["media_info"]
    started = time.monotonic()
    duration = float(info["duration"])
    if not info.get("hasAudio"):
        raise JobError("This file has no audio track, so there is nothing to transcribe.")
    options, hinglish = build_options(cfg, request)
    settings = request["settings"]

    ctx.progress("Extracting audio", 1)
    wav = Path(payload["work_dir"]) / "audio.wav"
    FFmpeg(cfg.ffmpeg_path, cfg.ffprobe_path).extract_audio(
        Path(payload["media_path"]), wav, duration, lambda p: ctx.progress("Extracting audio", 1 + 7 * p), lambda: ctx.cancelled)
    audio = read_wav(wav)
    if not audio.size:
        raise JobError("The audio track is empty.")

    hw = hardware.detect()
    model_choice, device, compute, warnings = hardware.resolve_plan(hw, settings["model"], settings["device"], settings["computeType"])
    warnings += payload.get("warnings", [])
    if payload.get("force_cpu"):
        device, compute = "cpu", "int8"
    if settings.get("diarization"):
        warnings.append("Speaker identification is not available yet, so no speaker names were added.")
    threads = engine.cpu_threads(cfg, hw.cpu_count)
    language, probability = options["language"], None
    if language is None:
        language, probability = detection.detect(cfg, audio, threads, ctx, warnings)
        options["language"] = language
    choice, mode = route(settings, language, hinglish)
    whisper_name = models.real_name(model_choice, cfg)
    name = whisper_name if choice == "whisper" else f"indic-{choice}"
    if (settings.get("engine") == "auto" and choice != "whisper" and cfg.allow_model_download
            and not models.is_downloaded(models.model_dir(cfg, name))):
        from ..indic_access import check_access
        if check_access(choice)["state"] in ("signed_out", "restricted"):
            raise JobError(f"Hugging Face access required for {name}. Sign in to continue.")
    path = models.ensure_model(cfg, name, lambda s: ctx.progress(s, 9))
    ctx.check()

    def on_segment(segment, meta):
        done = min(1.0, segment.end / duration) if duration else 0
        ctx.progress("Transcribing", 12 + 73 * done)

    if choice == "whisper":
        if hinglish:
            warnings.append("Whisper has no Hinglish mode. Check the script and spelling: some words may be in Devanagari.")
        raw, _, device, compute, engine_warnings = engine.run(
            path, audio, options, device, compute, threads,
            on_segment, lambda s: ctx.progress(s, 12 if s == "Transcribing" else 11), ctx.check)
        warnings += engine_warnings
        segments = whisper_segments(raw)
        method = "faster-whisper"
    else:
        indic.ensure_runtime(cfg, lambda s: ctx.progress(s, 10))
        segments, device, compute = indic.run(cfg, path, wav, language, mode, device, choice, ctx, warnings)
        method = "indic-attention"
    wav.unlink(missing_ok=True)
    if not any(s["words"] for s in segments):
        raise JobError("No speech was detected. If there is speech, try turning off 'Skip silence', choosing the language, or a larger model.")

    def result(method: str) -> dict:
        return {
            "captions": assemble(segments, request["grouping"], duration),
            "transcription": {
                "language": language,
                "languageName": NAMES.get(language, language),
                "languageProbability": round(probability, 4) if probability is not None else None,
                "languageDetected": probability is not None,
                "duration": duration,
                "text": " ".join(s["text"] for s in segments),
                "segments": [{"id": i, **s} for i, s in enumerate(segments)],
            },
            "engine": {"model": name, "device": device, "computeType": compute, "timestamps": method,
                       "processingSeconds": round(time.monotonic() - started, 1)},
            "warnings": warnings,
        }

    if settings.get("align") and choice == "whisper":
        ok, reason = align.availability()
        if not ok:
            warnings.append(f"Word timing was not refined. {reason}")
        else:
            ctx.partial(result(method))
            ctx.progress("Aligning words", 87)
            try:
                words = [w for s in segments for w in s["words"]]
                aligned = align.align(segments, audio, language, device, cfg.models_dir / "alignment")
                if align.merge(words, aligned, duration):
                    method = "whisperx"
                else:
                    warnings.append("WhisperX aligned no words, so the model's own timings were kept.")
            except Exception as e:  # optional step: never lose a finished transcript over it
                log.exception("Alignment failed")
                warnings.append(f"Word timing was not refined: {str(e).splitlines()[0][:200] if str(e) else type(e).__name__}")
    ctx.progress("Building captions", 97)
    return result(method)


def retry_on_cpu(kind: str, payload: dict) -> dict | None:
    """If the process died on the GPU (a native crash), run the same job once on the CPU."""
    if kind != "transcription" or "model_action" in payload or payload.get("force_cpu") or payload["request"]["settings"]["device"] == "cpu" or not hardware.detect().cuda_usable:
        return None
    return {**payload, "force_cpu": True, "warnings": ["The GPU process crashed, so this was run again on the CPU. See TROUBLESHOOTING.md."]}
