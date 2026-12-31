"""Uploaded media. Files are stored once per content hash, under names the backend chooses."""
import hashlib
import json
import logging
import shutil
import sqlite3
import time
import uuid
from pathlib import Path
from typing import BinaryIO

from ..config import Settings
from ..database.db import Database, dumps
from ..errors import MediaError, NotFound, TooLarge
from .ffmpeg import ALLOWED_EXTENSIONS, FFmpeg

log = logging.getLogger(__name__)
CHUNK = 4 * 1024 * 1024


class MediaStore:
    def __init__(self, db: Database, settings: Settings, ffmpeg: FFmpeg):
        self.db, self.settings, self.ffmpeg = db, settings, ffmpeg
        self.dir = settings.media_dir

    def add(self, stream: BinaryIO, filename: str, proxy_of: str | None = None) -> dict:
        name = Path((filename or "media").replace("\\", "/")).name[:200] or "media"
        ext = Path(name).suffix.lower()
        if ext and ext not in ALLOWED_EXTENSIONS:
            raise MediaError(f"{ext} files are not supported. Use MP4, MOV, MKV, AVI, WebM, MP3, WAV, AAC, M4A, FLAC or OGG.")
        self.dir.mkdir(parents=True, exist_ok=True)
        part = self.dir / f".upload-{uuid.uuid4().hex}{ext}"
        try:
            digest, size = hashlib.sha256(), 0
            with part.open("wb") as out:
                while chunk := stream.read(CHUNK):
                    size += len(chunk)
                    if size > self.settings.max_upload_bytes:
                        raise TooLarge(f"The file is larger than the {self.settings.max_upload_gb:g} GB limit (SS_MAX_UPLOAD_GB).")
                    digest.update(chunk)
                    out.write(chunk)
            if not size:
                raise MediaError("The file is empty.")
            sha = digest.hexdigest()
            if existing := self._by_hash(sha):
                return existing
            info = self.ffmpeg.probe(part)
            media_id = f"med_{uuid.uuid4().hex[:16]}"
            stored = media_id + (ext or "")
            part.replace(self.dir / stored)
            try:
                self.db.run("INSERT INTO media (id, sha256, original_name, stored_name, size, info, proxy_of, created_at) VALUES (?,?,?,?,?,?,?,?)",
                            media_id, sha, name, stored, size, dumps(info), proxy_of, time.time())
            except sqlite3.IntegrityError:  # the same file arrived twice at once
                (self.dir / stored).unlink(missing_ok=True)
                if existing := self._by_hash(sha):
                    return existing
                raise
            log.info("Stored media %s (%s, %.1f MB, %.1f s)", media_id, info["container"], size / 1e6, info["duration"])
            return self.get(media_id)
        except OSError as e:
            if shutil.disk_usage(self.dir).free < CHUNK:
                raise TooLarge("There is not enough free disk space to store this file.") from e
            raise
        finally:
            part.unlink(missing_ok=True)

    def _by_hash(self, sha: str) -> dict | None:
        row = self.db.one("SELECT * FROM media WHERE sha256=?", sha)
        if not row:
            return None
        if not (self.dir / row["stored_name"]).is_file():  # deleted by hand: forget it
            self.db.run("DELETE FROM media WHERE id=?", row["id"])
            return None
        return _decode(row)

    def get(self, media_id: str) -> dict:
        row = self.db.one("SELECT * FROM media WHERE id=?", media_id)
        if not row or not (self.dir / row["stored_name"]).is_file():
            raise NotFound("That media file is no longer on the backend. Import it again.")
        return _decode(row)

    def path(self, row: dict) -> Path:
        path = (self.dir / row["stored_name"]).resolve()
        if path.parent != self.dir.resolve():
            raise NotFound("Invalid media path.")
        return path

    def link_project(self, project_id: str, media_id: str) -> None:
        self.db.run("INSERT INTO project_media (project_id, media_id) VALUES (?,?) ON CONFLICT(project_id) DO UPDATE SET media_id=excluded.media_id",
                    project_id, media_id)

    def for_project(self, project_id: str) -> dict:
        row = self.db.one("SELECT media_id FROM project_media WHERE project_id=?", project_id)
        if not row:
            raise NotFound("The backend holds no media for this project.")
        return self.get(row["media_id"])

    def proxy_for(self, media_id: str) -> dict | None:
        row = self.db.one("SELECT * FROM media WHERE proxy_of=? ORDER BY created_at DESC LIMIT 1", media_id)
        return _decode(row) if row and (self.dir / row["stored_name"]).is_file() else None

    def cleanup(self, keep_days: float) -> int:
        """Remove partial uploads and media that no project has used for `keep_days`."""
        for leftover in self.dir.glob(".upload-*"):
            leftover.unlink(missing_ok=True)
        rows = self.db.all(
            """WITH used(id) AS (
                   SELECT media_id FROM project_media
                   UNION SELECT media_id FROM jobs WHERE status IN ('queued','running') AND media_id IS NOT NULL
               )
               SELECT * FROM media WHERE created_at < ? AND id NOT IN (SELECT id FROM used)
                 AND id NOT IN (SELECT proxy_of FROM media WHERE proxy_of IS NOT NULL AND id IN (SELECT id FROM used))""",
            time.time() - keep_days * 86400)
        for row in rows:
            self._delete(row)
        return len(rows)

    def release(self, media_id: str) -> None:
        """Delete a file once no project refers to it (and its original, if this was a preview copy)."""
        row = self.db.one("SELECT * FROM media WHERE id=?", media_id)
        if not row or self.db.one("SELECT 1 FROM project_media WHERE media_id=?", media_id):
            return
        if self.db.one("SELECT 1 FROM jobs WHERE media_id=? AND status IN ('queued','running')", media_id):
            return
        if self.db.one("SELECT 1 FROM media m JOIN project_media p ON p.media_id=m.id WHERE m.proxy_of=?", media_id):
            return
        self._delete(row)
        if row["proxy_of"]:
            self.release(row["proxy_of"])

    def _delete(self, row: dict) -> None:
        try:
            (self.dir / row["stored_name"]).unlink(missing_ok=True)
        except OSError as e:  # Windows: still open in a download
            log.warning("Could not delete %s yet: %s", row["stored_name"], e)
            return
        self.db.run("DELETE FROM media WHERE id=?", row["id"])


def public(row: dict) -> dict:
    """What the API reveals about a file. Never a path on disk."""
    return {"id": row["id"], "name": row["original_name"], "size": row["size"], **row["info"]}


def _decode(row: dict) -> dict:
    return {**row, "info": json.loads(row["info"])}
