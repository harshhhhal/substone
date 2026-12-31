"""
GPU detection and configuration choice.

CTranslate2 (the engine inside Faster-Whisper) does not use PyTorch. On Windows it needs an NVIDIA
driver and cuBLAS for CUDA 12 (cublas64_12.dll), which `pip install nvidia-cublas-cu12` provides.
Versions 4.6.3 and later do not need cuDNN.
"""
import ctypes
import logging
import os
import shutil
import site
import subprocess
import sys
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path

log = logging.getLogger(__name__)

# Approximate GPU memory in MB with int8_float16, used only to choose defaults and to warn.
# large-v2 with int8 measured 2926 MB in the faster-whisper benchmarks; the others are estimates.
VRAM_MB = {"tiny": 700, "base": 800, "small": 1400, "medium": 2500, "large": 3500}


@dataclass
class GPU:
    name: str
    vram_total_mb: int
    vram_free_mb: int
    driver: str


@dataclass
class Hardware:
    gpu: GPU | None = None
    cuda_devices: int = 0
    cublas_ok: bool = False
    cuda_compute_types: list[str] = field(default_factory=list)
    ram_gb: float = 0.0
    cpu_count: int = 1
    issues: list[str] = field(default_factory=list)

    @property
    def cuda_usable(self) -> bool:
        return self.cuda_devices > 0 and self.cublas_ok

    def to_dict(self) -> dict:
        return {**asdict(self), "cuda_usable": self.cuda_usable}


_dll_dirs_added = False


def prepare_cuda_libraries() -> None:
    """Make the DLLs from the `nvidia-*` pip packages findable. Call before loading a model on the GPU."""
    global _dll_dirs_added
    if _dll_dirs_added or sys.platform != "win32":
        return
    _dll_dirs_added = True
    roots = [Path(p) for p in [*site.getsitepackages(), site.getusersitepackages()]]
    dirs = [str(d) for root in roots for d in root.glob("nvidia/*/bin") if d.is_dir()]
    if not dirs:
        return
    # LoadLibrary by bare name searches PATH; add_dll_directory covers libraries loaded the newer way.
    os.environ["PATH"] = os.pathsep.join([*dirs, os.environ.get("PATH", "")])
    for d in dirs:
        try:
            os.add_dll_directory(d)
        except OSError:
            pass


def _cublas_loadable() -> tuple[bool, str]:
    prepare_cuda_libraries()
    name = "cublas64_12.dll" if sys.platform == "win32" else "libcublas.so.12"
    try:
        ctypes.WinDLL(name) if sys.platform == "win32" else ctypes.CDLL(name)
        return True, ""
    except OSError:
        return False, (f"An NVIDIA GPU was found, but {name} (CUDA 12 cuBLAS) could not be loaded. "
                       "Run: pip install -r requirements-gpu.txt")


def _query_nvidia_smi() -> GPU | None:
    exe = shutil.which("nvidia-smi")
    if not exe and sys.platform == "win32":
        candidate = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "nvidia-smi.exe"
        exe = str(candidate) if candidate.is_file() else None
    if not exe:
        return None
    try:
        out = subprocess.run([exe, "--query-gpu=name,memory.total,memory.free,driver_version", "--format=csv,noheader,nounits"],
                             capture_output=True, text=True, timeout=15, check=True).stdout
        return parse_nvidia_smi(out)
    except (OSError, subprocess.SubprocessError):
        return None


def parse_nvidia_smi(output: str) -> GPU | None:
    """Reads the first GPU, which is the one the engine uses."""
    for line in output.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 4:
            try:
                return GPU(parts[0], int(float(parts[1])), int(float(parts[2])), parts[3])
            except ValueError:
                continue
    return None


def _ram_gb() -> float:
    try:
        if sys.platform == "win32":
            class MemoryStatus(ctypes.Structure):
                _fields_ = [("length", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [
                    (n, ctypes.c_ulonglong) for n in ("total", "avail", "tpage", "apage", "tvirt", "avirt", "ext")]
            status = MemoryStatus()
            status.length = ctypes.sizeof(status)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status))
            return round(status.total / 1024**3, 1)
        return round(os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") / 1024**3, 1)
    except (OSError, ValueError, AttributeError):
        return 0.0


def _probe() -> Hardware:
    hw = Hardware(gpu=_query_nvidia_smi(), ram_gb=_ram_gb(), cpu_count=os.cpu_count() or 1)
    try:
        import ctranslate2

        hw.cuda_devices = ctranslate2.get_cuda_device_count()
        if hw.cuda_devices:
            hw.cublas_ok, problem = _cublas_loadable()
            if problem:
                hw.issues.append(problem)
            hw.cuda_compute_types = sorted(ctranslate2.get_supported_compute_types("cuda"))
    except Exception as e:  # a broken driver must not stop the backend from starting
        log.warning("CUDA detection failed: %s", e)
        hw.issues.append(f"CUDA detection failed: {e}")
    if not hw.cuda_devices:
        hw.issues.append("No CUDA device is visible. Update the NVIDIA driver." if hw.gpu else "No NVIDIA GPU detected. Transcription runs on the CPU.")
    return hw


_cache: tuple[float, Hardware] | None = None


def detect(max_age: float = 5.0) -> Hardware:
    global _cache
    if _cache is None or time.monotonic() - _cache[0] > max_age:
        _cache = (time.monotonic(), _probe())
    return _cache[1]


def recommend(hw: Hardware) -> dict:
    """A conservative default. Large models are only suggested for cards with 10 GB or more."""
    if hw.cuda_usable:
        total = hw.gpu.vram_total_mb if hw.gpu else 0
        if total >= 9500:
            model, compute = "large", "float16"
        elif total >= 5500:
            model, compute = "medium", "int8_float16"
        elif total >= 3500 or not total:
            model, compute = "small", "int8_float16"
        else:
            model, compute = "base", "int8_float16"
        device, reason = "cuda", f"GPU with {total / 1024:.0f} GB of memory" if total else "GPU with unknown memory size"
    else:
        device, compute = "cpu", "int8"
        if hw.ram_gb >= 7 and hw.cpu_count >= 8:
            model = "small"
        elif hw.ram_gb >= 3.5 and hw.cpu_count >= 4:
            model = "base"
        else:
            model = "tiny"
        reason = f"CPU with {hw.cpu_count} threads and {hw.ram_gb:g} GB of memory"
    return {"model": model, "device": device, "compute_type": compute, "reason": reason}


def resolve_plan(hw: Hardware, model: str, device: str, compute_type: str) -> tuple[str, str, str, list[str]]:
    """Turn what was asked for into something this computer can do. Returns (model, device, compute, warnings)."""
    warnings: list[str] = []
    suggestion = recommend(hw)
    if device == "cuda" and not hw.cuda_usable:
        warnings.append("The GPU can't be used, so this ran on the CPU. " + (hw.issues[0] if hw.issues else ""))
    device = "cuda" if device in ("cuda", "auto") and hw.cuda_usable else "cpu"
    if model == "auto":
        # The recommendation assumes the GPU. If CPU was chosen by hand, recommend for the CPU.
        model = suggestion["model"] if device == suggestion["device"] else recommend(Hardware(ram_gb=hw.ram_gb, cpu_count=hw.cpu_count))["model"]
    if device == "cpu":
        compute_type = "int8"
    else:
        if compute_type == "auto":
            compute_type = suggestion["compute_type"]
        if hw.cuda_compute_types and compute_type not in hw.cuda_compute_types:
            fallback = next((c for c in ("int8_float16", "float16", "int8", "float32") if c in hw.cuda_compute_types), "int8")
            warnings.append(f"This GPU does not support {compute_type}; {fallback} was used instead.")
            compute_type = fallback
    return model, device, compute_type, warnings
