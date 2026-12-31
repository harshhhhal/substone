import json

from fastapi import APIRouter, Depends

from .. import __version__
from ..services import hardware
from ..services.export import get_renderer
from ..services.transcription import align, models
from .deps import Services, services

router = APIRouter(prefix="/api")


@router.get("/health")
def health(s: Services = Depends(services)):
    return {"status": "ok", "version": __version__, "ffmpeg": s.ffmpeg.available}


@router.get("/system/gpu")
def system_info(s: Services = Depends(services)):
    """`name` is the GPU that will actually be used, or null when transcription runs on the CPU."""
    hw = hardware.detect()
    recommended = hardware.recommend(hw)
    last = s.db.one("SELECT result FROM jobs WHERE kind='transcription' AND status='completed' ORDER BY finished_at DESC LIMIT 1")
    renderer = get_renderer()
    align_ok, align_reason = align.availability()
    gpu = hw.gpu.__dict__ if hw.gpu else None
    return {
        "name": (hw.gpu.name if hw.gpu else "NVIDIA GPU") if hw.cuda_usable else None,
        "device": recommended["device"],
        "compute_type": recommended["compute_type"],
        "processing_mode": "GPU (CUDA)" if hw.cuda_usable else "CPU",
        "cuda_available": hw.cuda_usable,
        "gpu": gpu,
        "cpu_threads": hw.cpu_count,
        "ram_gb": hw.ram_gb,
        "recommended": recommended,
        "last_run": json.loads(last["result"])["engine"] if last else None,
        "issues": hw.issues,
        "models": [{"id": n, "downloaded": models.is_downloaded(models.model_dir(s.settings, n)), "download_mb": mb}
                   for n, (_, mb) in models.CATALOG.items()],
        "alignment": {"available": align_ok, "reason": align_reason},
        "rendering": {"available": renderer.available, "reason": "" if renderer.available else renderer.reason},
        "ffmpeg": {"available": s.ffmpeg.available, "version": s.ffmpeg.version()},
    }
