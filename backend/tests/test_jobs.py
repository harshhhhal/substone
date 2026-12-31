"""Job lifecycle in real child processes."""
import time

import pytest

from app.database.db import Database
from app.services import jobs as jobs_module
from app.services.jobs import JobManager


def manager(settings, runner, **kwargs):
    m = JobManager(Database(settings.db_path), settings, {"transcription": f"tests.fake_runners:{runner}"}, **kwargs)
    m.start()
    return m


def wait(m, job_id, until=lambda j: j["status"] in ("completed", "failed"), timeout=40):
    end = time.time() + timeout
    while time.time() < end:
        job = m.get(job_id)
        if until(job):
            return job
        time.sleep(0.05)
    raise AssertionError(job)


@pytest.fixture
def run(settings):
    made = []

    def _run(runner, **kwargs):
        m = manager(settings, runner, **kwargs)
        made.append(m)
        return m, m.submit("transcription", {"request": {}})

    yield _run
    for m in made:
        m.stop()


def test_success(run, settings):
    m, job = run("succeed")
    done = wait(m, job)
    assert (done["status"], done["progress"], done["cancelled"]) == ("completed", 100, False)
    assert done["result"]["engine"] == {"model": "test"}
    time.sleep(0.2)
    assert not (settings.temp_dir / job).exists()


@pytest.mark.parametrize("runner, message", [("explain", "A reason the person can act on."), ("bug", "KeyError"), ("crash", "exit code 3")])
def test_failures_are_reported(run, runner, message):
    m, job = run(runner)
    done = wait(m, job)
    assert done["status"] == "failed" and message in done["error"] and not done["cancelled"]


def test_native_crash_retries_on_cpu(run):
    m, job = run("crash_unless_retried", retry=lambda kind, p: None if p.get("force_cpu") else {**p, "force_cpu": True, "warnings": ["retried"]})
    assert wait(m, job)["result"] == {"warnings": ["retried"]}


def test_crash_in_optional_step_keeps_the_transcript(run):
    m, job = run("crash_after_partial")
    done = wait(m, job)
    assert done["status"] == "completed" and done["result"]["captions"] == ["kept"] and done["result"]["warnings"]


@pytest.mark.parametrize("runner", ["cooperative", "stubborn"])
def test_cancel(run, monkeypatch, runner):
    monkeypatch.setattr(jobs_module, "CANCEL_GRACE", 1.0)
    m, job = run(runner)
    wait(m, job, lambda j: j["progress"] == 10)
    queued = m.submit("transcription", {"request": {}})
    assert m.get(queued)["stage"] == "Waiting for another job to finish"
    started = time.time()
    view = m.cancel(job)
    assert (view["status"], view["cancelled"]) == ("failed", True)
    wait(m, queued, lambda j: j["progress"] == 10)  # the worker moved on, so the first process is gone
    assert time.time() - started < 20
    m.cancel(queued)


def test_restart_marks_unfinished_jobs(settings):
    db = Database(settings.db_path)
    first = JobManager(db, settings, {})  # never started: the job stays queued, as after a power cut
    job = first.submit("transcription", {})
    second = JobManager(db, settings, {})
    second.start()
    assert "restarted" in second.get(job)["error"]
    second.stop()
