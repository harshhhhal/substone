"""Exercise the installation protocol without downloading model weights."""
import os
from concurrent.futures import ThreadPoolExecutor
from threading import Event

import huggingface_hub
import pytest

from app.errors import JobError
from app.services.transcription import models


def populate(folder, vocabulary="vocabulary.json"):
    folder.mkdir(exist_ok=True)
    for filename in (models.indic_files(folder.name) if folder.name in models.REVISIONS else ("model.bin", "config.json", "tokenizer.json", vocabulary)):
        (folder / filename).parent.mkdir(parents=True, exist_ok=True)
        (folder / filename).write_bytes(b"fixture")


def test_progress_counts_only_network_bytes(settings, monkeypatch):
    settings.allow_model_download = True
    messages = []

    def snapshot(repo, *, local_dir, tqdm_class, **kwargs):
        transfer = tqdm_class(desc="Downloading bytes", total=0, unit="B")
        reconstruction = tqdm_class(desc="Reconstructing (incomplete total...)", unit="B")
        reconstruction.update(60_000_000)
        transfer.update(2_000_000)
        transfer.update(3_000_000)
        populate(local_dir)

    monkeypatch.setattr(huggingface_hub, "snapshot_download", snapshot)
    models.ensure_model(settings, "tiny", messages.append)
    assert messages[-1] == "Downloading the tiny model: 5 of about 75 MB"


@pytest.mark.parametrize("name", models.CATALOG)
def test_download_without_directory_renames(settings, monkeypatch, name):
    settings.allow_model_download = True
    target = settings.models_dir / name
    calls = []

    def deny_rename(*args, **kwargs):
        raise PermissionError("Windows directory lock")

    def snapshot(repo, *, local_dir, allow_patterns, revision=None, token=None):
        assert revision == models.REVISIONS.get(name)
        assert token is (True if name in models.REVISIONS else None)
        calls.append(repo)
        assert local_dir == target
        populate(local_dir)
        assert not models.is_downloaded(target)

    with monkeypatch.context() as patch:
        patch.setattr(os, "rename", deny_rename)
        patch.setattr(os, "replace", deny_rename)
        patch.setattr(huggingface_hub, "snapshot_download", snapshot)
        assert models.ensure_model(settings, name) == target
        assert models.ensure_model(settings, name) == target
    assert calls == [models.CATALOG[name][0]]
    assert models.is_downloaded(target)
    assert not (settings.models_dir / f".{name}.partial").exists()


def test_cancel_after_files_arrive_resumes_in_place(settings, monkeypatch):
    settings.allow_model_download = True
    target = settings.models_dir / "base"
    target.mkdir()
    keep = target / "user-notes.txt"
    keep.write_text("keep")

    def interrupted(repo, *, local_dir, **kwargs):
        populate(local_dir, "vocabulary.txt")
        raise ConnectionError("network lost")

    monkeypatch.setattr(huggingface_hub, "snapshot_download", interrupted)
    with pytest.raises(JobError, match="Couldn't download"):
        models.ensure_model(settings, "base")
    assert not models.is_downloaded(target)

    def resume(repo, *, local_dir, **kwargs):
        assert local_dir == target
        assert (local_dir / "model.bin").read_bytes() == b"fixture"

    monkeypatch.setattr(huggingface_hub, "snapshot_download", resume)
    assert models.ensure_model(settings, "base") == target
    assert models.is_downloaded(target)
    assert keep.read_text() == "keep"


def test_older_download_works_offline_in_locked_folder(settings):
    old = settings.models_dir / ".large-v3.partial"
    populate(old)
    assert models.ensure_model(settings, "large-v3") == old
    assert not (settings.models_dir / "large-v3").exists()
    current = settings.models_dir / "large-v3"
    populate(current)
    assert models.ensure_model(settings, "large-v3") == current


def test_resume_legacy_cache(settings, monkeypatch):
    settings.allow_model_download = True
    old = settings.models_dir / ".small.partial"
    old.mkdir()
    (old / ".cache").mkdir()

    def snapshot(repo, *, local_dir, **kwargs):
        assert local_dir == old and (old / ".cache").is_dir()
        populate(local_dir)

    monkeypatch.setattr(huggingface_hub, "snapshot_download", snapshot)
    assert models.ensure_model(settings, "small") == old
    assert models.is_downloaded(models.model_dir(settings, "small"))


def test_empty_weights_never_ready(settings, monkeypatch):
    settings.allow_model_download = True

    def snapshot(repo, *, local_dir, **kwargs):
        populate(local_dir)
        (local_dir / "model.bin").write_bytes(b"")

    monkeypatch.setattr(huggingface_hub, "snapshot_download", snapshot)
    with pytest.raises(JobError, match="incomplete"):
        models.ensure_model(settings, "tiny")
    assert not models.is_downloaded(settings.models_dir / "tiny")


@pytest.mark.parametrize("locked_attempts", [2, 4])
def test_temporary_and_persistent_file_locks(settings, monkeypatch, locked_attempts):
    settings.allow_model_download = True
    calls = []

    def snapshot(repo, *, local_dir, **kwargs):
        calls.append(local_dir)
        if len(calls) <= locked_attempts:
            raise PermissionError("WinError 5")
        populate(local_dir)

    monkeypatch.setattr(models.time, "sleep", lambda _: None)
    monkeypatch.setattr(huggingface_hub, "snapshot_download", snapshot)
    if locked_attempts == 4:
        with pytest.raises(JobError, match="Access denied"):
            models.ensure_model(settings, "tiny")
        assert not models.is_downloaded(settings.models_dir / "tiny")
    else:
        assert models.is_downloaded(models.ensure_model(settings, "tiny"))
    assert len(calls) == min(4, locked_attempts + 1)


def test_simultaneous_requests_share_download(settings, monkeypatch):
    settings.allow_model_download = True
    started, finish = Event(), Event()
    calls = []

    def snapshot(repo, *, local_dir, **kwargs):
        calls.append(local_dir)
        populate(local_dir)
        started.set()
        assert finish.wait(5)

    monkeypatch.setattr(huggingface_hub, "snapshot_download", snapshot)
    waiting = Event()
    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(models.ensure_model, settings, "medium")
        assert started.wait(5)
        second = pool.submit(models.ensure_model, settings, "medium", lambda _: waiting.set())
        try:
            assert waiting.wait(4)
        finally:
            finish.set()
        assert first.result() == second.result() == settings.models_dir / "medium"
    assert len(calls) == 1
