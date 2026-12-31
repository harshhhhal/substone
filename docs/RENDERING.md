# Video export

Open Export, select a format and resolution, then choose **Add to render queue**.
Keep the app open until **Download video** appears in Queue and history.
The file and render-job.json are also saved in the job folder under backend/exports.

The backend needs FFmpeg, Node.js and a local installation of Chrome, Edge or Chromium.
After upgrading an older installation, run npm install in the project folder and restart the backend.
Playwright Core uses the installed browser. No second browser download is required.

## How it works

The worker builds a standalone copy of the editor caption component with Vite. A headless
browser renders frames at the output frame rate with network requests blocked. FFmpeg reads
the transparent PNG stream directly, so intermediate frames do not fill the disk.
Local encoding uses the CPU and may take longer than playback, especially at 4K.

- MP4 and MOV video use H.264 or H.265 with AAC audio. WebM uses VP9 with Opus audio.
- Transparent overlays use ProRes 4444 in MOV or VP9 with alpha in WebM. They contain no audio.
- Turning off burn-in exports video without starting the caption renderer.
- The bundled fonts are included. Fonts imported into browser storage are unavailable to the worker
  unless installed on the system, so text using those fonts may fall back to a different face.
- Size presets set the short side of the frame. Custom sizes fit the source inside the selected canvas.

For a local integration check, run python -m pytest tests/test_export.py in the backend
environment with the development dependencies installed. The animated export test uses a
generated black clip and tone, downloads the result and checks caption visibility frame by frame.
