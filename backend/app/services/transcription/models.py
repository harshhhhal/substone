"""Model files: where they live, whether they are complete, and downloading them once."""
import logging
import threading
import time
from collections.abc import Callable
from pathlib import Path

from filelock import FileLock, Timeout

from ...config import Settings
from ...errors import JobError

log = logging.getLogger(__name__)

# Download sizes are approximate. These are the repositories Faster-Whisper itself uses.
CATALOG = {
    "tiny": ("Systran/faster-whisper-tiny", 75),
    "base": ("Systran/faster-whisper-base", 145),
    "small": ("Systran/faster-whisper-small", 485),
    "medium": ("Systran/faster-whisper-medium", 1530),
    "large-v2": ("Systran/faster-whisper-large-v2", 3090),
    "large-v3": ("Systran/faster-whisper-large-v3", 3090),
    "large-v3-turbo": ("mobiuslabsgmbh/faster-whisper-large-v3-turbo", 1620),
}
FILES = ["config.json", "preprocessor_config.json", "model.bin", "tokenizer.json", "vocabulary.*"]
STATE = ".subtitle-studio-download"


def real_name(model: str, settings: Settings) -> str:
    return settings.large_model if model == "large" else model


def model_dir(settings: Settings, name: str) -> Path:
    target = settings.models_dir / name
    # Older builds could finish downloading but fail to rename a locked folder.
    # Keep its cache and data usable in place, even on a read-only installation.
    legacy = settings.models_dir / f".{name}.partial"
    if legacy.is_dir() and not is_downloaded(target) and (not target.exists() or is_downloaded(legacy)):
        return legacy
    return target


def _has_files(path: Path) -> bool:
    def present(file: Path) -> bool:
        return file.is_file() and file.stat().st_size > 0

    return all(present(path / f) for f in ("model.bin", "config.json", "tokenizer.json")) and any(
        present(path / f) for f in ("vocabulary.json", "vocabulary.txt")
    )


def is_downloaded(path: Path) -> bool:
    try:
        # Existing installs and manually supplied models predate the state file.
        # Read it after checking the files so a download starting mid-check
        # cannot expose an uncommitted snapshot.
        if not _has_files(path):
            return False
        try:
            return (path / STATE).read_bytes() == b"ready"
        except FileNotFoundError:
            return True
    except OSError:
        return False


def ensure_model(settings: Settings, name: str, on_status: Callable[[str], None] | None = None) -> Path:
    """
    Returns the local folder of a model, downloading it first if needed. A download can't be
    interrupted from inside; cancelling ends the job's process, and the next attempt resumes.
    """
    if name not in CATALOG:
        raise JobError(f"Unknown model: {name}")
    target = model_dir(settings, name)
    if is_downloaded(target):
        return target
    if not settings.allow_model_download:
        raise JobError(f"The '{name}' model is not installed and downloading is turned off. Run download_models.bat {name}.")

    try:
        settings.models_dir.mkdir(parents=True, exist_ok=True)
        # The CLI and the transcription worker can run in separate processes.
        lock = FileLock(settings.models_dir / f".{name}.lock")
        while True:
            try:
                lock.acquire(timeout=1)
                break
            except Timeout:
                if on_status:
                    on_status(f"Waiting for another download of {name}")
        try:
            target = model_dir(settings, name)
            if not is_downloaded(target):
                _download(target, name, on_status)
            return target
        finally:
            lock.release()
    except PermissionError as e:
        raise JobError(f"Access denied while installing '{name}'. Check write access to {settings.models_dir} "
                       "and close programs locking its files, then retry. Downloaded files are retained.") from e
    except OSError as e:
        raise JobError(f"Could not save '{name}' in {settings.models_dir}. Check free space and write access. "
                       "Retry to resume the download.") from e


def _download(target: Path, name: str, on_status: Callable[[str], None] | None) -> None:
    from huggingface_hub import snapshot_download
    from tqdm import tqdm

    repo, size_mb = CATALOG[name]
    target.mkdir(parents=True, exist_ok=True)
    # Never replace or remove the directory. Windows can keep it open even
    # after the last file has closed. An interrupted write leaves a non-ready state.
    state = target / STATE
    state.write_bytes(b"downloading")
    done = threading.Event()

    received = 0
    lock = threading.Lock()

    class TransferProgress(tqdm):
        """Hub reports network transfer and local reconstruction separately."""
        def __init__(self, *args, **kwargs):
            self.transfer = kwargs.get("desc") == "Downloading bytes"
            kwargs["disable"] = True
            super().__init__(*args, **kwargs)

        def update(self, n=1):
            nonlocal received
            with lock:
                self.n += n
                if self.transfer:
                    received += n

    def publish():
        if on_status:
            with lock:
                got = received // 1_000_000
            on_status(f"Downloading the {name} model: {got} of about {size_mb} MB")

    def report():
        while not done.wait(0.5):
            publish()

    reporter = threading.Thread(target=report, daemon=True)
    reporter.start()
    log.info("Downloading %s from %s", name, repo)
    try:
        for attempt in range(4):
            try:
                options = {"tqdm_class": TransferProgress} if on_status else {}
                snapshot_download(repo, local_dir=target, allow_patterns=FILES, **options)
                break
            except PermissionError:
                if attempt == 3:
                    raise
                # Brief file locks from Windows indexing or virus scanning.
                time.sleep(0.5 * 2**attempt)
    except PermissionError:
        raise
    except Exception as e:
        log.error("Model download failed: %s", e)
        raise JobError(f"Couldn't download the '{name}' model. Check your internet connection and free disk space, "
                       f"then try again or run download_models.bat {name}. ({type(e).__name__})") from e
    finally:
        done.set()
        reporter.join(timeout=2)
    if not _has_files(target):
        raise JobError(f"The '{name}' download is incomplete. Try again.")
    state.write_bytes(b"ready")
    publish()
