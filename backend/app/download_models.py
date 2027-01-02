"""Download models ahead of time, so transcription works offline: python -m app.download_models small medium"""
import sys

from .config import get_settings
from .errors import JobError
from .services import hardware
from .services.transcription import align, models


def valid_tiny(path):
    if not models.is_downloaded(path):
        return False
    try:
        from .services.transcription.engine import load_model
        return load_model(path, "cpu", "int8", 1).model.is_multilingual
    except Exception as exc:
        print(f"Invalid Tiny model: {exc}")
        return False


def main(argv: list[str]) -> int:
    s = get_settings()
    if argv == ["--check", "tiny"]:
        path = models.model_dir(s, "tiny")
        if valid_tiny(path):
            print(f"Multilingual Tiny ready in {path}")
            return 0
        print("Multilingual Tiny unavailable. Select a language manually.")
        return 1
    s.ensure_dirs()
    align_languages = []
    if "--align" in argv:  # e.g. --align en hi
        i = argv.index("--align")
        argv, align_languages = argv[:i], argv[i + 1:]
    wanted = argv or ([] if align_languages else [hardware.recommend(hardware.detect())["model"]])
    for name in wanted:
        name = models.real_name(name, s)
        try:
            path = models.model_dir(s, name)
            repair = name == "tiny" and models.is_downloaded(path) and not valid_tiny(path)
            path = models.ensure_model(s, name, lambda msg: print("\r" + msg, end="", flush=True), repair=repair)
            if name in models.REVISIONS:
                from .services.transcription.indic import ensure_runtime
                ensure_runtime(s, print)
            print(f"\n{name}: ready in {path}")
        except JobError as e:
            print(f"\n{e}")
            return 1
    for language in align_languages:
        ok, reason = align.availability()
        if not ok:
            print(reason)
            return 1
        import whisperx

        import nltk

        nltk.download("punkt_tab")  # sentence splitter that alignment needs
        whisperx.load_align_model(language_code=language, device="cpu", model_dir=str(s.models_dir / "alignment"))
        print(f"Alignment model for '{language}' is ready.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
