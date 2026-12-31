import json
import subprocess

import pytest

from app.services import export
from app.services.export import composition

from tests.conftest import ffmpeg, needs_ffmpeg, upload, wait_job

SETTINGS = {"kind": "video", "format": "MP4", "codec": "H.264", "resolution": "Original", "customWidth": 1920, "customHeight": 1080,
            "frameRate": "Original", "quality": 20, "burnIn": True}
PROJECT = {"id": "prj_1", "name": "Demo", "createdAt": 1, "updatedAt": 2, "duration": 2.0, "captions": [], "styles": [], "exports": [{"id": "old"}]}


def test_composition_sizes():
    vertical = {"width": 1080, "height": 1920, "fps": 29.97}
    assert composition({**SETTINGS, "resolution": "720p"}, vertical, 10) == {"width": 720, "height": 1280, "fps": 29.97, "durationInFrames": 300}
    assert composition({**SETTINGS, "resolution": "4K", "frameRate": "25"}, {"width": 1920, "height": 1080}, 1)["width"] == 3840
    assert composition(SETTINGS, None, 2) == {"width": 1920, "height": 1080, "fps": 30, "durationInFrames": 60}


def test_render_is_not_faked(client, settings):
    body = {"media_id": None, "project": PROJECT, "settings": SETTINGS, "animations": [{"id": "word_pop"}]}
    job = client.post("/api/export", json=body).json()["job_id"]
    done = wait_job(client, f"/api/export/{job}")
    assert done["status"] == "failed" and "Import a video" in done["error"] and "url" not in done
    manifest = json.loads((settings.exports_dir / job / "render-job.json").read_text(encoding="utf-8"))
    assert manifest["animations"] == [{"id": "word_pop"}] and "exports" not in manifest["project"]
    assert client.get(f"/api/export/{job}/file").status_code == 404
    assert not list(settings.exports_dir.glob("*/*.mp4"))


def test_invalid_codec_combination(client):
    r = client.post("/api/export", json={"project": PROJECT, "settings": {**SETTINGS, "format": "WebM"}})
    assert r.status_code == 422


@needs_ffmpeg
@pytest.mark.skipif(not export.get_renderer().available, reason="Requires the editor and local Chrome or Edge")
def test_animated_video_download(client, tmp_path):
    """Decode the result to catch missing captions, mistimed frames or dropped audio."""
    source = tmp_path / "black.mp4"
    ffmpeg("-f", "lavfi", "-i", "color=black:size=320x240:rate=24:duration=1",
           "-f", "lavfi", "-i", "sine=duration=1", "-c:v", "libx264", "-c:a", "aac", source)
    media_id = upload(client, source).json()["id"]
    caption = {"id": "line", "start": 0.25, "end": 0.75, "animationId": "word_pop",
               "words": [{"id": "word", "text": "नमस्ते Studio", "start": 0.25, "end": 0.75}]}
    body = {"media_id": media_id, "project": {**PROJECT, "duration": 1, "captions": [caption]}, "settings": SETTINGS}
    job = client.post("/api/export", json=body).json()["job_id"]
    done = wait_job(client, f"/api/export/{job}", timeout=120)
    assert done["status"] == "completed", done
    result = tmp_path / "download.mp4"
    result.write_bytes(client.get(done["url"]).content)
    info = export.FFmpeg().probe(result)
    assert info["hasAudio"] and info["videoCodec"] == "h264" and info["duration"] == pytest.approx(1, abs=0.05)
    frames = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(result), "-pix_fmt", "gray", "-f", "rawvideo", "-"])
    size = 320 * 240
    assert len(frames) == size * 24
    lit = [max(frames[i:i+size]) > 80 for i in range(0, len(frames), size)]
    assert lit == [False] * 6 + [True] * 12 + [False] * 6
    assert frames[6*size:7*size] != frames[12*size:13*size]


@needs_ffmpeg
def test_a_renderer_can_be_plugged_in(tmp_path, media, monkeypatch):
    """Proves the job, status and download path with a stand-in renderer (runs in-process)."""
    from app.main import create_app
    from tests.conftest import client_for, make_settings

    class StandIn(export.Renderer):
        available = True

        def render(self, manifest, media_path, output_dir, ctx):
            (output_dir / "out.mp4").write_bytes(media_path.read_bytes())
            return output_dir / "out.mp4"

    monkeypatch.setattr(export, "get_renderer", lambda: StandIn())
    with client_for(create_app(make_settings(tmp_path), isolate=False)) as c:
        media_id = upload(c, media / "clip.mp4").json()["id"]
        job = c.post("/api/export", json={"media_id": media_id, "project": PROJECT, "settings": SETTINGS}).json()["job_id"]
        done = wait_job(c, f"/api/export/{job}")
        assert done["status"] == "completed" and done["url"] == f"/api/export/{job}/file"
        assert c.get(done["url"]).content == (media / "clip.mp4").read_bytes()
