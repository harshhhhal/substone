from threading import Event
import time

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.services import indic_access as auth


@pytest.fixture
def local(settings):
    settings.allow_model_download = True
    with TestClient(create_app(settings), base_url="http://127.0.0.1:8000",
                    client=("127.0.0.1", 50000)) as client:
        yield client


def call(client, action):
    return client.post("/api/system/indic-access/" + action, json={}, headers={"origin": "http://127.0.0.1:5173"})


def test_local_access_only(local, monkeypatch):
    monkeypatch.setattr(auth, "get_token", lambda: None)
    path = "/api/system/indic-access/login"
    assert local.post(path, json={}).status_code == 403
    assert local.post(path, json={}, headers={"origin": "https://example.org"}).status_code == 403
    assert call(local, "core").json() == {"state": "signed_out"}
    assert call(local, "invalid").status_code == 400
    local.app.state.services.settings.allow_model_download = False
    assert call(local, "login").json() == {"state": "disabled"}


def test_login_never_returns_tokens(local, monkeypatch):
    info = {"user_code": "TEST-CODE", "device_code": "private", "verification_uri_complete": "https://huggingface.co/device"}
    monkeypatch.setattr(auth, "request_device_code", lambda: info)
    release = Event()
    saved = []

    def poll(device, on_pending):
        assert device is info
        assert release.wait(4)
        on_pending()
        return {"access_token": "secret"}

    monkeypatch.setattr(auth, "poll_device_token", poll)
    monkeypatch.setattr(auth, "_save_oauth_token", saved.append)
    pending = call(local, "login").json()
    assert pending == {"state": "pending", "code": "TEST-CODE", "url": info["verification_uri_complete"]}
    assert call(local, "login").json() == call(local, "status").json() == pending
    release.set()
    for _ in range(100):
        if call(local, "status").json()["state"] != "pending":
            break
        time.sleep(.01)
    assert call(local, "status").json() == {"state": "connected"}
    assert saved == [{"access_token": "secret"}]


def test_cancel_discards_late_approval(local, monkeypatch):
    monkeypatch.setattr(auth, "request_device_code", lambda: {
        "user_code": "TEST", "verification_uri_complete": "https://huggingface.co/device"})
    release, done = Event(), Event()
    saved = []

    def poll(*args, **kwargs):
        release.wait(4)
        done.set()
        return {"access_token": "secret"}

    monkeypatch.setattr(auth, "poll_device_token", poll)
    monkeypatch.setattr(auth, "_save_oauth_token", saved.append)
    assert call(local, "login").json()["state"] == "pending"
    assert call(local, "cancel").json()["state"] == "idle"
    release.set()
    assert done.wait(2)
    assert call(local, "status").json() == {"state": "idle"}
    assert not saved


@pytest.mark.parametrize("code,state", [(401, "signed_out"), (403, "restricted"), (503, "unavailable"), (200, "ready")])
def test_account_status(monkeypatch, code, state):
    from types import SimpleNamespace

    def check(repo, token):
        assert repo == "bodhan-ai/indic-transcribe-flex" and token is True
        if code != 200:
            error = RuntimeError("private details")
            error.response = SimpleNamespace(status_code=code)
            raise error

    monkeypatch.setattr(auth, "get_token", lambda: "private")
    monkeypatch.setattr(auth, "HfApi", lambda: SimpleNamespace(auth_check=check))
    assert auth.check_access("flex") == {"state": state}
