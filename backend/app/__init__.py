import os

__version__ = "0.2.0"

# Set before huggingface_hub is imported anywhere: model downloads send no usage data.
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
