from app.main import create_app

from tests.conftest import client_for, make_settings, needs_ffmpeg, upload, wait_job

FAKE = {"transcription": "tests.fake_runners:succeed", "export": "app.services.export:run_export", "proxy": "app.services.proxy:run_proxy"}


def project(pid="prj_1", updated=1000, **extra):
    return {"id": pid, "name": "Demo", "createdAt": 1, "updatedAt": updated, "duration": 2, "captions": [], "styles": [], "custom": {"kept": True}, **extra}


def test_health_and_system_shape(client):
    assert client.get("/api/health").json()["status"] == "ok"
    info = client.get("/api/system/gpu").json()
    assert {"name", "device", "compute_type", "processing_mode", "recommended", "models", "alignment", "rendering", "issues"} <= set(info)
    assert info["rendering"]["available"] == (not info["rendering"]["reason"])


def test_activity_feed_only_exposes_active_job_summaries(client):
    assert client.get("/api/jobs").json() == []
    assert client.put("/api/projects/prj_1", json=project()).is_success
    db = client.app.state.services.db
    for status in ("completed", "queued", "running", "cancelled", "failed"):
        db.run("""INSERT INTO jobs(id, kind, project_id, status, stage, progress, request, result, created_at)
                  VALUES (?, 'export', 'prj_1', ?, 'Rendering', 42, 'private request', 'private result', 1)""",
               status, status)
    jobs = client.get("/api/jobs").json()
    assert [job["status"] for job in jobs] == ["running", "queued"]
    assert jobs[0] == {"id": "running", "kind": "export", "projectId": "prj_1", "name": "Demo",
                       "stage": "Rendering", "percent": 42, "status": "running"}


def test_model_activity_and_duplicate_downloads(client):
    db = client.app.state.services.db
    for name, status in (("indic-core", "running"), ("tiny", "queued")):
        db.run("""INSERT INTO jobs(id, kind, status, stage, request, created_at)
                  VALUES (?, 'transcription', ?, 'Preparing', json_object(
                      'name', ?, 'model_action', 'download', 'private', 'hidden'), 1)""", name, status, name)
        response = client.post(f"/api/system/models/{name}/download", json={})
        assert response.json() == {"job_id": name}
    jobs = client.get("/api/jobs").json()
    assert [(j["kind"], j["action"], j["model"]) for j in jobs] == [
        ("model", "download", "indic-core"), ("model", "download", "tiny")]
    assert "hidden" not in str(jobs)
    assert client.get("/api/jobs/tiny").json()["kind"] == "model"
    assert client.post("/api/jobs/tiny/cancel").json()["model"] == "tiny"
    assert [j["id"] for j in client.get("/api/jobs").json()] == ["indic-core"]


def test_only_local_pages_may_call(client):
    assert client.get("/api/health", headers={"Origin": "https://evil.example"}).status_code == 403
    assert client.get("/api/health", headers={"Host": "evil.example"}).status_code == 403
    ok = client.options("/api/transcribe", headers={"Origin": "http://127.0.0.1:5173", "Access-Control-Request-Method": "POST"})
    assert ok.headers["access-control-allow-origin"] == "http://127.0.0.1:5173"
    assert client.post("/api/media/import", files={"file": ("a.mp4", b"x")}, headers={"Origin": "http://evil.example"}).status_code == 403


@needs_ffmpeg
def test_import_dedupes_and_hides_paths(client, settings, media):
    first = upload(client, media / "clip.mp4").json()
    again = upload(client, media / "clip.mp4", "renamed.mp4").json()
    assert first["id"] == again["id"] and len(list(settings.media_dir.iterdir())) == 1
    assert str(settings.data_dir) not in str(first)
    assert client.get(f"/api/media/{first['id']}").json()["width"] == 320


@needs_ffmpeg
def test_import_ignores_folders_in_names(client, settings, media):
    out = upload(client, media / "clip.mp4", "..\\..\\..\\evil.mp4").json()
    assert out["name"] == "evil.mp4"
    assert [p.parent for p in settings.media_dir.iterdir()] == [settings.media_dir]


@needs_ffmpeg
def test_import_rejects_bad_files(client, settings, tmp_path):
    (tmp_path / "bad.mp4").write_bytes(b"nonsense" * 50)
    (tmp_path / "run.exe").write_bytes(b"MZ")
    for name in ("bad.mp4", "run.exe"):
        r = upload(client, tmp_path / name)
        assert r.status_code == 415 and isinstance(r.json()["detail"], str)
    assert not list(settings.media_dir.iterdir())


@needs_ffmpeg
def test_upload_limit(tmp_path, media):
    s = make_settings(tmp_path, max_upload_gb=0.00001)
    with client_for(create_app(s)) as c:
        assert upload(c, media / "clip.mp4").status_code == 413


def test_bad_requests(client):
    r = client.post("/api/transcribe", json={"media_id": "x", "settings": {"model": "huge"}})
    assert r.status_code == 422 and "settings.model" in r.json()["detail"]
    assert client.post("/api/transcribe", json={"media_id": "nope"}).status_code == 404
    assert client.post("/api/transcribe", json={"media_id": "x", "settings": {"language": "Klingon"}}).status_code == 400
    assert client.get("/api/jobs/job_nope").status_code == 404
    assert client.get("/api/media/..%2F..%2Fsecret").status_code == 404


@needs_ffmpeg
def test_transcribe_request_as_the_frontend_sends_it(settings, media):
    with client_for(create_app(settings, runners=FAKE)) as c:
        media_id = upload(c, media / "clip.mp4").json()["id"]
        body = {"media_id": media_id, "project_id": "prj_abc", "settings": {
            "model": "medium", "language": "Hinglish", "device": "cuda", "computeType": "int8_float16", "wordTimestamps": True,
            "vadFilter": True, "diarization": False, "initialPrompt": ""},
            "grouping": {"mode": "sentence", "wordsPerCaption": 3, "maxChars": 32, "maxWords": 7, "minDuration": 0.6, "maxDuration": 6, "gap": 0.04}}
        job = c.post("/api/transcribe", json=body).json()["job_id"]
        done = wait_job(c, f"/api/jobs/{job}")
        assert done["status"] == "completed" and done["result"]["captions"] == []
        silent = upload(c, media / "silent.mp4").json()["id"]
        assert c.post("/api/transcribe", json={**body, "media_id": silent}).status_code == 415


def test_projects_persist_across_restarts(settings):
    with client_for(create_app(settings)) as c:
        assert c.put("/api/projects/prj_1", json=project()).json() == {"saved": True}
        assert c.put("/api/projects/prj_1", json=project(updated=500, name="Older")).json() == {"saved": False}
        assert c.put("/api/projects/prj_2", json=project("prj_1")).status_code == 400
    with client_for(create_app(settings)) as c:
        stored = c.get("/api/projects/prj_1").json()
        assert stored == project()  # exactly what was sent, including fields the backend doesn't know
        assert [p["id"] for p in c.get("/api/projects").json()] == ["prj_1"]


def test_deleted_projects_do_not_come_back(client):
    client.put("/api/projects/prj_1", json=project())
    assert client.delete("/api/projects/prj_1").status_code == 200
    assert client.get("/api/projects/prj_1").status_code == 404
    assert client.put("/api/projects/prj_1", json=project()).json() == {"saved": False}  # a stale browser copy
    assert client.get("/api/projects").json()[0]["deletedAt"]


@needs_ffmpeg
def test_project_media_is_kept_then_released(settings, media):
    with client_for(create_app(settings, runners=FAKE)) as c:
        media_id = upload(c, media / "clip.mp4").json()["id"]
        c.put("/api/projects/prj_1", json=project())
        job = c.post("/api/transcribe", json={"media_id": media_id, "project_id": "prj_1"}).json()["job_id"]
        wait_job(c, f"/api/jobs/{job}")
        assert c.get("/api/projects/prj_1/media").content == (media / "clip.mp4").read_bytes()
        c.delete("/api/projects/prj_1")
        assert c.get(f"/api/media/{media_id}").status_code == 404
        assert not list(settings.media_dir.iterdir())


@needs_ffmpeg
def test_preview_copy_job(client, media):
    media_id = upload(client, media / "clip.avi").json()["id"]
    job = client.post(f"/api/media/{media_id}/proxy").json()["job_id"]
    done = wait_job(client, f"/api/jobs/{job}")
    assert done["status"] == "completed", done
    preview = client.get(f"/api/media/{media_id}/proxy")
    assert preview.status_code == 200 and preview.content[4:8] == b"ftyp"
