# Substone

Substone turns speech into timed subtitles and animated captions on your computer. Drop in a video or audio file, review the transcript, and choose how the words appear on screen. You can export a finished video, a transparent caption layer, or a separate subtitle file.

Substone opens in your browser and processes your media locally with [Faster-Whisper](https://github.com/SYSTRAN/faster-whisper). You don’t need an account or an API key. Once setup is complete and your chosen speech model has downloaded, you can work offline.

[Install Substone](#install-substone) · [How to use Substone](#how-to-use-substone) · [Export options](#export-options) · [Troubleshooting](#troubleshooting)

## Install Substone

The Windows launcher supports **Windows 11, 64-bit**. You can transcribe on a CPU or use a compatible NVIDIA GPU to speed things up.

1. [Download Substone as a ZIP](https://github.com/harshhhhal/substone/archive/refs/heads/main.zip) and extract it to a folder you can write to. If you already cloned the repository, open the cloned folder.
2. Connect to the internet and double-click `start.bat`. Review any Windows installation prompts.
3. Wait for Substone to open in your browser at [127.0.0.1:5173](http://127.0.0.1:5173). Keep the terminal window open while you work.

The first launch can take a few minutes. The launcher uses Windows Package Manager to install missing tools, including Python 3.11, Node.js, FFmpeg, the Visual C++ runtime, and Chrome if needed. It accepts package and source agreements automatically. Some installations may require administrator approval.

**Every time you return**, double-click `start.bat` in the same folder. To stop Substone, finish any running jobs, save your work, and press **Ctrl+C** in the terminal.

## How to use Substone

Want to explore the editor first? Select **Try the demo** on the dashboard to practice with a sample project.

### 1. Import your recording

Drag a file onto the dashboard or select **Import video**. You can use an audio recording too.

| Media | Supported formats |
| --- | --- |
| Video | MP4, MOV, MKV, AVI, WebM |
| Audio | MP3, WAV, AAC, M4A, FLAC, OGG |

If your browser can’t play the original file, Substone creates a local preview copy. Your original file stays unchanged.

### 2. Create your captions

Choose the starting point that matches your project.

- **Generate captions from speech.** Leave **Language** on **Auto** or choose the spoken language. Set **Model** to **Automatic** and select **Transcribe**. Substone downloads the model on first use. When transcription finishes, review the result in the editor.
- **Use an existing subtitle file.** Select **Go to editor**, open **Captions**, and choose **Import SRT or VTT**.
- **Write captions by hand.** Select **Go to editor**, move the playhead to where the first line should appear, and choose **Add caption at playhead** in **Captions**.

For a quick first pass on a slower computer, try **Base** or **Small**. If the transcript needs too many corrections, try a larger model on a short clip before processing the full recording.

### 3. Fix the text and timing

Play the recording and follow the transcript in **Captions**. Double-click a word to correct it. Check names, numbers, and phrases that are hard to hear.

On the timeline, drag a caption block to move the whole line earlier or later. Drag either edge to change when it appears or disappears. Replay the section to check that each line stays visible long enough to read.

### 4. Style and animate the captions

Select a caption and open **Templates** to preview a style over your footage. Choose **This caption** to change one line or **Apply to all** for a consistent look across the project.

Open **Motion** to preview animations. You can apply an effect to selected words, a single caption, or the whole project. To emphasize one word, select it and enable **Keyword** in the properties panel.

Press **Ctrl+S** to save. You can reopen the project from the dashboard.

### 5. Export your work

For a video you can share right away, select **Export**, choose **Video** and **MP4**, and enable **Burn captions into the video**. Keep the original resolution and frame rate unless you need a specific size.

Select **Add to render queue**. Keep the browser tab and terminal open until the render finishes, then choose **Download video** under **Queue and history**.

## Export options

| What you want | What to choose |
| --- | --- |
| A finished video with animated captions always visible | **Video** with **Burn captions into the video** enabled |
| Animated captions to layer over footage in another editor | **Transparent overlay** |
| Subtitles viewers can turn on and off in a compatible player | **SRT** or **VTT** under **Subtitle files** |
| Subtitles that retain fonts, colors, and positioning | **ASS** or **SSA** under **Subtitle files** |

Subtitle files download immediately without rendering a video. To preserve motion effects, export a video or transparent overlay. See the [rendering guide](docs/RENDERING.md) for format and codec details.

## Where your work is saved

Substone stores projects and media locally in your browser and in `backend/data/`. Downloaded speech models live in `backend/models/`, and rendered files go to `backend/exports/`.

Custom fonts and presets live only in your browser. Use the same browser profile when you return, and avoid clearing its site data if you want to keep them. Before deleting the Substone folder, back up your project data and save a copy of any finished exports elsewhere.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| The browser didn’t open | Check the launcher window for errors. If it says Substone is ready, open [the local app](http://127.0.0.1:5173). |
| A model download stopped | Reconnect to the internet and select the same model to resume the download. |
| Transcription seems stuck | Open the pulse icon in the header to check download and transcription progress. |
| The editor feels cramped | Maximize the browser window. The editor needs at least 900 pixels of width. |
| The GPU isn’t being used | Open **Settings** to see which device Substone detected. Run `backend\diagnose.bat` for more detail. |

For installation errors, run `start.bat --check` from a terminal in the project folder to check dependencies without installing anything. See the [troubleshooting guide](docs/TROUBLESHOOTING.md) for more help.

## Development

The editor uses React and TypeScript. A local Python service handles transcription, media processing, and rendering.

- [Backend API](docs/BACKEND_CONTRACT.md)
- [Rendering pipeline](docs/RENDERING.md)
- [Testing guide](docs/TESTING.md)
