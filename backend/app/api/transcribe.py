from fastapi import APIRouter, Depends

from ..core.languages import resolve_language
from ..errors import AppError, MediaError
from ..schemas.models import TranscribeRequest
from .deps import Services, services

router = APIRouter(prefix="/api")


@router.post("/transcribe")
def transcribe(body: TranscribeRequest, s: Services = Depends(services)):
    try:
        resolve_language(body.settings.language)
    except ValueError as e:
        raise AppError(str(e)) from e
    row = s.media.get(body.media_id)
    if not row["info"]["hasAudio"]:
        raise MediaError("This file has no audio track, so there is nothing to transcribe.")
    s.ffmpeg.require()
    if body.project_id:
        s.media.link_project(body.project_id, body.media_id)
    payload = {"media_path": str(s.media.path(row)), "media_info": row["info"],
               "request": body.model_dump(include={"settings", "grouping"})}
    return {"job_id": s.jobs.submit("transcription", payload, project_id=body.project_id, media_id=body.media_id)}


@router.get("/jobs")
def active_jobs(s: Services = Depends(services)):
    """Small activity feed across tabs. Never include job payloads or transcripts."""
    return s.db.all("""
        SELECT j.id, j.kind, j.project_id AS projectId, j.status, j.stage,
               j.progress AS percent, COALESCE(p.name, m.original_name, 'Substone') AS name
        FROM jobs j LEFT JOIN projects p ON j.project_id=p.id
                    LEFT JOIN media m ON j.media_id=m.id
        WHERE j.status IN ('queued', 'running')
        ORDER BY j.status DESC, j.created_at
    """)


@router.get("/jobs/{job_id}")
def job_status(job_id: str, s: Services = Depends(services)):
    return s.jobs.get(job_id)


@router.post("/jobs/{job_id}/cancel")
def cancel_job(job_id: str, s: Services = Depends(services)):
    return s.jobs.cancel(job_id)
