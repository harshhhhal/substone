from app.services import hardware
from app.services.hardware import GPU, Hardware
from app.services.transcription import engine

RTX3050 = Hardware(gpu=GPU("NVIDIA GeForce RTX 3050 6GB Laptop GPU", 6144, 5900, "580.0"), cuda_devices=1, cublas_ok=True,
                   cuda_compute_types=["float16", "float32", "int8", "int8_float16", "int8_float32"], ram_gb=16, cpu_count=16)
NO_GPU = Hardware(ram_gb=16, cpu_count=12)


def test_reads_nvidia_smi():
    gpu = hardware.parse_nvidia_smi("NVIDIA GeForce RTX 3050 6GB Laptop GPU, 6144, 5996, 580.88\n")
    assert (gpu.name, gpu.vram_total_mb, gpu.vram_free_mb, gpu.driver) == ("NVIDIA GeForce RTX 3050 6GB Laptop GPU", 6144, 5996, "580.88")
    assert hardware.parse_nvidia_smi("No devices were found") is None


def test_recommendations():
    assert hardware.recommend(RTX3050)["model"] == "medium"  # not large on 6 GB
    assert hardware.recommend(RTX3050)["compute_type"] == "int8_float16"
    big = Hardware(gpu=GPU("x", 12288, 12000, "1"), cuda_devices=1, cublas_ok=True)
    assert hardware.recommend(big)["model"] == "large"
    assert hardware.recommend(NO_GPU) | {"reason": ""} == {"model": "small", "device": "cpu", "compute_type": "int8", "reason": ""}
    assert hardware.recommend(Hardware(ram_gb=2, cpu_count=2))["model"] == "tiny"


def test_missing_cublas_means_cpu_with_reason():
    broken = Hardware(gpu=RTX3050.gpu, cuda_devices=1, cublas_ok=False, issues=["cublas64_12.dll could not be loaded."], ram_gb=16, cpu_count=8)
    model, device, compute, warnings = hardware.resolve_plan(broken, "auto", "cuda", "int8_float16")
    assert (model, device, compute) == ("small", "cpu", "int8")
    assert "cublas64_12.dll" in warnings[0]


def test_requested_settings_are_respected():
    assert hardware.resolve_plan(RTX3050, "large", "cuda", "float16") == ("large", "cuda", "float16", [])
    assert hardware.resolve_plan(RTX3050, "auto", "cpu", "float16")[:3] == ("small", "cpu", "int8")
    assert hardware.resolve_plan(NO_GPU, "base", "auto", "auto") == ("base", "cpu", "int8", [])


def test_gpu_failure_falls_back(monkeypatch, tmp_path):
    """Simulated CUDA errors: first retry uses less GPU memory, then the CPU."""
    tried = []

    class Model:
        def __init__(self, device, compute):
            self.device = device

        def transcribe(self, audio, **options):
            if self.device == "cuda":
                raise RuntimeError("CUDA failed with error out of memory")
            return iter([]), "info"

    def load(path, device, compute, threads):
        tried.append((device, compute))
        return Model(device, compute)

    monkeypatch.setattr(engine, "load_model", load)
    *_, device, compute, warnings = engine.run(tmp_path, None, {}, "cuda", "int8_float16", 4, lambda *a: None, lambda s: None, lambda: None)
    assert tried == [("cuda", "int8_float16"), ("cuda", "int8"), ("cpu", "int8")]
    assert (device, compute, len(warnings)) == ("cpu", "int8", 2)


def test_other_errors_are_not_hidden(monkeypatch, tmp_path):
    def load(*args):
        raise RuntimeError("Unable to open file 'model.bin'")

    monkeypatch.setattr(engine, "load_model", load)
    try:
        engine.run(tmp_path, None, {}, "cuda", "float16", 4, lambda *a: None, lambda s: None, lambda: None)
    except RuntimeError as e:
        assert "model.bin" in str(e)
    else:
        raise AssertionError("expected the error")
