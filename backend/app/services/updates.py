"""Only the Windows launcher can authorize a managed restart."""
import json
import os
import re
from pathlib import Path
from urllib.request import urlopen

from ..errors import AppError

ROOT = Path(__file__).resolve().parents[3]
VERSION = "1.1.0"


def stable(value: str) -> tuple[int, ...]:
    if not isinstance(value, str) or not re.fullmatch(r"(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}", value, re.ASCII):
        raise ValueError("Invalid release")
    return tuple(map(int, value.split(".")))


def latest() -> str:
    try:
        with urlopen("https://registry.npmjs.org/substone/latest", timeout=10) as response:
            package = json.loads(response.read(256_000))
        if not isinstance(package, dict) or package.get("name") != "substone":
            raise ValueError("Unexpected package")
        version = package.get("version")
        stable(version)
        return version
    except (ValueError, OSError) as exc:
        raise AppError("Could not check for updates. Check your connection and try again.") from exc


def restart_file() -> Path | None:
    token = os.getenv("STUDIO_UPDATE_ID", "")
    if not re.fullmatch("[a-f0-9]{32}", token) or not os.getenv("LOCALAPPDATA"):
        return None
    if ROOT != Path(os.environ["LOCALAPPDATA"]) / "Substone" / "app":
        return None
    marker = ROOT / ".substone-npm"
    if not marker.is_file() or not re.fullmatch("[a-f0-9]{40}", marker.read_text().strip()):
        return None
    return ROOT.parent / ("update-" + token)


def check(jobs) -> dict:
    version = latest()
    signal = restart_file()
    state = "current"
    if stable(version) > stable(VERSION):
        state = "manual"
        if signal:
            def notify():
                temp = signal.with_suffix(".tmp")
                temp.write_text(version, encoding="ascii")
                temp.replace(signal)

            jobs.schedule_update(notify)
            state = "installing"
    return {"state": state, "version": VERSION, "latest": version}
