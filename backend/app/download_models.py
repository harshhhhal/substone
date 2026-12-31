"""Download models ahead of time, so transcription works offline: python -m app.download_models small medium"""
import sys

from .config import get_settings
from .errors import JobError
from .services import hardware
from .services.transcription import align, models


def main(argv: list[str]) -> int:
    s = get_settings()
    s.ensure_dirs()
    align_languages = []
    if "--align" in argv:  # e.g. --align en hi
        i = argv.index("--align")
        argv, align_languages = argv[:i], argv[i + 1:]
    wanted = argv or ([] if align_languages else [hardware.recommend(hardware.detect())["model"]])
    for name in wanted:
        name = models.real_name(name, s)
        try:
            path = models.ensure_model(s, name, lambda msg: print("\r" + msg, end="", flush=True))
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
