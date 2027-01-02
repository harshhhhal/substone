'''Use Bodhan AI's own attention timestamps inside the isolated PyTorch environment.'''
import json
import os
from pathlib import Path
import sys


def main():
    folder, audio, lang, mode, device, profile = sys.argv[1:]
    os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1")
    if device == "cpu":
        os.environ["CUDA_VISIBLE_DEVICES"] = "-1"
    import torch
    if device == "cuda" and not torch.cuda.is_available():
        raise RuntimeError("CUDA unavailable in the Indic environment")
    sys.path.insert(0, str(Path(folder) / "timestamps"))
    from attention_timestamps import AttentionAligner

    with AttentionAligner.from_pretrained(folder, profile=profile, device=device) as aligner:
        result = aligner.align(audio, lang=lang, mode=mode)
        data = result.to_dict()
        data["compute"] = str(next(aligner.asr.model.parameters()).dtype).removeprefix("torch.")
        Path(audio).with_suffix(".json").write_text(json.dumps(data, allow_nan=False))


if __name__ == "__main__":
    main()
