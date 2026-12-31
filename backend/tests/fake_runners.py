"""Test doubles for job behaviour (success, errors, crashes, hangs). Never used by the application."""
import os
import time

from app.errors import JobError


def succeed(payload, ctx):
    ctx.progress("Working", 50)
    return {"captions": [], "engine": {"model": "test"}, "warnings": []}


def explain(payload, ctx):
    raise JobError("A reason the person can act on.")


def bug(payload, ctx):
    raise KeyError("oops")


def crash(payload, ctx):
    os._exit(3)  # like a native crash in a GPU library


def crash_unless_retried(payload, ctx):
    if not payload.get("force_cpu"):
        os._exit(3)
    return {"warnings": payload["warnings"]}


def crash_after_partial(payload, ctx):
    ctx.partial({"captions": ["kept"], "warnings": []})
    time.sleep(0.5)
    os._exit(3)


def cooperative(payload, ctx):
    ctx.progress("Working", 10)
    while True:
        ctx.check()
        time.sleep(0.05)


def stubborn(payload, ctx):
    ctx.progress("Working", 10)
    time.sleep(120)  # ignores cancellation, like a model download
