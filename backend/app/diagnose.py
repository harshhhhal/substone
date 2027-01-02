"""Print what the backend can see on this computer: python -m app.diagnose"""
import importlib.metadata
import platform
import sys

from .config import get_settings
from .services import hardware
from .services.ffmpeg import FFmpeg
from .services.transcription import align, models, indic


def main() -> int:
    s = get_settings()
    s.ensure_dirs()
    ff = FFmpeg(s.ffmpeg_path, s.ffprobe_path)
    hw = hardware.detect()
    rec = hardware.recommend(hw)
    print(f"Python      {platform.python_version()} on {platform.system()} {platform.release()}")
    for package in ("uroman", "pykakasi", "pypinyin", "pythainlp", "faster-whisper", "ctranslate2", "fastapi", "whisperx", "nvidia-cublas-cu12"):
        try:
            print(f"{package:<20}{importlib.metadata.version(package)}")
        except importlib.metadata.PackageNotFoundError:
            print(f"{package:<20}not installed")
    print(f"FFmpeg      {ff.version() or 'NOT FOUND'}   ({ff.ffmpeg or 'install FFmpeg, see README'})")
    print(f"FFprobe     {'found' if ff.ffprobe else 'NOT FOUND'}")
    print(f"GPU         {f'{hw.gpu.name}, {hw.gpu.vram_total_mb} MB ({hw.gpu.vram_free_mb} MB free), driver {hw.gpu.driver}' if hw.gpu else 'no NVIDIA GPU detected'}")
    print(f"CUDA        {'usable' if hw.cuda_usable else 'not usable'}; compute types: {', '.join(hw.cuda_compute_types) or '-'}")
    for issue in hw.issues:
        print(f"  ! {issue}")
    print(f"Memory      {hw.ram_gb} GB RAM, {hw.cpu_count} CPU threads")
    print(f"Recommended {rec['model']} on {rec['device']} ({rec['compute_type']}): {rec['reason']}")
    print(f"Models      in {s.models_dir}")
    print(f"Indic runtime: {indic.runtime(s) if indic.ready(s) else 'run setup_indic.bat'}")
    for name, (_, mb) in models.CATALOG.items():
        print(f"  {name:<16}{'downloaded' if models.is_downloaded(models.model_dir(s, name)) else f'not downloaded (about {mb} MB)'}")
    ok, reason = align.availability()
    print(f"WhisperX    {'available' if ok else reason}")
    return 0 if ff.available else 1


if __name__ == "__main__":
    sys.exit(main())
