import logging
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path

FORMAT = "%(asctime)s %(levelname)-7s %(name)s: %(message)s"


def setup_logging(log_dir: Path, level: str = "INFO") -> None:
    root = logging.getLogger()
    root.setLevel(level.upper())
    for h in [h for h in root.handlers if getattr(h, "_substone", False)]:
        root.removeHandler(h)
        h.close()
    handlers: list[logging.Handler] = [logging.StreamHandler(sys.stderr)]
    log_dir.mkdir(parents=True, exist_ok=True)
    handlers.append(RotatingFileHandler(log_dir / "backend.log", maxBytes=2_000_000, backupCount=3, encoding="utf-8"))
    for h in handlers:
        h.setFormatter(logging.Formatter(FORMAT))
        h._substone = True  # type: ignore[attr-defined]
        root.addHandler(h)
    # Polling the job endpoint would otherwise fill the log.
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
