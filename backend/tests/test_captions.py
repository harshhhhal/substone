import json
import random

from app.core.languages import NAMES, resolve_language
from app.services import captions

from tests.conftest import FIXTURES

GROUPING = {"mode": "sentence", "wordsPerCaption": 3, "maxChars": 32, "maxWords": 7, "minDuration": 0.6, "maxDuration": 6, "gap": 0.04}
VOCAB = "so we went to the market. Really? yes! नमस्ते दोस्तों। क्या हाल کیسے ہو۔ ok 👍 supercalifragilistic a I".split()


def cases():
    """Seeded random word streams with pauses, overlaps of limits and several scripts."""
    rng = random.Random(7)
    out = []
    for n in range(40):
        t, words = 0.0, []
        for i in range(rng.randint(1, 60)):
            t = captions.round3(t + rng.choice([0, 0.02, 0.1, 0.5, 1.2, 3]))
            d = rng.choice([0.05, 0.2, 0.4, 0.9, 7])
            words.append({"id": f"w{n}_{i}", "text": rng.choice(VOCAB), "start": t, "end": captions.round3(t + d)})
            t = captions.round3(t + d)
        grouping = {**GROUPING, "mode": rng.choice(["words", "sentence"]), "wordsPerCaption": rng.randint(1, 5),
                    "maxChars": rng.choice([8, 20, 32]), "maxWords": rng.randint(2, 10), "maxDuration": rng.choice([2, 6]),
                    "gap": rng.choice([0, 0.04, 0.3])}
        out.append({"words": words, "grouping": grouping})
    return out


def strip(result):
    return [{"start": c["start"], "end": c["end"], "words": [[w["text"], w["start"], w["end"]] for w in c["words"]]} for c in result]


def test_parity_fixture_is_current():
    """tests/parity.test.ts in the frontend checks that regroup() in TypeScript gives these results too."""
    expected = [{**case, "expected": strip(captions.group(case["words"], case["grouping"]))} for case in cases()]
    path = FIXTURES / "grouping.json"
    if not path.exists():
        path.write_text(json.dumps(expected, ensure_ascii=False), encoding="utf-8")
    assert json.loads(path.read_text(encoding="utf-8")) == expected


def test_sentences_pauses_and_limits():
    words = [{"id": str(i), "text": t, "start": s, "end": s + 0.3} for i, (t, s) in
             enumerate([("Hello", 0), ("there.", 0.4), ("New", 0.8), ("line", 1.2), ("after", 3.0), ("pause", 3.4)])]
    out = captions.group(words, GROUPING)
    assert [" ".join(w["text"] for w in c["words"]) for c in out] == ["Hello there.", "New line", "after pause"]
    assert all(c["words"][0]["start"] >= c["start"] and c["words"][-1]["end"] <= c["end"] for c in out)
    assert all(a["end"] <= b["start"] for a, b in zip(out, out[1:]))


def test_clean_words_orders_bad_model_timestamps():
    out = captions.clean_words([{"text": " a ", "start": 1.0, "end": 2.0}, {"text": "  ", "start": 2, "end": 3},
                                {"text": "b", "start": 1.5, "end": 1.2}, {"text": "c", "start": 9, "end": 99}], duration=10)
    assert [w["text"] for w in out] == ["a", "b", "c"]
    assert out[0]["end"] <= out[1]["start"] <= out[1]["end"]
    assert out[2]["end"] == 10
    assert len({w["id"] for w in out}) == 3


def test_time_words_covers_the_range():
    w = captions.time_words("This is my new project", 1.2, 2.85)
    assert (w[0]["start"], w[-1]["end"], len(w)) == (1.2, 2.85, 5)


def test_languages():
    assert resolve_language("Auto") == (None, False)
    assert resolve_language("Hinglish") == (None, True)
    for name, code in {"Hindi": "hi", "Marathi": "mr", "Malayalam": "ml", "Tamil": "ta", "Telugu": "te", "Kannada": "kn",
                       "Bengali": "bn", "Gujarati": "gu", "Punjabi": "pa", "Urdu": "ur", "English": "en", "fr": "fr"}.items():
        assert resolve_language(name) == (code, False)
    assert len(NAMES) == 112
    assert resolve_language('Odia') == ('or', False)
    from faster_whisper.tokenizer import _LANGUAGE_CODES

    from app.core.languages import WHISPER
    assert WHISPER == set(_LANGUAGE_CODES)
