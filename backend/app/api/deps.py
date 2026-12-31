from dataclasses import dataclass

from fastapi import Request

from ..config import Settings
from ..database.db import Database
from ..services.ffmpeg import FFmpeg
from ..services.jobs import JobManager
from ..services.media_store import MediaStore


@dataclass
class Services:
    settings: Settings
    db: Database
    ffmpeg: FFmpeg
    media: MediaStore
    jobs: JobManager


def services(request: Request) -> Services:
    return request.app.state.services
