from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.api.system import update
from app.errors import AppError
from app.services import updates


def test_only_local_app_can_schedule(client, monkeypatch, tmp_path):
    services = client.app.state.services
    monkeypatch.setattr(updates, "latest", lambda: "1.10.0")
    request = SimpleNamespace(headers={"content-type": "application/json"},
                              client=SimpleNamespace(host="127.0.0.1"))
    with pytest.raises(HTTPException):
        update(request, services)
    request.headers["origin"] = "http://127.0.0.1:5173"
    monkeypatch.delenv("STUDIO_UPDATE_ID", raising=False)
    assert update(request, services)["state"] == "manual"
    root = tmp_path / "Substone" / "app"
    root.mkdir(parents=True)
    monkeypatch.setattr(updates, "ROOT", root)
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    monkeypatch.setenv("STUDIO_UPDATE_ID", "b" * 32)
    assert updates.restart_file() is None
    (root / ".substone-npm").write_text("a" * 40)
    signal = updates.restart_file()
    assert update(request, services)["state"] == "installing"
    assert signal.read_text() == "1.10.0"
    with pytest.raises(AppError, match="already"):
        update(request, services)
    with pytest.raises(AppError, match="restarting"):
        services.jobs.submit("export", {})


def test_busy_or_current_never_restarts(client, monkeypatch, tmp_path):
    services = client.app.state.services
    signal = tmp_path / "request"
    monkeypatch.setattr(updates, "restart_file", lambda: signal)
    monkeypatch.setattr(updates, "latest", lambda: updates.VERSION)
    assert updates.check(services.jobs)["state"] == "current"
    monkeypatch.setattr(updates, "latest", lambda: "1.0.0")
    assert updates.check(services.jobs)["state"] == "current"
    monkeypatch.setattr(updates, "latest", lambda: "2.0.0")
    services.db.run("""INSERT INTO jobs(id, kind, status, stage, progress, request, created_at)
                       VALUES ('test', 'export', 'running', 'Rendering', 10, '{}', 1)""")
    with pytest.raises(AppError, match="finish"):
        updates.check(services.jobs)
    assert not signal.exists()


def test_offline_and_invalid_releases(monkeypatch):
    def offline(*args, **kwargs):
        raise TimeoutError()

    monkeypatch.setattr(updates, "urlopen", offline)
    with pytest.raises(AppError, match="connection"):
        updates.latest()
    for invalid in ["latest", "2.0.0-beta", "2.0.0 & echo", None]:
        with pytest.raises(ValueError):
            updates.stable(invalid)
