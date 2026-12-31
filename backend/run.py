"""Start the backend: python run.py"""
import socket
import sys

import uvicorn

from app.config import LOOPBACK, get_settings
from app.main import create_app


def port_is_free(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET6 if ":" in host else socket.AF_INET, socket.SOCK_STREAM) as s:
        if sys.platform != "win32":
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind((host, port))
        except OSError:
            return False
    return True


def main() -> None:
    settings = get_settings()
    if settings.host not in LOOPBACK and not settings.allow_non_local:
        sys.exit(f"Refusing to listen on {settings.host}: this would expose your files to the network. "
                 "Use 127.0.0.1, or set SS_ALLOW_NON_LOCAL=true if you really mean it.")
    # Checked before start-up, which cleans temp files and would disturb a copy that is already running.
    if not port_is_free(settings.host, settings.port):
        sys.exit(f"Port {settings.port} is already in use. Is the backend already running? "
                 "Close it, or set SS_PORT in backend\\.env (see TROUBLESHOOTING.md).")
    uvicorn.run(create_app(settings), host=settings.host, port=settings.port, log_config=None)


if __name__ == "__main__":  # required: jobs run in child processes that re-import this file
    main()
