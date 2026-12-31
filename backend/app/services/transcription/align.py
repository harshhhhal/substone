"""
Optional path: refine word times with WhisperX (forced alignment with a wav2vec2 model).

It needs requirements-whisperx.txt (PyTorch and more). If it is missing or fails for any reason,
the word times from Faster-Whisper are kept and the job still succeeds.
"""
import difflib
import importlib.util
import logging
import re
from pathlib import Path

log = logging.getLogger(__name__)


def availability() -> tuple[bool, str]:
    """Checks that the package is installed without importing PyTorch."""
    if importlib.util.find_spec("whisperx") is None:
        return False, "WhisperX is not installed (optional: pip install -r requirements-whisperx.txt)."
    return True, ""


def align(segments: list[dict], audio, language: str, device: str, model_dir: Path) -> list[dict]:
    """Returns WhisperX words as [{'word', 'start'?, 'end'?}] in transcript order."""
    import torch
    import whisperx

    if device == "cuda" and not torch.cuda.is_available():
        device = "cpu"  # the default Windows PyTorch build is CPU only
    model, metadata = whisperx.load_align_model(language_code=language, device=device, model_dir=str(model_dir))
    payload = [{"start": s["start"], "end": s["end"], "text": s["text"]} for s in segments]
    result = whisperx.align(payload, model, metadata, audio, device, return_char_alignments=False)
    return [w for s in result["segments"] for w in s.get("words", [])]


_BARE = re.compile(r"[^\w]+", re.UNICODE)


def _key(word: str) -> str:
    return _BARE.sub("", word).lower() or word.strip()


def merge(words: list[dict], aligned: list[dict], duration: float) -> int:
    """
    Copy aligned times onto `words` in place, matching by text so that a skipped or split word
    cannot shift the others. Words without an aligned time keep theirs. Returns the number updated.
    """
    matcher = difflib.SequenceMatcher(a=[_key(w["text"]) for w in words], b=[_key(a.get("word", "")) for a in aligned], autojunk=False)
    updated = 0
    for block in matcher.get_matching_blocks():
        for k in range(block.size):
            target, source = words[block.a + k], aligned[block.b + k]
            start, end = source.get("start"), source.get("end")
            if start is None or end is None:
                continue
            start, end = float(start), float(end)
            if 0 <= start <= end <= duration + 0.5:
                target["start"], target["end"] = start, min(end, duration)
                updated += 1
    return updated
