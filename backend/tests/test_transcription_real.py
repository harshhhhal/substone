"""
Real speech through a real Faster-Whisper model, the same way the application runs it.
Skipped unless a tiny, base or small model is on disk (download_models.bat small).
"""
import os
from pathlib import Path

import pytest

from app.config import BACKEND_DIR
from app.main import create_app
from app.services.transcription import models

from tests.conftest import FIXTURES, client_for, ffmpeg, make_settings, needs_ffmpeg, upload, wait_job

MODELS = Path(os.environ.get("SS_TEST_MODELS_DIR", BACKEND_DIR / "models"))
MODEL = next((m for m in ("small", "base", "tiny") if models.is_downloaded(MODELS / m)), None)

pytestmark = [needs_ffmpeg, pytest.mark.skipif(MODEL is None, reason="no tiny, base or small model downloaded")]


@pytest.fixture(scope="module")
def app_client(tmp_path_factory):
    d = tmp_path_factory.mktemp("real")
    with client_for(create_app(make_settings(d, models_dir=MODELS))) as c:
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=320x240:rate=25", "-i", FIXTURES / "jfk.flac", "-shortest",
               "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", d / "jfk.mp4")
        yield c, upload(c, d / "jfk.mp4").json()["id"]


def transcribe(app_client, grouping=None, **settings):
    c, media_id = app_client
    body = {"media_id": media_id, "settings": {"model": MODEL, "device": "auto", **settings}}
    if grouping:
        body["grouping"] = grouping
    done = wait_job(c, f"/api/jobs/{c.post('/api/transcribe', json=body).json()['job_id']}", timeout=900)
    assert done["status"] == "completed", done
    return done["result"]


def spoken(result) -> str:
    return " ".join(w["text"] for c in result["captions"] for w in c["words"]).lower().replace(",", "").replace(".", "")


def test_detects_language_and_times_every_word(app_client):
    r = transcribe(app_client)
    assert "ask not what your country can do for you" in spoken(r)
    t = r["transcription"]
    assert t["language"] == "en" and t["languageDetected"] and t["languageProbability"] > 0.5
    assert r["engine"]["timestamps"] == "faster-whisper" and r["engine"]["model"] == MODEL
    words = [w for c in r["captions"] for w in c["words"]]
    assert all(0 <= w["start"] <= w["end"] <= 11.1 and 0 <= w["confidence"] <= 1 for w in words)
    assert [w["start"] for w in words] == sorted(w["start"] for w in words)
    # "ask" is spoken a little after 3 s in this recording.
    assert next(w for w in words if w["text"].lower().startswith("ask"))["start"] == pytest.approx(3.3, abs=0.7)


def test_chosen_language_grouping_and_legacy_timing_flag(app_client):
    r = transcribe(app_client, language="English", wordTimestamps=False, grouping={"mode": "words", "wordsPerCaption": 2})
    assert r["engine"]["timestamps"] == "faster-whisper" and r["transcription"]["languageProbability"] is None
    assert all(1 <= len(c["words"]) <= 2 for c in r["captions"])
    assert "country" in spoken(r)


def test_speaker_and_alignment_requests_are_answered_honestly(app_client):
    r = transcribe(app_client, diarization=True, align=True)
    text = " ".join(r["warnings"])
    assert "Speaker identification" in text
    assert r["engine"]["timestamps"] == "whisperx" or "Word timing was not refined" in text


@pytest.mark.parametrize("profile", ["core", "flex"])
def test_indic_when_installed(app_client, profile):
    if not models.is_downloaded(MODELS / f"indic-{profile}"):
        pytest.skip(f"{profile} weights are optional")
    result = transcribe(app_client, language="English", engine=profile, device="cpu")
    assert result["engine"]["timestamps"] == "indic-attention"
    assert "country" in spoken(result)
    assert all(w["start"] < w["end"] for c in result["captions"] for w in c["words"])
