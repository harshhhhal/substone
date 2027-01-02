from types import SimpleNamespace

import numpy as np
import pytest

from app.errors import JobError
from app.services.romanization import romanize
from app.services.transcription import detection, indic, models, pipeline


@pytest.mark.parametrize("language,mode,expected", [
    ("en", "native", "whisper"), ("ja", "native", "whisper"), ("hi", "native", "core"),
    ("mr", "native", "core"), ("ta", "romanized", "flex"), ("hne", "native", "flex"),
])
def test_opt_in_routing(language, mode, expected):
    assert pipeline.route({"engine": "auto", "mode": mode}, language, False)[0] == expected
    assert pipeline.route({}, "hi", False)[0] == "whisper"
    assert pipeline.route({"engine": "auto"}, "hi", True) == ("flex", "mixed")
    with pytest.raises(JobError):
        pipeline.route({"engine": "core"}, "ja", False)


def test_detection_scores_each_window_without_decoding(settings, monkeypatch):
    calls = []
    class Tiny:
        model = SimpleNamespace(is_multilingual=True)

        def detect_language(self, audio):
            calls.append(audio)
            p = audio
            return ("hi" if p > .5 else "en", max(p, 1-p), [("hi", p), ("en", 1-p)])

    ctx = SimpleNamespace(check=lambda: None, progress=lambda *_: None)
    monkeypatch.setattr(models, "is_downloaded", lambda _: True)
    monkeypatch.setattr(detection, "samples", lambda a: a)

    def load(path, device, compute, threads):
        assert path.name == "tiny" and (device, compute) == ("cpu", "int8")
        return Tiny()
    monkeypatch.setattr(detection.engine, "load_model", load)
    warnings = []
    lang, score = detection.detect(settings, [.95, .95, .2], 1, ctx, warnings)
    assert calls == [.95, .95, .2] and lang == "hi" and score == pytest.approx(.7)
    assert "mixed" in warnings[0]
    with pytest.raises(JobError, match="manually"):
        detection.detect(settings, [.99, .01], 1, ctx, [])
    monkeypatch.setattr(models, "is_downloaded", lambda _: False)
    with pytest.raises(JobError, match="manually"):
        detection.detect(settings, np.array([]), 1, ctx, [])


def test_reject_evenly_spread_times():
    result = {"text": "नमस्ते", "words": [{"word": "नमस्ते", "start": .1, "end": .8, "low_conf": False}],
              "meta": {"warnings": [], "fallback_chunks": 0}}
    assert indic.segments(result, [])[0]["words"] == [{"text": "नमस्ते", "start": .1, "end": .8}]
    result["meta"]["warnings"] = ["a repetition loop was collapsed: its word times are spread evenly"]
    with pytest.raises(JobError):
        indic.segments(result, [])
    result["meta"] = {"warnings": [], "fallback_chunks": 1}
    with pytest.raises(JobError):
        indic.segments(result, [])
    with pytest.raises(JobError):
        pipeline.whisper_segments([SimpleNamespace(text="untimed", words=None)])


@pytest.mark.parametrize("language,text,reading", [
    ("Japanese", "こんにちは!", "konnichiwa!"), ("zh", "你好", "ni hao"), ("Korean", "안녕하세요", "annyeonghaseyo"),
    ("Tamil", "நீங்கள் எப்படி இருக்கிறீர்கள்?", "neengal eppadi irukkireergal?"),
    ("ur", "آپ کیسے ہیں?", "aap kaise hain?"), ("Russian", "Привет, Sam!", "Privet, Sam!"),
    ("Arabic", "مرحبا AI", "marhaba AI"), ("bn", "বাংলা", "bangla"),
])
def test_offline_readings(language, text, reading):
    assert romanize(text, language) == reading


@pytest.mark.parametrize("language,word", [
    ("el", "Ελληνικά"), ("th", "สวัสดี"), ("te", "తెలుగు"), ("gu", "ગુજરાતી"),
    ("kn", "ಕನ್ನಡ"), ("ml", "മലയാളം"), ("pa", "ਪੰਜਾਬੀ"),
])
def test_additional_scripts(language, word):
    assert romanize(word, language).isascii()


def test_remove_only_managed_files(settings):
    target = settings.models_dir / "tiny"
    target.mkdir(parents=True)
    (target / "model.bin").write_bytes(b"test")
    (target / "notes").write_text("keep")
    with pytest.raises(JobError):
        models.manage(settings, "tiny", "delete", None)
    (target / models.STATE).write_bytes(b"ready")
    models.manage(settings, "tiny", "delete", None)
    assert not (target / "model.bin").exists()
    assert (target / "notes").read_text() == "keep"


def test_model_panel_serializes_changes(client, settings):
    from tests.conftest import wait_job
    target = settings.models_dir / "tiny"
    target.mkdir(exist_ok=True)
    for name in ("config.json", "tokenizer.json", "model.bin", "vocabulary.txt"):
        (target / name).write_text("sample")
    (target / models.STATE).write_bytes(b"ready")
    endpoint = "/api/system/models/tiny/"
    assert client.post(endpoint + "delete", json={}, headers={"origin": "https://example.com"}).status_code == 403
    for action in ("download", "delete"):
        response = client.post(endpoint + action, json={})
        done = wait_job(client, "/api/jobs/" + response.json()["job_id"])
        assert done["status"] == "completed", done
        assert client.get("/api/system/gpu").json()["last_run"] is None
    assert not models.is_downloaded(target)
    response = client.post("/api/romanize", json={"language": "Japanese", "words": ["こんにちは", "Sam"]})
    assert response.json() == ["konnichiwa", "Sam"]


def test_tiny_check_never_downloads(settings, monkeypatch):
    from app import download_models
    monkeypatch.setattr(download_models, "get_settings", lambda: settings)
    monkeypatch.setattr(models, "ensure_model", lambda *args, **kwargs: pytest.fail("unexpected download"))
    assert download_models.main(["--check", "tiny"]) == 1
