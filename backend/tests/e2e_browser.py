"""
End-to-end check through the real interface: starts the backend and the frontend, drives a headless
browser, and uses a real Faster-Whisper model. Not collected by pytest.

    pip install playwright && playwright install chromium
    set E2E_MODEL=small
    set E2E_MEDIA=C:\\path\\to\\folder with jfk.mp4 and jfk.avi (any short English speech)
    set E2E_EXPECT=ask not what your country
    python tests/e2e_browser.py

Ports 8000 and 5173 must be free.
"""
import json
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent
API, APP = "http://127.0.0.1:8000", "http://127.0.0.1:5173"
MODEL = os.environ.get("E2E_MODEL", "small")
MEDIA = Path(os.environ["E2E_MEDIA"])
EXPECT = os.environ.get("E2E_EXPECT", "ask not what your country")
SHOTS = Path(os.environ.get("E2E_SHOTS", tempfile.gettempdir()))
PYTHON = os.environ.get("E2E_BACKEND_PYTHON", sys.executable)


def get(path):
    with urllib.request.urlopen(API + path, timeout=10) as r:
        return json.load(r)


def wait_for(url, seconds=60):
    end = time.time() + seconds
    while True:
        try:
            return urllib.request.urlopen(url, timeout=2).close()
        except Exception:
            if time.time() > end:
                raise
            time.sleep(0.4)


def step(message):
    print(f"  ok  {message}", flush=True)


def stop(server):
    """End a server together with everything it started (npm starts Vite as a grandchild)."""
    if os.name == "nt":
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(server.pid)], capture_output=True)
    else:
        os.killpg(server.pid, signal.SIGTERM)
    server.wait(timeout=30)


def main():
    for port in (8000, 5173):  # a server already running would be tested instead of this copy
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                sys.exit(f"Port {port} is already in use. Close what is running there first.")
    work = Path(tempfile.mkdtemp(prefix="ss-e2e-"))
    env = {**os.environ, "SS_ALLOW_MODEL_DOWNLOAD": "false", **{f"SS_{n.upper()}_DIR": str(work / n) for n in ("data", "temp", "exports", "log")}}
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    quiet = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL, "start_new_session": True}
    servers = [subprocess.Popen([PYTHON, "run.py"], cwd=BACKEND, env=env, **quiet),
               subprocess.Popen([npm, "run", "dev"], cwd=ROOT, **quiet)]
    try:
        wait_for(API + "/api/health")
        wait_for(APP)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1400, "height": 900}, accept_downloads=True)
            problems = []
            page.on("pageerror", lambda e: problems.append(str(e)))
            page.on("dialog", lambda d: d.accept())
            scenario(page, problems)
            browser.close()
        print("ALL END-TO-END CHECKS PASSED")
    except BaseException:
        log = work / "log" / "backend.log"
        if log.is_file():
            print(log.read_text(encoding="utf-8")[-4000:])
        raise
    finally:
        for server in servers:
            stop(server)
        shutil.rmtree(work, ignore_errors=True)


def import_file(page, name):
    page.goto(APP + "/#/")
    page.get_by_test_id("media-input").set_input_files(str(MEDIA / name))
    page.wait_for_url("**/#/setup/*", timeout=120_000)
    return page.url.rsplit("/", 1)[1]


def scenario(page, problems):
    page.goto(APP)
    expect(page.get_by_text("Backend connected")).to_be_visible(timeout=15_000)
    step("frontend reaches the backend")

    project = import_file(page, "jfk.mp4")
    expect(page.get_by_test_id("meta-Resolution")).to_contain_text("×")
    expect(page.get_by_test_id("run-on")).to_be_visible()
    page.get_by_label("Model").select_option(MODEL)
    page.screenshot(path=str(SHOTS / "1-setup.png"))
    page.get_by_role("button", name="Transcribe", exact=True).click()
    page.wait_for_url(f"**/#/editor/{project}", timeout=240_000)
    rows = page.get_by_test_id("row")
    expect(rows.first).to_be_visible()
    text = " ".join(rows.locator("[data-word-btn]").all_inner_texts()).lower()
    assert EXPECT.lower() in " ".join(text.split()), f"unexpected transcript: {text}"
    step(f"real transcription shown in the editor: {rows.count()} captions")
    rows.nth(1).click()
    expect(page.locator("[data-caption]").first).to_be_visible()
    page.wait_for_timeout(1200)
    page.screenshot(path=str(SHOTS / "2-editor.png"))
    step("caption drawn on the video preview")

    # A hand edit is autosaved to both stores and survives a reload.
    rows.nth(0).locator("[data-word-btn]").first.dblclick()
    page.get_by_label("Word", exact=True).fill("EDITED")
    page.get_by_label("Word", exact=True).press("Enter")
    expect(page.get_by_test_id("save-state")).to_have_text("Saved", timeout=10_000)
    page.wait_for_timeout(1000)
    stored = get(f"/api/projects/{project}")
    assert stored["captions"][0]["words"][0]["text"] == "EDITED" and stored["transcriptSource"] == "backend"
    page.reload()
    expect(page.get_by_test_id("row").first).to_contain_text("EDITED")
    step("edit saved to SQLite and still there after reload")

    # Lose the browser's data: the project and its media come back from the backend.
    page.goto(APP + "/#/settings")
    expect(page.get_by_test_id("hardware")).to_contain_text("Processing")
    page.screenshot(path=str(SHOTS / "3-settings.png"))
    step("settings page shows hardware information")
    page.evaluate("""() => new Promise((done) => {
        const open = indexedDB.open('subtitle-studio', 1);
        open.onsuccess = () => { const tx = open.result.transaction(['projects', 'blobs'], 'readwrite');
            tx.objectStore('projects').clear(); tx.objectStore('blobs').clear();
            tx.oncomplete = () => { open.result.close(); done(); }; };
    })""")
    page.goto(APP + "/#/")
    page.reload()
    expect(page.get_by_test_id("project")).to_have_count(1, timeout=15_000)
    page.goto(f"{APP}/#/editor/{project}")
    expect(page.get_by_test_id("row").first).to_contain_text("EDITED")
    page.wait_for_function("() => { const v = document.querySelector('video'); return !!v && v.videoWidth > 0; }", timeout=30_000)
    step("project and video restored from the backend after browser data was cleared")

    # Export: subtitle files work, video rendering produces a download.
    page.get_by_role("button", name="Export").click()
    expect(page.get_by_test_id("no-render")).to_have_count(0)
    with page.expect_download() as download:
        page.get_by_role("button", name="Download SRT").click()
    srt = Path(download.value.path()).read_text(encoding="utf-8")
    assert "-->" in srt and "EDITED" in srt
    page.get_by_role("button", name="Add to render queue").click()
    expect(page.get_by_test_id("export-record").first).to_contain_text("Done", timeout=180_000)
    expect(page.get_by_role("link", name="Download video").first).to_be_visible()
    page.screenshot(path=str(SHOTS / "4-export.png"))
    step("SRT downloads; a video download is available")

    # Cancel stops the job on the backend, not only in the browser.
    import_file(page, "jfk.mp4")
    page.get_by_label("Model").select_option(MODEL)
    with page.expect_response(lambda r: r.url.endswith("/api/transcribe")) as started:
        page.get_by_role("button", name="Transcribe", exact=True).click()
    job = started.value.json()["job_id"]
    page.get_by_role("button", name="Cancel").click()
    expect(page.get_by_role("button", name="Transcribe", exact=True)).to_be_visible()
    page.wait_for_timeout(1500)
    state = get(f"/api/jobs/{job}")
    assert state["cancelled"] is True, state
    step("cancel button cancels the backend job")

    # A file the browser cannot play is converted to a preview copy.
    converted = import_file(page, "jfk.avi")
    expect(page.get_by_test_id("meta-Resolution")).to_contain_text("640 × 360")
    page.get_by_label("Model").select_option(MODEL)
    page.get_by_role("button", name="Transcribe", exact=True).click()
    page.wait_for_url(f"**/#/editor/{converted}", timeout=240_000)
    expect(page.get_by_test_id("row").first).to_be_visible()
    step("AVI imported through a preview copy and transcribed")

    page.goto(APP + "/#/")
    before = len([x for x in get("/api/projects") if not x["deletedAt"]])
    card = page.get_by_test_id("project").first
    card.hover()
    card.get_by_role("button").click()
    page.get_by_role("dialog").get_by_role("button", name="Delete project").click()
    page.wait_for_timeout(1500)
    after = len([x for x in get("/api/projects") if not x["deletedAt"]])
    assert after == before - 1, (before, after)
    step("deleting a project removes it from the backend")

    assert not problems, f"errors in the page: {problems}"


if __name__ == "__main__":
    main()
