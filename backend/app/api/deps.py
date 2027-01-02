from dataclasses import dataclass, field

from fastapi import Request

from ..config import Settings
from ..database.db import Database
from ..services.ffmpeg import FFmpeg
from ..services.indic_access import DeviceLogin
from ..services.jobs import JobManager
from ..services.media_store import MediaStore


@dataclass
class Services:
    settings: Settings
    db: Database
    ffmpeg: FFmpeg
    media: MediaStore
    jobs: JobManager
    login: DeviceLogin = field(default_factory=DeviceLogin)


def services(request: Request) -> Services:
    return request.app.state.services
