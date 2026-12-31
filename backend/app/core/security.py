"""
The server only listens on this computer, but any web page you visit can still send requests to
127.0.0.1. This guard rejects requests that come from an unknown web origin (cross-site uploads)
or that reach us under a foreign host name (DNS rebinding).
"""
import json

from ..config import LOOPBACK


class LocalOnlyGuard:
    def __init__(self, app, origins: list[str], max_body: int, extra_hosts: tuple[str, ...] = ()):
        self.app = app
        self.origins = set(origins)
        self.hosts = LOOPBACK | {"[::1]"} | set(extra_hosts)
        self.max_body = max_body

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope["headers"]}
        host = headers.get("host", "")
        name = host.split("]")[0] + "]" if host.startswith("[") else host.split(":")[0]
        if name not in self.hosts:
            return await _refuse(send, 403, "This server only answers requests addressed to localhost.")
        origin = headers.get("origin")
        if origin and origin not in self.origins and origin != f"http://{host}":
            return await _refuse(send, 403, "Requests from this web origin are not allowed. See SS_ALLOWED_ORIGINS.")
        length = headers.get("content-length", "")
        if length.isdigit() and int(length) > self.max_body:
            return await _refuse(send, 413, "The upload is larger than the configured limit (SS_MAX_UPLOAD_GB).")
        await self.app(scope, receive, send)


async def _refuse(send, status: int, message: str):
    body = json.dumps({"detail": message}).encode()
    await send({"type": "http.response.start", "status": status, "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
    await send({"type": "http.response.body", "body": body})
