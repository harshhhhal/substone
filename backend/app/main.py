"""Application factory. Start with `python run.py`."""
import logging
import shutil
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import __version__
from .api import export, media, projects, system, transcribe
from .api.deps import Services
from .config import Settings, get_settings
from .core.logging import setup_logging
from .core.security import LocalOnlyGuard
from .database.db import Database
from .errors import AppError
from .services import hardware
from .services.ffmpeg import FFmpeg
from .services.jobs import JobManager
from .services.media_store import MediaStore
from .services.transcription.pipeline import retry_on_cpu

log = logging.getLogger("app")

RUNNERS = {
    "transcription": "app.services.transcription.pipeline:run_transcription",
    "export": "app.services.export:run_export",
    "proxy": "app.services.proxy:run_proxy",
}


def create_app(settings: Settings | None = None, *, runners: dict[str, str] | None = None, isolate: bool = True) -> FastAPI:
    cfg = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        cfg.ensure_dirs()
        setup_logging(cfg.log_dir, cfg.log_level)
        previous_temp = tempfile.tempdir
        tempfile.tempdir = str(cfg.temp_dir)  # large uploads are spooled here, not on the system drive
        for leftover in cfg.temp_dir.iterdir():
            if leftover.name != ".gitkeep":
                shutil.rmtree(leftover, ignore_errors=True) if leftover.is_dir() else leftover.unlink(missing_ok=True)

        db = Database(cfg.db_path)
        ffmpeg = FFmpeg(cfg.ffmpeg_path, cfg.ffprobe_path)
        store = MediaStore(db, cfg, ffmpeg)

        def keep_preview(payload: dict, result: dict) -> dict:
            path = Path(result["file"])
            with path.open("rb") as f:
                row = store.add(f, Path(payload["name"]).stem + ".mp4", proxy_of=payload["media_id"])
            return {"media_id": row["id"]}

        jobs = JobManager(db, cfg, runners or RUNNERS, retry=retry_on_cpu, on_result={"proxy": keep_preview}, isolate=isolate)
        jobs.start()
        removed = store.cleanup(cfg.keep_orphan_media_days)
        app.state.services = Services(cfg, db, ffmpeg, store, jobs)

        if not ffmpeg.available:
            log.warning("FFmpeg was not found. Importing and transcribing will fail until it is installed.")
        hw = hardware.detect()
        rec = hardware.recommend(hw)
        log.info("Substone backend %s on http://%s:%s", __version__, cfg.host, cfg.port)
        log.info("Device: %s. Recommended model: %s (%s). Removed %d unused media files.",
                 (hw.gpu.name if hw.gpu else "NVIDIA GPU") if hw.cuda_usable else "CPU", rec["model"], rec["compute_type"], removed)
        for issue in hw.issues:
            log.warning(issue)
        try:
            yield
        finally:
            app.state.services.login.cancel()
            jobs.stop()
            tempfile.tempdir = previous_temp

    # The interactive docs page loads scripts from a CDN, so it is off to keep the app local.
    app = FastAPI(title="Substone backend", version=__version__, lifespan=lifespan, docs_url=None, redoc_url=None)

    @app.exception_handler(AppError)
    async def app_error(_: Request, e: AppError):
        return JSONResponse({"detail": str(e)}, status_code=e.status)

    @app.exception_handler(RequestValidationError)
    async def invalid(_: Request, e: RequestValidationError):
        problems = "; ".join(f"{'.'.join(str(p) for p in err['loc'][1:]) or 'body'}: {err['msg']}" for err in e.errors()[:5])
        return JSONResponse({"detail": f"Invalid request. {problems}"}, status_code=422)

    @app.exception_handler(Exception)
    async def unexpected(_: Request, e: Exception):
        log.exception("Unhandled error")
        return JSONResponse({"detail": "The backend hit an unexpected error. See backend/logs/backend.log."}, status_code=500)

    for module in (system, media, transcribe, export, projects):
        app.include_router(module.router)

    extra = () if cfg.host in ("127.0.0.1", "localhost") else (cfg.host,)
    app.add_middleware(LocalOnlyGuard, origins=cfg.origins, max_body=cfg.max_upload_bytes + 1_000_000, extra_hosts=extra)
    app.add_middleware(CORSMiddleware, allow_origins=cfg.origins, allow_methods=["GET", "POST", "PUT", "DELETE"], allow_headers=["Content-Type"])
    return app
