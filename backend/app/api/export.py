from pathlib import Path

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse

from ..errors import NotFound
from ..schemas.models import ExportRequest
from ..services.export import build_manifest
from .deps import Services, services

router = APIRouter(prefix="/api/export")


@router.post("")
def create_export(body: ExportRequest, s: Services = Depends(services)):
    request = body.model_dump(exclude_none=True)
    row = s.media.get(body.media_id) if body.media_id else None
    if row and row.get("proxy_of"):
        row = s.media.get(row["proxy_of"])
    payload = {"manifest": build_manifest(request, row["info"] if row else None),
               "media_path": str(s.media.path(row)) if row else None}
    return {"job_id": s.jobs.submit("export", payload, project_id=body.project.id, media_id=body.media_id)}


@router.get("/{job_id}")
def export_status(job_id: str, s: Services = Depends(services)):
    view = s.jobs.get(job_id, "export")
    if view["status"] == "completed":
        view["url"] = f"/api/export/{job_id}/file"
    return view


@router.post("/{job_id}/cancel")
def cancel_export(job_id: str, s: Services = Depends(services)):
    return s.jobs.cancel(job_id, "export")


@router.get("/{job_id}/file")
def export_file(job_id: str, s: Services = Depends(services)):
    view = s.jobs.get(job_id, "export")  # also proves job_id is one of ours before it is used in a path
    if view["status"] != "completed":
        raise NotFound("This export has no finished file.")
    folder = (s.settings.exports_dir / view["job_id"]).resolve()
    path = (folder / Path(view["result"]["file"]).name).resolve()
    if path.parent != folder or not path.is_file():
        raise NotFound("The exported file is no longer there.")
    return FileResponse(path, filename=path.name)
