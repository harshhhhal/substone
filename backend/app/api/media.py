from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import FileResponse

from ..errors import NotFound
from ..services.media_store import public
from .deps import Services, services

router = APIRouter(prefix="/api/media")


# Plain `def` routes run in a worker thread, so copying and probing a large file doesn't stall the server.
@router.post("/import")
def import_media(file: UploadFile = File(...), s: Services = Depends(services)):
    return public(s.media.add(file.file, file.filename or "media"))


@router.get("/{media_id}")
def media_info(media_id: str, s: Services = Depends(services)):
    return public(s.media.get(media_id))


@router.post("/{media_id}/proxy")
def make_proxy(media_id: str, s: Services = Depends(services)):
    row = s.media.get(media_id)
    payload = {"media_id": media_id, "media_path": str(s.media.path(row)), "media_info": row["info"], "name": row["original_name"]}
    return {"job_id": s.jobs.submit("proxy", payload, media_id=media_id)}


@router.get("/{media_id}/proxy")
def get_proxy(media_id: str, s: Services = Depends(services)):
    row = s.media.proxy_for(media_id)
    if not row:
        raise NotFound("No preview copy has been made for this file.")
    return FileResponse(s.media.path(row), media_type="video/mp4", filename=row["original_name"])
