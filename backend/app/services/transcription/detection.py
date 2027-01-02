'''Language-only inference on bounded samples of speech.'''
from collections import Counter

import numpy as np

from ...core.languages import NAMES
from ...errors import JobError
from . import engine, models


def samples(audio):
    from faster_whisper.vad import VadOptions, get_speech_timestamps

    spans = get_speech_timestamps(audio, VadOptions(min_silence_duration_ms=400))
    if not spans:
        raise JobError("No speech found for detection. Select the language manually.")
    # Sample in speech time so pauses and long instrumental intros do not dominate.
    speech = np.concatenate([audio[s["start"]:s["end"]] for s in spans])
    count = min(5, max(1, len(speech) // (16000 * 5)))
    for part in np.array_split(speech, count):
        offset = max(0, (len(part) - 12 * 16000) // 2)
        yield part[offset:offset + 12 * 16000]


def detect(cfg, audio, threads, ctx, warnings):
    path = models.model_dir(cfg, "tiny")
    if not models.is_downloaded(path):
        raise JobError("Install multilingual Tiny in Settings or select a language manually.")
    ctx.progress("Detecting language with Tiny", 8)
    scores = Counter()
    winners = set()
    count = 0
    clips = list(samples(audio))
    try:
        model = engine.load_model(path, "cpu", "int8", threads)
        try:
            if not model.model.is_multilingual:
                raise ValueError("English-only Tiny")
            for clip in clips:
                ctx.check()
                lang, prob, distribution = model.detect_language(audio=clip)
                scores.update(dict(distribution))
                if prob >= 0.5:
                    winners.add(lang)
                count += 1
        finally:
            del model
    except (RuntimeError, ValueError, OSError, MemoryError) as exc:
        raise JobError("Tiny could not detect speech. Check memory, reinstall Tiny or select a language manually.") from exc
    (first, a), (second, b) = scores.most_common(2)
    if a / count < 0.55 or (a - b) / count < 0.2:
        raise JobError(f"Uncertain language ({NAMES.get(first, first)} or {NAMES.get(second, second)}). "
                       "Choose a language manually, or Hinglish for mixed Hindi and English.")
    if len(winners) > 1 or b / count >= 0.2:
        warnings.append("Possible mixed speech: " + ", ".join(NAMES.get(k, k) for k in sorted(winners | {first, second})))
    return first, a / count
