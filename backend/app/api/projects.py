"""Project persistence. The browser keeps its own copy; this one survives clearing browser data."""
import json

from fastapi import APIRouter, Depends, Path
from fastapi.responses import FileResponse

from ..database.db import dumps, now_ms
from ..errors import AppError, NotFound
from ..schemas.models import Project
from .deps import Services, services

router = APIRouter(prefix="/api/projects")
ProjectId = Path(pattern=r"^[A-Za-z0-9_\-]{1,64}$")


@router.get("")
def list_projects(s: Services = Depends(services)):
    rows = s.db.all("SELECT id, name, duration, caption_count, created_at, updated_at, deleted_at FROM projects ORDER BY updated_at DESC")
    return [{"id": r["id"], "name": r["name"], "duration": r["duration"], "captionCount": r["caption_count"],
             "createdAt": r["created_at"], "updatedAt": r["updated_at"], "deletedAt": r["deleted_at"]} for r in rows]


@router.get("/{project_id}")
def get_project(project_id: str = ProjectId, s: Services = Depends(services)):
    row = s.db.one("SELECT data FROM projects WHERE id=? AND deleted_at IS NULL", project_id)
    if not row:
        raise NotFound("No such project.")
    return json.loads(row["data"])


@router.put("/{project_id}")
def save_project(body: dict, project_id: str = ProjectId, s: Services = Depends(services)):
    """Stores the document exactly as sent. An older copy never overwrites a newer one."""
    try:
        p = Project.model_validate(body)
    except ValueError as e:
        raise AppError(f"This is not a valid project: {str(e)[:300]}") from e
    if p.id != project_id:
        raise AppError("The project id does not match the address.")
    saved = s.db.run(
        """INSERT INTO projects (id, name, data, duration, caption_count, created_at, updated_at) VALUES (?,?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET name=excluded.name, data=excluded.data, duration=excluded.duration,
             caption_count=excluded.caption_count, updated_at=excluded.updated_at, deleted_at=NULL
           WHERE excluded.updated_at >= projects.updated_at AND (projects.deleted_at IS NULL OR excluded.updated_at > projects.deleted_at)""",
        p.id, p.name, dumps(body), p.duration, len(p.captions), p.createdAt, p.updatedAt)
    return {"saved": bool(saved)}


@router.delete("/{project_id}")
def delete_project(project_id: str = ProjectId, s: Services = Depends(services)):
    now = now_ms()
    # The row stays as a marker (without its contents) so another browser copy doesn't bring it back.
    s.db.run("""INSERT INTO projects (id, name, data, created_at, updated_at, deleted_at) VALUES (?, '', '{}', ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET name='', data='{}', caption_count=0, deleted_at=excluded.deleted_at""",
             project_id, now, now, now)
    for job in s.db.all("SELECT id FROM jobs WHERE project_id=? AND status IN ('queued','running')", project_id):
        s.jobs.cancel(job["id"])
    link = s.db.one("SELECT media_id FROM project_media WHERE project_id=?", project_id)
    s.db.run("DELETE FROM project_media WHERE project_id=?", project_id)
    s.db.run("DELETE FROM jobs WHERE project_id=? AND status NOT IN ('queued','running')", project_id)
    if link:
        s.media.release(link["media_id"])
    return {"deleted": True}


@router.get("/{project_id}/media")
def project_media(project_id: str = ProjectId, s: Services = Depends(services)):
    row = s.media.for_project(project_id)
    return FileResponse(s.media.path(row), filename=row["original_name"])
