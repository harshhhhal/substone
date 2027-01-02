"""
Background jobs.

Each job runs in its own process. That keeps the API responsive, means a native crash in a GPU
library fails one job and not the server, makes cancelling reliable even during a model download,
and returns all GPU memory when the job ends. One AI job and one media job can run at a time.
"""
import importlib
import json
import logging
import multiprocessing
import queue
import shutil
import threading
import time
import uuid
from collections.abc import Callable

from ..config import Settings
from ..database.db import Database, dumps
from ..errors import AppError, Cancelled, NotFound

log = logging.getLogger(__name__)
LANES = {"transcription": "ai", "export": "media", "proxy": "media"}
CANCEL_GRACE = 4.0  # seconds a job gets to stop by itself before its process is ended


def model_activity(kind: str, request: str) -> dict:
    """Expose only the public model identifier and operation, never the job payload."""
    if kind != "transcription":
        return {}
    try:
        payload = json.loads(request)
    except (ValueError, TypeError):
        return {}
    if isinstance(payload, dict) and payload.get("model_action") in ("download", "delete") and payload.get("name"):
        return {"kind": "model", "model": payload["name"], "action": payload["model_action"]}
    return {}


class JobContext:
    """What a runner can use while it works."""

    def __init__(self, send: Callable[[tuple], None], cancel_event):
        self._send, self._cancel = send, cancel_event

    def progress(self, stage: str, percent: float) -> None:
        self._send(("progress", (stage, int(max(0, min(99, percent))))))

    def partial(self, result: dict) -> None:
        """A usable result so far. Kept if a later, optional step crashes."""
        self._send(("partial", result))

    @property
    def cancelled(self) -> bool:
        return self._cancel.is_set()

    def check(self) -> None:
        if self.cancelled:
            raise Cancelled()


def _execute(runner: str, payload: dict, ctx: JobContext) -> None:
    module, _, name = runner.partition(":")
    try:
        result = getattr(importlib.import_module(module), name)(payload, ctx)
        ctx._send(("result", result))
    except (Cancelled, KeyboardInterrupt):  # Ctrl+C in the console reaches job processes too
        ctx._send(("cancelled", None))
    except AppError as e:
        ctx._send(("error", str(e)))
    except BaseException as e:  # reported to the person, with the details in the log
        log.exception("Job failed")
        ctx._send(("error", f"{type(e).__name__}: {e}"))


class _ForwardLogs(logging.Handler):
    def __init__(self, send):
        super().__init__()
        self.send = send

    def emit(self, record):
        try:
            self.send(("log", (record.levelno, record.name, self.format(record))))
        except Exception:
            pass


def _child_main(runner: str, payload: dict, events, cancel_event) -> None:
    root = logging.getLogger()
    root.handlers[:] = [_ForwardLogs(events.put)]
    root.setLevel(payload.get("config", {}).get("log_level", "INFO").upper())
    _execute(runner, payload, JobContext(events.put, cancel_event))


class JobManager:
    def __init__(self, db: Database, settings: Settings, runners: dict[str, str], *,
                 retry: Callable[[str, dict], dict | None] | None = None,
                 on_result: dict[str, Callable[[dict, dict], dict]] | None = None,
                 isolate: bool = True):
        self.db, self.settings, self.runners = db, settings, runners
        self.retry, self.on_result, self.isolate = retry, on_result or {}, isolate
        self._queues = {lane: queue.Queue() for lane in set(LANES.values())}
        self._cancels: dict[str, threading.Event] = {}
        self._threads: list[threading.Thread] = []
        self._stopping = threading.Event()
        self._admission = threading.Lock()
        self._updating = False

    # -- lifecycle ---------------------------------------------------------------
    def start(self) -> None:
        self.db.run("UPDATE jobs SET status='failed', error=?, finished_at=? WHERE status IN ('queued','running')",
                    "The backend was restarted while this job was waiting or running. Start it again.", time.time())
        self.db.run("DELETE FROM jobs WHERE finished_at < ?", time.time() - 30 * 86400)
        self._stopping.clear()
        self._threads = [threading.Thread(target=self._work, args=(q,), name=f"jobs-{lane}", daemon=True)
                         for lane, q in self._queues.items()]
        for t in self._threads:
            t.start()

    def stop(self) -> None:
        self._stopping.set()
        for event in list(self._cancels.values()):
            event.set()
        for q in self._queues.values():
            q.put(None)
        for t in self._threads:
            t.join(timeout=CANCEL_GRACE + 6)

    # -- public ------------------------------------------------------------------
    def schedule_update(self, signal: Callable[[], None]) -> None:
        with self._admission:
            if self._updating:
                raise AppError("An update is already starting.")
            if self.db.one("SELECT 1 FROM jobs WHERE status IN ('queued','running') LIMIT 1"):
                raise AppError("Wait for current tasks to finish, then check again.")
            signal()
            self._updating = True

    def submit(self, kind: str, payload: dict, *, project_id: str | None = None, media_id: str | None = None) -> str:
        with self._admission:
            if self._updating:
                raise AppError("Substone is restarting for an update.")
            # Model maintenance shares the transcription worker. Coalesce requests
            # from multiple tabs under the same lock as queue admission.
            if kind == "transcription" and payload.get("model_action"):
                for job in self.db.all("""
                    SELECT id, request FROM jobs
                    WHERE kind='transcription' AND status IN ('queued','running')
                """):
                    existing = model_activity(kind, job["request"])
                    if existing.get("model") != payload["name"]:
                        continue
                    if existing["action"] != payload["model_action"]:
                        raise AppError("Another operation is in progress for this model.")
                    return job["id"]
            return self._submit(kind, payload, project_id, media_id)

    def _submit(self, kind: str, payload: dict, project_id: str | None, media_id: str | None) -> str:
        job_id = f"job_{uuid.uuid4().hex[:16]}"
        busy = self.db.one("SELECT 1 AS x FROM jobs WHERE status IN ('queued','running') AND kind IN (%s)" %
                           ",".join("?" * len(_lane_kinds(LANES[kind]))), *_lane_kinds(LANES[kind]))
        self.db.run("INSERT INTO jobs (id, kind, project_id, media_id, status, stage, request, created_at) VALUES (?,?,?,?,'queued',?,?,?)",
                    job_id, kind, project_id, media_id, "Waiting for another job to finish" if busy else "Queued",
                    dumps(payload), time.time())
        self._cancels[job_id] = threading.Event()
        self._queues[LANES[kind]].put(job_id)
        return job_id

    def get(self, job_id: str, kind: str | None = None) -> dict:
        row = self.db.one("SELECT * FROM jobs WHERE id=?", job_id)
        if not row or (kind and row["kind"] != kind):
            raise NotFound("That job does not exist.")
        cancelled = row["status"] == "cancelled"
        # The interface's contract knows 'completed' and 'failed' as end states, so a cancelled job
        # reports 'failed' with `cancelled: true`.
        view = {"job_id": row["id"], "kind": row["kind"], "status": "failed" if cancelled else row["status"], "cancelled": cancelled,
                "stage": row["stage"], "progress": row["progress"], "error": "Cancelled" if cancelled else row["error"]}
        view.update(model_activity(row["kind"], row["request"]))
        if row["status"] == "completed" and row["result"]:
            view["result"] = json.loads(row["result"])
        return view

    def cancel(self, job_id: str, kind: str | None = None) -> dict:
        self.get(job_id, kind)
        if self.db.run("UPDATE jobs SET status='cancelled', stage='Cancelled', finished_at=? WHERE id=? AND status IN ('queued','running')",
                       time.time(), job_id):
            if event := self._cancels.get(job_id):
                event.set()
            log.info("Job %s cancelled", job_id)
        return self.get(job_id, kind)

    # -- worker ------------------------------------------------------------------
    def _work(self, q: queue.Queue) -> None:
        while (job_id := q.get()) is not None and not self._stopping.is_set():
            try:
                self._run(job_id)
            except Exception as e:
                log.exception("Job %s could not be run", job_id)
                self._finish(job_id, "failed", error=f"{type(e).__name__}: {e}")
            finally:
                self._cancels.pop(job_id, None)

    def _run(self, job_id: str) -> None:
        row = self.db.one("SELECT * FROM jobs WHERE id=? AND status='queued'", job_id)
        if not row:
            return
        self.db.run("UPDATE jobs SET status='running', stage='Starting' WHERE id=? AND status='queued'", job_id)
        cancel = self._cancels.setdefault(job_id, threading.Event())
        work = self.settings.temp_dir / job_id
        work.mkdir(parents=True, exist_ok=True)
        payload = {**json.loads(row["request"]), "job_id": job_id, "work_dir": str(work), "config": self.settings.model_dump(mode="json")}
        kind = row["kind"]
        log.info("Job %s (%s) started", job_id, kind)
        try:
            while True:
                outcome, value, partial = self._attempt(job_id, kind, payload, cancel)
                if outcome == "result":
                    break
                if outcome == "cancelled" or cancel.is_set():
                    return
                if outcome == "error":
                    return self._finish(job_id, "failed", error=value)
                # The process died without reporting.
                log.error("Job %s process ended unexpectedly (exit code %s)", job_id, value)
                if partial is not None:
                    value = {**partial, "warnings": [*partial.get("warnings", []), "Refining word timing crashed, so the model's own timings were kept."]}
                    break
                if self.retry and (again := self.retry(kind, payload)):
                    payload = again
                    continue
                return self._finish(job_id, "failed", error=f"The processing job stopped unexpectedly (exit code {value}). See backend/logs/backend.log.")
            if hook := self.on_result.get(kind):
                value = hook(payload, value)
            self._finish(job_id, "completed", result=value)
        finally:
            shutil.rmtree(work, ignore_errors=True)

    def _attempt(self, job_id: str, kind: str, payload: dict, cancel: threading.Event):
        """Returns (outcome, value, partial). Outcome: result, error, cancelled or died."""
        runner = self.runners[kind]
        state: dict = {"partial": None, "final": None, "seen": None}

        def handle(message: tuple) -> None:
            name, value = message
            if name == "progress" and value != state["seen"]:
                state["seen"] = value
                self.db.run("UPDATE jobs SET stage=?, progress=? WHERE id=? AND status='running'", value[0], value[1], job_id)
            elif name == "partial":
                state["partial"] = value
            elif name == "log":
                logging.getLogger(value[1]).log(value[0], "[%s] %s", job_id, value[2])
            elif name in ("result", "error", "cancelled"):
                state["final"] = (name, value)

        if not self.isolate:  # used by tests
            _execute(runner, payload, JobContext(handle, cancel))
            return (*state["final"], state["partial"])

        mp = multiprocessing.get_context("spawn")
        events, stop = mp.Queue(), mp.Event()
        process = mp.Process(target=_child_main, args=(runner, payload, events, stop), daemon=True)
        process.start()
        deadline = None
        try:
            while state["final"] is None:
                if cancel.is_set() and deadline is None:
                    stop.set()
                    deadline = time.monotonic() + CANCEL_GRACE
                if deadline is not None and time.monotonic() > deadline:
                    return "cancelled", None, state["partial"]
                try:
                    handle(events.get(timeout=0.2))
                except queue.Empty:
                    if not process.is_alive():
                        try:  # collect anything still in the pipe
                            while state["final"] is None:
                                handle(events.get(timeout=0.5))
                        except queue.Empty:
                            break
        finally:
            process.join(timeout=CANCEL_GRACE)
            if process.is_alive():
                process.terminate()
                process.join(timeout=5)
            events.close()
        if state["final"] is None:
            return "died", process.exitcode, state["partial"]
        return (*state["final"], state["partial"])

    def _finish(self, job_id: str, status: str, *, result: dict | None = None, error: str | None = None) -> None:
        self.db.run("UPDATE jobs SET status=?, stage=?, progress=CASE WHEN ?='completed' THEN 100 ELSE progress END, result=?, error=?, finished_at=? "
                    "WHERE id=? AND status IN ('queued','running')",
                    status, "Completed" if status == "completed" else "Failed", status,
                    dumps(result) if result is not None else None, error, time.time(), job_id)
        log.info("Job %s %s%s", job_id, status, f": {error}" if error else "")


def _lane_kinds(lane: str) -> list[str]:
    return [kind for kind, name in LANES.items() if name == lane]
