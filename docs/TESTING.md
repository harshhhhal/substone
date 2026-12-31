# What was tested, and what was not

## Test environment

Linux (Ubuntu 24.04), Python 3.11, Node 22, FFmpeg 6.1, one CPU core, **no GPU**. Headless Chromium.

The speech tests used a real Whisper **small** model in CTranslate2 INT8 form. Hugging Face was not
reachable, so it came from a third-party repackaging on npm (two publishers, identical SHA-256). It
was used only for testing and is **not** in the ZIP. On your computer the official Systran models are
downloaded from Hugging Face.

## Verified

| What | How |
|---|---|
| Backend test suite (formats, late audio, rotation, damaged and playlist files, jobs, crashes, cancel, API, security, persistence, export, fallback logic) | `pytest` |
| Real transcription with word timestamps and language detection | 3 `pytest` tests on a recorded English speech |
| Caption grouping identical in Python and TypeScript | 40 generated cases checked by both suites |
| Frontend: type check, production build, unit tests including project sync | `npm run build`, `npm test` |
| Whole app in a browser: import, transcribe, edit, reload, restore after clearing browser data, export, cancel, AVI preview copy, delete | `backend/tests/e2e_browser.py` |
| Long file (2 minutes) | No timing drift across repeats of the same speech, no overlapping captions, progress advanced |
| 200 MB upload | Imported, no temp files left |
| Hindi, Tamil, Urdu, Hinglish | **Synthesized** speech only: right script came through, Urdu lays out right to left |
| Model download code | Real `huggingface_hub` against a local stand-in server |
| Second backend started by mistake | Exits, first one unaffected |
| Requirements resolve for Windows x64, Python 3.11 | `uv pip compile`, binary wheels only, including GPU and WhisperX sets |
| CUDA libraries needed | Inspected the Windows CTranslate2 4.9.5 binary: it loads `cublas64_12.dll`, not cuDNN |

## Not verified

- **Windows 11.** Nothing has run on it. The `.bat` files were reviewed but never executed (Wine
  would not start in the test sandbox).
- **The NVIDIA GPU path.** CUDA detection, DLL loading, GPU inference and VRAM figures are untested.
  GPU failure handling was tested only with simulated errors.
- **WhisperX.** The integration was never executed. Only its fallback and timing-merge logic are tested.
- Downloading from the real Hugging Face, and the medium and large models.
- Accuracy on real recordings in Indian languages or mixed speech. Synthetic speech says nothing about
  it, and auto-detect got synthetic Hindi wrong (it guessed French and showed a warning).
- Microsoft Edge, and videos longer than a few minutes.

## Please check on your computer

1. Double-click `start.bat` on a clean PC. Check that missing prerequisites install and the launcher reports the expected GPU or CPU.
2. Confirm the browser opens after both services start. Run `start.bat` again and check that it reuses both services.
3. Transcribe a one-minute video. Afterwards, Settings should read **Last transcription: ... on GPU**.
4. In `backend`: `.venv\Scripts\python.exe -m pip install -r requirements-dev.txt`, then
   `.venv\Scripts\python.exe -m pytest` (run `download_models.bat small` first).

If something fails, `backend\logs\backend.log` and the output of `backend\diagnose.bat` show why.

The test recording `backend/tests/fixtures/jfk.flac` is the short clip used by Faster-Whisper's own tests.
