import wave

import numpy as np
import pytest

from app.errors import Cancelled, MediaError
from app.services.ffmpeg import FFmpeg

from tests.conftest import ffmpeg, needs_ffmpeg

pytestmark = needs_ffmpeg
FF = FFmpeg()


@pytest.mark.parametrize("name", ["clip.mp4", "clip.mov", "clip.mkv", "clip.avi", "clip.webm", "a.mp3", "a.wav", "a.aac", "a.m4a", "a.flac", "a.ogg"])
def test_probe_and_extract_every_format(media, tmp_path, name):
    info = FF.probe(media / name)
    assert info["hasAudio"] and info["duration"] == pytest.approx(2, abs=0.2) and info["sampleRate"] > 0
    assert (info["width"], info["height"], info["fps"]) == ((320, 240, 25.0) if info["hasVideo"] else (0, 0, None))
    FF.extract_audio(media / name, tmp_path / "out.wav", info["duration"])
    with wave.open(str(tmp_path / "out.wav")) as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (16000, 1, 2)
        assert w.getnframes() / 16000 == pytest.approx(2, abs=0.2)


def test_late_audio_keeps_video_timing(tmp_path):
    """Audio starting 1.5 s after the picture must not shift every subtitle 1.5 s early."""
    ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x120:rate=25:duration=4", "-itsoffset", "1.5",
           "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-map", "0:v", "-map", "1:a",
           "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", tmp_path / "late.mp4")
    FF.extract_audio(tmp_path / "late.mp4", tmp_path / "late.wav", 4)
    with wave.open(str(tmp_path / "late.wav")) as w:
        samples = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
    first_sound = np.argmax(np.abs(samples) > 500) / 16000
    assert first_sound == pytest.approx(1.5, abs=0.1)


def test_rotated_phone_video_reports_displayed_size(media, tmp_path):
    ffmpeg("-display_rotation", "90", "-i", media / "clip.mp4", "-c", "copy", tmp_path / "rot.mp4")
    info = FF.probe(tmp_path / "rot.mp4")
    assert (info["width"], info["height"]) == (240, 320)


@pytest.mark.parametrize("content", [b"", b"this is not a video" * 100, b"#EXTM3U\n#EXTINF:1,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n",
                                     b"ffconcat version 1.0\nfile '/etc/passwd'\n"])
def test_rejects_damaged_and_playlist_files(tmp_path, content):
    (tmp_path / "bad.mp4").write_bytes(content)
    with pytest.raises(MediaError):
        FF.probe(tmp_path / "bad.mp4")


def test_silent_video_is_reported(media):
    assert FF.probe(media / "silent.mp4")["hasAudio"] is False


def test_preview_copies_compatible_streams_and_converts_others(media, tmp_path):
    copied = tmp_path / "copy.mp4"
    FF.make_preview(media / "clip.mkv", copied, FF.probe(media / "clip.mkv"))
    converted = tmp_path / "conv.mp4"
    progress = []
    FF.make_preview(media / "clip.avi", converted, FF.probe(media / "clip.avi"), progress.append)
    for path in (copied, converted):
        info = FF.probe(path)
        assert (info["videoCodec"], info["width"], info["height"]) == ("h264", 320, 240)
    assert FF.probe(converted)["audioCodec"] == "mp3"  # already playable, so not re-encoded
    assert progress and 0 < progress[-1] <= 1


def test_cancel_stops_ffmpeg(media, tmp_path):
    with pytest.raises(Cancelled):
        FF.extract_audio(media / "clip.mp4", tmp_path / "x.wav", 2, cancelled=lambda: True)
