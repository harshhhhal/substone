import shutil
import subprocess
import sys
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

FIXTURES = Path(__file__).parent / "fixtures"
FFMPEG = shutil.which("ffmpeg")
needs_ffmpeg = pytest.mark.skipif(not FFMPEG, reason="FFmpeg is not installed")


def ffmpeg(*args) -> None:
    subprocess.run([FFMPEG, "-v", "error", "-y", *map(str, args)], check=True)


def make_settings(root: Path, **overrides) -> Settings:
    values = dict(data_dir=root / "data", models_dir=root / "models", temp_dir=root / "temp", exports_dir=root / "exports",
                  log_dir=root / "logs", allow_model_download=False, _env_file=None)
    values.update(overrides)
    s = Settings(**values)
    s.ensure_dirs()
    return s


def client_for(app) -> TestClient:
    return TestClient(app, base_url="http://127.0.0.1:8000")


def wait_job(client, url: str, timeout: float = 60) -> dict:
    end = time.time() + timeout
    while time.time() < end:
        job = client.get(url).json()
        if job["status"] in ("completed", "failed"):
            return job
        time.sleep(0.05)
    raise AssertionError(f"job did not finish: {job}")


@pytest.fixture
def settings(tmp_path):
    return make_settings(tmp_path)


@pytest.fixture
def client(settings):
    with client_for(create_app(settings)) as c:
        yield c


@pytest.fixture(scope="session")
def media(tmp_path_factory):
    """Small generated files in every supported format."""
    if not FFMPEG:
        pytest.skip("FFmpeg is not installed")
    d = tmp_path_factory.mktemp("media")
    tone = ["-f", "lavfi", "-i", "sine=frequency=440:duration=2"]
    picture = ["-f", "lavfi", "-i", "testsrc2=size=320x240:rate=25:duration=2"]
    h264 = ["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p"]
    ffmpeg(*picture, *tone, *h264, "-c:a", "aac", "-shortest", d / "clip.mp4")
    ffmpeg("-i", d / "clip.mp4", "-c", "copy", d / "clip.mov")
    ffmpeg("-i", d / "clip.mp4", "-c", "copy", d / "clip.mkv")
    ffmpeg(*picture, *tone, "-c:v", "mpeg4", "-c:a", "libmp3lame", "-shortest", d / "clip.avi")
    ffmpeg(*picture, *tone, "-c:v", "libvpx", "-c:a", "libopus", "-shortest", d / "clip.webm")
    for name, codec in {"a.mp3": "libmp3lame", "a.wav": "pcm_s16le", "a.aac": "aac", "a.m4a": "aac", "a.flac": "flac", "a.ogg": "libvorbis"}.items():
        ffmpeg(*tone, "-c:a", codec, d / name)
    ffmpeg(*picture, *h264, d / "silent.mp4")
    return d


def upload(client, path: Path, name: str | None = None):
    with path.open("rb") as f:
        return client.post("/api/media/import", files={"file": (name or path.name, f)})
