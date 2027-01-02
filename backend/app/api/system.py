import json
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request

from .. import __version__
from ..config import LOOPBACK
from ..services.indic_access import check_access
from ..services import hardware, updates
from ..services.export import get_renderer
from ..services.transcription import align, indic, models
from .deps import Services, services

router = APIRouter(prefix="/api")


@router.post("/system/update")
def update(request: Request, s: Services = Depends(services)):
    if (request.headers.get("origin") != "http://127.0.0.1:5173"
            or request.headers.get("content-type") != "application/json"
            or request.client is None or request.client.host != "127.0.0.1"):
        raise HTTPException(403, "Check for updates from the local Substone window.")
    return updates.check(s.jobs)


@router.get("/health")
def health(s: Services = Depends(services)):
    return {"status": "ok", "version": __version__, "ffmpeg": s.ffmpeg.available}


@router.get("/system/gpu")
def system_info(s: Services = Depends(services)):
    """`name` is the GPU that will actually be used, or null when transcription runs on the CPU."""
    hw = hardware.detect()
    recommended = hardware.recommend(hw)
    last = s.db.one("SELECT result FROM jobs WHERE kind='transcription' AND status='completed' AND json_extract(result, '$.engine') IS NOT NULL ORDER BY finished_at DESC LIMIT 1")
    renderer = get_renderer()
    align_ok, align_reason = align.availability()
    gpu = hw.gpu.__dict__ if hw.gpu else None
    return {
        "app_version": updates.VERSION,
        "automatic_updates": updates.restart_file() is not None,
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
        "allow_model_download": s.settings.allow_model_download,
        "indic_runtime": indic.ready(s.settings),
        "models": [{"id": n, "downloaded": models.is_downloaded(models.model_dir(s.settings, n)), "download_mb": mb}
                   for n, (_, mb) in models.CATALOG.items()],
        "alignment": {"available": align_ok, "reason": align_reason},
        "rendering": {"available": renderer.available, "reason": "" if renderer.available else renderer.reason},
        "ffmpeg": {"available": s.ffmpeg.available, "version": s.ffmpeg.version()},
    }


@router.post("/system/indic-access/{action}")
def indic_access(action: str, request: Request, s: Services = Depends(services)):
    origin = request.headers.get("origin")
    if (not request.client or request.client.host not in LOOPBACK
            or origin not in s.settings.origins or urlsplit(origin).hostname not in LOOPBACK
            or request.headers.get("content-type") != "application/json"):
        raise HTTPException(403, "Use the local Substone window to sign in.")
    if not s.settings.allow_model_download:
        return {"state": "disabled"}
    if action in ("core", "flex"):
        return check_access(action)
    if action == "login":
        return s.login.start()
    if action == "status":
        return s.login.status()
    if action == "cancel":
        return s.login.cancel()
    raise HTTPException(400, "Unknown sign-in action.")


@router.post("/system/models/{name}/{action}")
def manage_model(name: str, action: str, request: Request, s: Services = Depends(services)):
    if request.headers.get("content-type") != "application/json" or (
            request.headers.get("origin") and request.headers["origin"] not in s.settings.origins):
        raise HTTPException(403, "Use the local Models panel.")
    if name not in models.CATALOG or action not in ("download", "delete"):
        raise HTTPException(400, "Unknown model or action.")
    # Serialize changes with transcription so a model cannot disappear mid-job.
    return {"job_id": s.jobs.submit("transcription", {"model_action": action, "name": name})}
