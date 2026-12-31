# Substone

A subtitle and animated caption editor that runs entirely on your computer: a React interface and a
Python backend that transcribes with [Faster-Whisper](https://github.com/SYSTRAN/faster-whisper).
No accounts, API keys or uploads. The internet is only needed to install and to download models.

## Start on Windows 11 (x64)

Extract the project into a writable folder and double-click **`start.bat`**. Use the same file
on the first run and every later run. Keep its window open while working. Press Ctrl+C to stop
the services that window started. Already running services are reused.

On first use, connect to the internet and allow any Windows installer prompts. The launcher
uses [Windows Package Manager](https://learn.microsoft.com/windows/package-manager/winget/install)
to install missing Python 3.11, Node.js LTS, the Visual C++ runtime, FFmpeg with FFprobe, and
Chrome if a supported browser is absent. It accepts WinGet source and package agreements for
these installs. If WinGet is missing, the launcher attempts to register App Installer or repair
WinGet using Microsoft's PowerShell module. Managed PCs may require administrator assistance.

The launcher checks the local Python environment, web interface and rendering packages on
each run. On PCs with NVIDIA drivers it also checks the CUDA library and can use the CPU if
GPU support is unavailable. Speech models download on demand. Optional WhisperX alignment
is a separate installation. See [troubleshooting](docs/TROUBLESHOOTING.md) for setup errors.

Once both services respond, the browser opens at http://127.0.0.1:5173. For a command-line
check without installing or starting anything, run `start.bat --check`. Use `--setup-only` to
install and verify dependencies without launching, or `--no-browser` to skip opening a tab.

## Your first transcription

Drop a video on the dashboard, choose the language (or leave **Auto**) and press **Transcribe**.
The first use of a model downloads it once, and the progress line shows how much has arrived.
To download beforehand: `backend\download_models.bat small medium`.

New downloads go directly into `backend\models\<model-name>`. If interrupted, select the same model
again to resume. The app and the command-line downloader share a lock for each model. When moving
to another PC, use the updated project with `start.bat` and copy the complete model folders if you
want to reuse the downloaded files.

## Background activity

Click the pulse icon in any header to see imports, preview conversions, model downloads, transcriptions and renders. Download percentages are estimates. You can cancel supported jobs started in this tab and download recent renders from the panel.

Switch pages freely. Keep the tab and backend open until work finishes so the app can save results. If you change captions or replace media while transcription runs, your edits take priority.

## Models

| Model | Download | GPU memory with int8_float16 (approx.) | Use it for |
|---|---|---|---|
| Tiny | 75 MB | under 1 GB | Quick drafts, weak computers |
| Base | 145 MB | about 1 GB | Drafts on a CPU |
| Small | 485 MB | about 1.5 GB | Good CPU choice |
| Medium | 1.5 GB | about 2.5 GB | Default for a 6 GB GPU |
| Large (large-v3) | 3.1 GB | about 3.5 GB | Best accuracy, slower |

**Automatic** picks: large for GPUs with 10 GB or more, medium for 6 GB (such as an RTX 3050 laptop),
small for 4 GB; on a CPU, small with 8 or more threads, otherwise base or tiny. The memory figures are
estimates, apart from large-v2 with INT8 (2.9 GB in the Faster-Whisper benchmarks). Large does fit on
6 GB with `int8_float16` if you choose it yourself. To make "Large" mean `large-v3-turbo` (faster,
smaller), set `SS_LARGE_MODEL` in `backend\.env`.

## NVIDIA GPU (CUDA)

What is needed, for the pinned CTranslate2 4.9.5:

- a current NVIDIA driver (528 or newer), and
- cuBLAS for CUDA 12, installed by `pip install -r requirements-gpu.txt` (setup does this).

You do **not** need the CUDA Toolkit, cuDNN, or PyTorch. Installing a CUDA build of PyTorch does not
enable Faster-Whisper. `backend\diagnose.bat` and the Settings page show what is detected.

## CPU fallback

Without a usable GPU the backend runs on the CPU with INT8 and tells you why. If a GPU run fails it
retries with less memory (`int8`), then on the CPU. CPU transcription works but is much slower, so
prefer Small or Base.

## Languages

Auto-detect, or choose one. The menu lists English, Hindi, Marathi, Malayalam, Tamil, Telugu, Kannada,
Bengali, Gujarati, Punjabi, Urdu and common international languages; the backend accepts all of
Whisper's language codes. One language is used per file.

- **Hinglish** is not a Whisper language. It is handled as Hindi with a Roman-script hint, so output
  may mix Roman and Devanagari. Try `SS_HINGLISH_LANGUAGE=en` if the other suits your recordings.
- **Marathi-English:** choose Marathi. English words may come out in either script.
- Accuracy on mixed speech is limited by the model, and larger models do better.

## Optional: finer word timing (WhisperX)

    cd backend
    .venv\Scripts\python.exe -m pip install -r requirements-whisperx.txt
    download_models.bat --align en hi

A "Refine word timing" switch then appears under Advanced on the setup screen. It is a large install
and **has not been run** in testing. If it fails, the normal word timings are kept and you are told.
The standard Windows PyTorch build runs this step on the CPU.

## Supported files

Video: MP4, MOV, MKV, AVI, WebM. Audio: MP3, WAV, AAC, M4A, FLAC, OGG. If the browser can't play a
file (AVI, some MKV and MOV), the backend makes an MP4 preview copy. Your original is never changed.

## Where your data is

| What | Where |
|---|---|
| Projects | The browser (IndexedDB) **and** `backend\data\subtitle_studio.db` |
| Media copies | The browser and `backend\data\media\` (one copy per distinct file) |
| Fonts and custom presets | The browser only |
| Models | `backend\models\` |
| Logs | `backend\logs\backend.log` |

Clearing browser data keeps projects that reached the backend; they are restored on the next start.
Deleting a project in the app removes its media from the backend. Media no project uses is removed
after 7 days.

## Settings

Copy `backend\.env.example` to `backend\.env` to change the port, upload limit (8 GB), folders or
models. The server listens on `127.0.0.1` only and rejects requests from other web pages. If you change
the port, restart the launcher so it passes the new address to Vite. For frontend-only demo mode,
remove `VITE_API_URL` from the root `.env` and run `npm run dev` directly.

## What works and what doesn't

| Area | State |
|---|---|
| Import, metadata, audio extraction, preview copies | Done |
| Faster-Whisper transcription, word timestamps, language detection | Done |
| Background jobs, progress, cancel | Done |
| GPU detection and CPU fallback | Done; the GPU path itself is untested |
| Project storage in SQLite with restore | Done |
| SRT, VTT, ASS, SSA export | Done (made by the interface) |
| WhisperX refinement | Written, not run |
| **Video rendering (MP4, MOV, WebM, overlay)** | Local animated caption rendering in Chrome or Edge with FFmpeg. See [docs/RENDERING.md](docs/RENDERING.md) |
| Speaker identification | Not built. You get a warning if you ask for it |
| Punctuation correction and rewriting | Not built. The interface's simple rules remain |

## Using the editor

- **Templates** (left rail): try a look on your video, then apply it to one caption or all.
- **Motion**: the same for animation. The *Motion* tab has duration, intensity, stagger and easing.
- **Keywords**: templates pick the longest meaningful word. To choose, select a word and tick *Keyword*.
- Built-in animation presets are read-only; changing one creates your own copy.
- ASS/SSA exports keep fonts, colours and position, not animations.
- Indic and Arabic-script text animates word by word so that letters stay joined.
- The bundled fonts don't cover every script; Windows fonts are used for the others.
- Chinese and Japanese words are shown with spaces between them.
- Audio files over 400 MB have no waveform. The editor needs a window at least 900 px wide.

## For developers

    src/                  interface (types.ts is the data schema)
    src/services/api.ts   backend client          src/lib/sync.ts   project sync
    backend/app/api/      HTTP routes             backend/app/services/   jobs, media, FFmpeg, GPU
    backend/app/services/transcription/   engine.py (Faster-Whisper), align.py (WhisperX), pipeline.py
    docs/                 API contract, testing, troubleshooting, video rendering

Tests: `npm test` and `npm run build`; in `backend`:
`.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` then
`.venv\Scripts\python.exe -m pytest`. The real-speech tests run once a tiny, base or small model is
downloaded. `backend\tests\e2e_browser.py` drives the whole app in a headless browser.
