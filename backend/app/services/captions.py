"""
Python port of the grouping rules in the frontend's src/lib/captions.ts, so captions made by the
backend match what "Regroup" in the editor would produce. tests/test_parity.py compares the two.
"""
import math
import re
import uuid

SENTENCE_END = re.compile(r"""[.!?।۔؟。！？]["')\]]?$""")


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def round3(v: float) -> float:
    return math.floor(v * 1000 + 0.5) / 1000  # same rounding as JavaScript's Math.round


def _clamp(v: float, low: float, high: float) -> float:
    return min(high, max(low, v))


def _length(s: str) -> int:
    return len(s.encode("utf-16-le")) // 2  # JavaScript string length


def time_words(text: str, start: float, end: float) -> list[dict]:
    """Spread a string over a time range, giving longer words more time."""
    parts = text.split()
    total = sum(_length(p) + 1 for p in parts)
    out, t = [], start
    for i, p in enumerate(parts):
        nxt = end if i == len(parts) - 1 else t + ((end - start) * (_length(p) + 1)) / total
        out.append({"id": new_id("w"), "text": p, "start": round3(t), "end": round3(nxt)})
        t = nxt
    return out


def clean_words(words: list[dict], duration: float) -> list[dict]:
    """Model timestamps can overlap, run backwards or pass the end of the file. Make them orderly."""
    out: list[dict] = []
    floor = 0.0
    limit = duration if duration > 0 else math.inf
    for w in words:
        text = w["text"].strip()
        if not text:
            continue
        start = _clamp(float(w["start"]), floor, limit)
        end = _clamp(float(w["end"]), start, limit)
        if out and out[-1]["end"] > start:
            out[-1]["end"] = max(out[-1]["start"], start)
        item = {"id": new_id("w"), "text": text, "start": round3(start), "end": round3(end)}
        if w.get("confidence") is not None:
            item["confidence"] = round(float(w["confidence"]), 4)
        out.append(item)
        floor = item["start"]
    return out


def group(words: list[dict], g: dict) -> list[dict]:
    """Same as regroup() in the frontend. `g` is the GroupingSettings object."""
    captions: list[dict] = []
    bucket: list[dict] = []

    def flush():
        if bucket:
            captions.append({"id": new_id("cap"), "start": bucket[0]["start"], "end": bucket[-1]["end"],
                             "words": [dict(w) for w in bucket], "styleId": "", "animationId": "", "edited": False})
            bucket.clear()

    for word in words:
        if bucket:
            too_long = word["end"] - bucket[0]["start"] > g["maxDuration"]
            pause = word["start"] - bucket[-1]["end"] > 0.8
            if too_long or pause:
                flush()
        bucket.append(word)
        limit = g["wordsPerCaption"] if g["mode"] == "words" else g["maxWords"]
        chars = _length(" ".join(w["text"] for w in bucket))
        if len(bucket) >= limit or chars >= g["maxChars"] * 2 or (g["mode"] == "sentence" and SENTENCE_END.search(word["text"])):
            flush()
    flush()
    return apply_timing(captions, g)


def apply_timing(captions: list[dict], g: dict) -> list[dict]:
    """Enforce minimum duration, maximum duration and the gap between neighbouring captions."""
    out = []
    for i, c in enumerate(captions):
        end = _clamp(c["end"], c["start"] + g["minDuration"], c["start"] + max(g["maxDuration"], g["minDuration"]))
        if i + 1 < len(captions):
            end = min(end, max(c["words"][-1]["start"] + 0.05, captions[i + 1]["start"] - g["gap"]))
        out.append(_fit({**c, "end": round3(end)}))
    return out


def _fit(c: dict) -> dict:
    words = []
    for w in c["words"]:
        start = _clamp(w["start"], c["start"], c["end"])
        words.append({**w, "start": round3(start), "end": round3(_clamp(w["end"], start, c["end"]))})
    return {**c, "words": words}
