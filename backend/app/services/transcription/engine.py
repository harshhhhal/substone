"""The Faster-Whisper path: load a model and transcribe, falling back from GPU to CPU when needed."""
import logging
from collections.abc import Callable

from ...config import Settings

log = logging.getLogger(__name__)


def is_gpu_error(error: BaseException) -> bool:
    text = str(error).lower()
    return any(k in text for k in ("cuda", "cublas", "cudnn", "out of memory", "gpu"))


def cpu_threads(settings: Settings, available: int) -> int:
    return settings.cpu_threads or max(1, min(8, available))


def load_model(path, device: str, compute_type: str, threads: int):
    from faster_whisper import WhisperModel

    if device == "cuda":
        from ..hardware import prepare_cuda_libraries

        prepare_cuda_libraries()
    log.info("Loading %s on %s (%s)", path.name, device, compute_type)
    return WhisperModel(str(path), device=device, compute_type=compute_type, cpu_threads=threads, local_files_only=True)


def fallbacks(device: str, compute_type: str) -> list[tuple[str, str]]:
    """What to try, in order. INT8 needs less GPU memory than the float16 modes."""
    if device != "cuda":
        return [("cpu", "int8")]
    steps = [("cuda", compute_type)]
    if compute_type != "int8":
        steps.append(("cuda", "int8"))
    return [*steps, ("cpu", "int8")]


def run(path, audio, options: dict, device: str, compute_type: str, threads: int,
        on_segment: Callable, on_status: Callable[[str], None], check: Callable[[], None]):
    """
    Returns (segments, info, device, compute_type, warnings). `on_segment` receives each segment
    as it is decoded. A GPU failure restarts the file with the next option in `fallbacks`.
    """
    warnings: list[str] = []
    steps = fallbacks(device, compute_type)
    for i, (dev, compute) in enumerate(steps):
        model = None
        try:
            check()
            on_status(f"Loading model on {'GPU' if dev == 'cuda' else 'CPU'}")
            model = load_model(path, dev, compute, threads)
            check()
            on_status("Detecting language" if options.get("language") is None else "Transcribing")
            stream, info = model.transcribe(audio, **options)  # language is detected here
            on_status("Transcribing")
            segments = []
            for segment in stream:  # decoding happens here, one window at a time
                check()
                segments.append(segment)
                on_segment(segment, info)
            return segments, info, dev, compute, warnings
        except (RuntimeError, ValueError, MemoryError) as e:
            if i == len(steps) - 1 or dev != "cuda" or not (is_gpu_error(e) or isinstance(e, MemoryError)):
                raise
            nxt = steps[i + 1]
            log.warning("GPU run failed (%s); retrying with %s/%s", e, *nxt)
            warnings.append(f"The GPU run failed ({str(e).splitlines()[0][:160]}). Retried with {nxt[1]} on the {'GPU' if nxt[0] == 'cuda' else 'CPU'}.")
        finally:
            del model  # free GPU memory before the next attempt or the alignment model
    raise RuntimeError("No transcription option was available.")
