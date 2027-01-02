'''Prepare the optional PyTorch runtime outside the replaceable app directory.'''
import subprocess
import venv

from .config import BACKEND_DIR, get_settings
from .services.transcription.indic import runtime


def install(cfg):
    python = runtime(cfg)
    if not python.exists():
        venv.create(python.parent.parent, with_pip=True)
    subprocess.run([python, "-m", "pip", "install", "--timeout", "120", "-r",
                    str(BACKEND_DIR / "requirements-indic.txt")], check=True)
    subprocess.run([python, "-I", "-c", "import torch, torchaudio, transformers, soundfile, sentencepiece; "
                    "print('Indic runtime ready. CUDA:', torch.cuda.is_available())"], check=True)
    (python.parent / ".ready").touch()


if __name__ == "__main__":
    install(get_settings())
