# Substone

Substone turns speech into timed subtitles and animated captions on your computer. Drop in a video or audio file, review the transcript, and choose how the words appear on screen. You can export a finished video, a transparent caption layer, or a separate subtitle file.

Substone opens in your browser and processes your media locally. [Faster-Whisper](https://github.com/SYSTRAN/faster-whisper) needs no account or API key. Optional Indic-Transcribe models require a Hugging Face account for the initial download. Once setup is complete and your chosen speech model has downloaded, you can work offline.

**[Install on Windows 11](#install-substone)** · [First project](#how-to-use-substone) · [Troubleshooting](#troubleshooting)

**New in 1.3.0** · Choose from **116 caption templates** and **72 motion presets**. Try In Frame to bring each spoken word into focus, or Green Pencil for an italic headline with a lime highlight. Animated Editorial templates now follow speech through pauses. [Explore the typography and font pairings](docs/CAPTION_DESIGN.md).

**Getting around** · Select **Home** in the top bar to return to all your projects from anywhere. Use **Back** and **Forward** to revisit screens in the same tab. On small screens, look for the house icon.

## Choose a workflow

| I want to… | Where to start | What to export |
| --- | --- | --- |
| Add subtitles to an interview | [Generate captions](#2-create-your-captions) and group them by sentence | SRT or VTT |
| Make a short video with animated words | [Style the captions](#4-style-and-animate-the-captions) and preview the motion | MP4 with captions burned in |
| Correct an existing subtitle file | [Import SRT or VTT](#2-create-your-captions) and adjust the timing | A new subtitle file |
| Add captions in another video editor | Match the source resolution and frame rate | [Transparent overlay](#transparent-overlays) |

**Reference** · [Speech models](#speech-models) · [Editing tools](#editing-tools) · [Keyboard shortcuts](#keyboard-shortcuts) · [Export options](#export-options) · [Local storage](#where-your-work-is-saved)

## Install Substone

The Windows launcher supports **Windows 11, 64-bit**. You can transcribe on a CPU or use a compatible NVIDIA GPU to speed things up.

**Choose one method.** Stay online for setup and your first transcription. Substone opens in your browser at [127.0.0.1:5173](http://127.0.0.1:5173). Keep the launcher window open while you work.

### 1. Windows EXE

The small online installer downloads the latest published Substone version. No extraction is needed.

1. [Download Substone-Setup.exe](https://github.com/harshhhhal/substone/releases/download/windows-installer/Substone-Setup.exe). This preview is **unsigned**. If Windows blocks it, stop and keep protection enabled. [Release notes and checksum](https://github.com/harshhhhal/substone/releases/tag/windows-installer).
2. Close Substone, double-click the installer and press **Enter** to continue. Setup uses Windows Package Manager to install Node.js LTS if needed, then installs Substone from npm and GitHub.
3. Wait for the browser to open. Next time, use the **Substone** shortcut on your Desktop or Start menu. You can delete the downloaded installer afterward.

The EXE and npm methods share one installation. You can update from Settings without downloading another installer.

### 2. npm

Choose this for one-command setup with Desktop and Start menu shortcuts.

1. Install [Node.js LTS](https://nodejs.org/en/download) if you don’t already have it. It includes npm.
2. Open **Command Prompt**, paste the command below and press **Enter**. If npm asks to install `substone`, type **y** and press **Enter**.

```cmd
npx substone@latest
```

3. Wait for Substone to open. Next time, use the **Substone** shortcut. The app lives in `%LOCALAPPDATA%\Substone`.

**Updating either installation** · In version 1.1.0 or later, save your work, finish any transcriptions or exports and choose **Settings → Check for updates**. If a newer version is available, Substone installs it and restarts. Leave the tab open.

**Still on 1.0.0?** Close Substone and run `npx substone@latest update` once in Command Prompt to get the update button.

**Uninstalling** · Close Substone and run `npx substone@latest uninstall`. This removes the app and shortcuts and keeps your workspace files.

### 3. Source ZIP

Choose this to work from a copy of the GitHub project. Updates are manual. Extract each new version into a separate folder and back up your projects before removing the old one.

1. [Download the source ZIP](https://github.com/harshhhhal/substone/archive/refs/heads/main.zip). Find `substone-main.zip` in **Downloads**.
2. Right-click it, choose **Extract All…** and extract to **Documents**. This keeps Substone safe when you clear Downloads.
3. Open the extracted **substone-main** folder and double-click **start.bat**. Use that same file next time. This launcher is unsigned. If Windows blocks it, stop and see [Windows download help](docs/TROUBLESHOOTING.md#windows-blocked-a-file).

<details>
<summary>What the launcher installs and how to use Git instead</summary>

If you prefer Git, open PowerShell in the folder where you keep your projects and run these commands.

```powershell
git clone https://github.com/harshhhhal/substone.git
cd substone
.\start.bat
```

The first launch can take a few minutes. The launcher uses Windows Package Manager to install missing tools, including Python 3.11, Node.js, FFmpeg, the Visual C++ runtime, and Chrome if needed. It accepts package and source agreements automatically. Some installations may require administrator approval.

The launcher prepares Python, the web app dependencies and multilingual Tiny for language detection. Other models download when requested. No configuration file is required for the default setup.

</details>

### Start and stop

Reopen Substone with the Substone shortcut (EXE or npm) or `start.bat` (source ZIP), depending on how you installed it. To stop Substone, finish any running jobs, save your work, and press **Ctrl+C** in the terminal.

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
- **Use an existing subtitle file.** Select **Go to editor**, open **Captions**, and choose **Import SRT or VTT**. If the project already has captions, Substone asks before replacing them. You can undo the import with **Ctrl+Z**.
- **Write captions by hand.** Select **Go to editor**, move the playhead to where the first line should appear, and choose **Add caption at playhead** in **Captions**.

Use the pulse icon in the header to see how many megabytes have downloaded and follow transcription progress. The total download size is an estimate. You can switch pages inside Substone while a job runs. Keep the tab and terminal open until it finishes.

### 3. Fix the text and timing

Play the recording and follow the transcript in **Captions**. Double-click a word to correct it. Check names, numbers, and phrases that are hard to hear.

On the timeline, drag a caption block to move the whole line earlier or later. Drag either edge to change when it appears or disappears. Replay the section to check that each line stays visible long enough to read.

If the lines feel too long, open **Captions → Grouping**. Try **Sentence** for an interview or **Three words** for short, animated phrases. Check a fast section and a slow section before settling on a word count.

**Regroup captions** moves words into new lines and keeps captions with different styles, positions or motion separate. Choose **Apply timing only** to keep the words in their current groups.

### 4. Style and animate the captions

1. Select a caption and open **Templates**. Search by name or browse Creator, Editorial, Cinematic, Handmade, Playful and Artistic. Each category starts with **Most motion first**. Click that button to put quieter styles first. Favorites follow the same order.
2. Click a template to see it loop over your footage. Try **Tangerine** for a punchy reel, **Podcast Clip** to highlight the spoken word, or **Film Dialogue** for steady subtitles. Click the star on a template to save it to **Favorites**.
3. Choose **This caption** or **Apply to all**. Press **Esc** to cancel the preview. To move just one line, select it, choose **Design → Selected only**, then drag the caption on the video.
4. To emphasize a phrase, open **Captions**, hold **Ctrl** and click the words, then check **Keyword**. Under **Design → Keywords**, change their size, weight, case or outline. To animate only those words, preview an effect in **Motion** and choose **Selected words**.

Press **Ctrl+S** to save. Motion edits stay with the project and support **Undo**. To reuse an effect in another project, open the **Motion** tab in the properties panel and choose **Preset → Save as new preset**.

### 5. Export your work

For a video you can share right away, select **Export**, choose **Video** and **MP4**, and enable **Burn captions into the video**. Keep the original resolution and frame rate unless you need a specific size.

Select **Add to render queue**. Keep the browser tab and terminal open until the render finishes, then choose **Download video** under **Queue and history**.

## Speech models

Start with **Automatic** to let Substone recommend a model based on your hardware. If you want to choose one yourself, try a short clip with the same speakers and background noise as your full recording.

| Model | Approximate download | When to try it |
| --- | ---: | --- |
| Tiny | 75 MB | Check a recording quickly on a slower computer |
| Base | 145 MB | Make a first draft on a CPU |
| Small | 485 MB | Balance speed and accuracy on a CPU |
| Medium | 1.5 GB | Try a more detailed transcript if Small misses words |
| Large | 3.1 GB | Prioritize accuracy when you have more time and memory |

Open **Settings → System** to see the recommended model, available GPU memory, and which device handled the last transcription. Under **New projects**, you can set the default language, model, and device for future recordings.

### Language, engine and script

**Language → Auto** runs multilingual Tiny on CPU with INT8. It samples up to five speech windows and averages the language probabilities. If the result is ambiguous, select the language manually. Mixed speech can trigger a warning. Tiny cannot identify all the dialects in the Indic catalogue.

**Engine** defaults to Faster-Whisper, including in older projects. **Auto** is opt-in until comparative tests on English, Hindi, Marathi, Tamil and Hinglish are complete. English and international languages use Whisper. Supported Indian languages use Core for native output and Flex for mixed or Romanized output. Auto chooses Flex for Hinglish, Chhattisgarhi and Haryanvi. The Whisper **Model** menu chooses a size.

**Built with Indic-Transcribe Core and Indic-Transcribe Flex from Bodhan AI / AI4Bharat.** Review the [model license](https://github.com/Bodhan-AI/bodhan-model-info/blob/main/licenses/indic-open-model-license/v1/Indic_Open_Model_License.md). Each user needs their own free Hugging Face account for the first download. Installed models work offline.

1. Choose **Download** next to Core or Flex in **Settings → Models**, or select the engine and click **Transcribe**. Substone checks access for that model.
2. If prompted, choose **Sign in with Hugging Face**, copy the code, then choose **Open Hugging Face**. Enter the code and approve the sign-in. Keep the Substone dialog open. The Hugging Face client stores the login on this PC.
3. If the model needs approval, use **Review Core terms** or **Review Flex terms**. Submit the request on Hugging Face with the same account. Access is separate for [Core](https://huggingface.co/bodhan-ai/indic-transcribe-core) and [Flex](https://huggingface.co/bodhan-ai/indic-transcribe-flex).
4. Return to Substone. It checks again when you return to the tab. Choose **Check again** if needed. If approval is pending, close the dialog and retry later. After approval, continue the download.

You can use `backend/indic_access.bat` as a fallback on Windows. Keep device codes private. Substone does not ask you to paste an access token.

**Settings → Models** lets you install or remove managed model files. Each Indic download is about 4.9 GB plus a shared PyTorch environment in `.indic-env` under the model directory. The first Indic download or transcription prepares it. Run `backend/setup_indic.bat` to repair it. Standard Windows PyTorch wheels may be CPU-only. For GPU use, install matching CUDA builds of torch and torchaudio in that environment. If GPU inference fails, Substone retries on CPU.

Both Indic models use the official attention timestamp helper. Substone refuses uniformly spread fallback times. Whisper always requests word boundaries, including when an old project disabled them. Review low-confidence timings before publishing.

**Captions → Native Script / Romanized Script** changes the displayed and exported text without repeating speech recognition. Start with native or mixed text to keep both versions. Flex’s Romanized-only output has no native original. Latin-only text hides the switch. Several syllables can share one spoken interval. Double-click a word to correct a reading. Short vowels in Arabic and Urdu, names, and ambiguous readings may need correction. For imported Japanese containing only kanji, select Japanese in Setup. Unsupported readings leave the caption unchanged.

The local converter uses Devanagari rules, pypinyin (MIT), pykakasi (GPL-3.0-or-later), PyThaiNLP (Apache-2.0), and uroman. This project uses the universal romanizer software 'uroman' written by Ulf Hermjakob, USC Information Sciences Institute (2015-2020). See [uroman license and citation](https://pypi.org/project/uroman/) and the individual dependency licenses before redistributing software.

### Prepare for offline editing

`start.bat --setup-only` prepares Tiny. `start.bat --check` verifies Tiny locally and warns if unavailable. Set `SS_MODELS_DIR` to change the model cache and `SS_ALLOW_MODEL_DOWNLOAD=false` to disable automatic model downloads. Offline startup remains available. Select a language manually if Tiny is missing.

While connected to the internet, transcribe a short clip with the model you plan to use. You can also download models ahead of time from PowerShell in the Substone folder after setup.

```powershell
.\backend\download_models.bat small medium
```

This downloads both models. Omit either name if you need only one. When you go offline, select a model you already downloaded.

## Editing tools

### Text and timing

| Task | How to do it |
| --- | --- |
| Correct a recurring name | Open **Captions → Search and replace**, enter both spellings, check the match count, then choose **Replace all**. |
| Split a long caption | Select the first word of the new line and choose **Split before selected word**. |
| Join two short captions | Select the earlier caption and choose **Merge with next**. |
| Set precise timing | Edit **Start time** and **End time** on the caption. Select a word to adjust its own timing. |
| Control reading speed | In **Grouping**, adjust characters per line, minimum and maximum duration, and the gap between captions. |

### Appearance and motion

- **Readability.** In the properties panel, adjust the font, text color, and outline. Preview both light and dark scenes to make sure the words stay visible.
- **Emphasis.** Use **Spoken** for the word currently being said and **Keyword** for a word you want to stand out. Select words and choose **Selected words** in the motion preview to animate just those words.
- **Placement.** Enable **Settings → Show safe area in preview** to check how close captions sit to the edges of the frame.
- **Custom fonts.** Use **Import TTF or OTF** to try a font in the editor. Install the same font in Windows before rendering so the exported video can use it.

### Keyboard shortcuts

Click outside a text field before using playback or selection shortcuts.

| Action | Shortcut |
| --- | --- |
| Play or pause | `Space` |
| Move one second backward or forward | `←` or `→` |
| Move five seconds backward or forward | `Shift+←` or `Shift+→` |
| Jump to the start or end | `Home` or `End` |
| Save | `Ctrl+S` |
| Undo or redo | `Ctrl+Z` or `Ctrl+Y` |
| Delete selected captions | `Delete` |
| Cancel a preview or clear the selection | `Esc` |

## Export options

| What you want | What to choose |
| --- | --- |
| A finished video with animated captions always visible | **Video** with **Burn captions into the video** enabled |
| Animated captions to layer over footage in another editor | **Transparent overlay** |
| Subtitles viewers can turn on and off in a compatible player | **SRT** or **VTT** under **Subtitle files** |
| Subtitles that retain fonts, colors, and positioning | **ASS** or **SSA** under **Subtitle files** |

Subtitle files download immediately without rendering a video. To preserve motion effects, export a video or transparent overlay. See the [rendering guide](docs/RENDERING.md) for format and codec details.

### Video settings

For a first export, try **MP4** with **H.264**. Keep **Burn captions into the video** enabled if you want the words to appear permanently. Turning it off produces a video without the caption layer.

| Setting | Available choices |
| --- | --- |
| Format and codec | MP4 or MOV with H.264 or H.265, WebM with VP9 |
| Resolution | Original, 720p, 1080p, 4K, or custom width and height |
| Frame rate | Original, 24, 25, 30, 50, or 60 fps |

Resolution presets use the shorter side of the frame. For example, 1080p gives a 9:16 portrait video a frame size of 1080 × 1920. A custom size fits the source inside the chosen canvas.

### Transparent overlays

1. In **Export**, set **Output** to **Transparent overlay**.
2. Choose **MOV** with ProRes 4444 or **WebM** with VP9, depending on which transparency format your video editor supports.
3. Match the source resolution and frame rate, then select **Add to render queue**.
4. Download the overlay and place it on a track above your original video. Align both clips at the start. The overlay contains only animated captions, so keep the original audio track.

## Where your work is saved

Enable **Settings → Autosave** to save edits as you work. To resume, reopen Substone and choose **Continue editing** or find the project by name on the dashboard.

| Content | Location |
| --- | --- |
| Projects and imported media | Browser storage and `backend/data/` |
| Custom fonts and presets | Current browser profile |
| Downloaded speech models | `backend/models/` |
| Rendered files | A separate job folder under `backend/exports/` |
| Diagnostic log | `backend/logs/backend.log` |

With npm, the `data`, `models`, `exports` and `logs` folders live under `%LOCALAPPDATA%\Substone\workspace` instead of `backend`.

Use the same browser profile when you return, and avoid clearing its site data if you want to keep them. Before deleting the Substone folder, back up your project data and save a copy of any finished exports elsewhere.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| The browser didn’t open | Check the launcher window for errors. If it says Substone is ready, open [the local app](http://127.0.0.1:5173). |
| A model download stopped | Reconnect to the internet and select the same model to resume the download. |
| Transcription seems stuck | Open the pulse icon in the header to check download and transcription progress. |
| The properties panel is missing | Select **Show properties** near **Export**. The panel hides automatically on narrower windows. |
| Rendering takes longer than playback | Video encoding uses the CPU. Try 720p for a draft before rendering the final version at full resolution. |
| The editor feels cramped | Maximize the browser window. The editor needs at least 900 pixels of width. |
| The GPU isn’t being used | Open **Settings** to see which device Substone detected. In a source checkout, run `backend\diagnose.bat` for more detail. |

To check dependencies, run `npx substone@latest doctor` for EXE or npm installs, or `start.bat --check` in the source folder. Use Command Prompt for these commands. See the [troubleshooting guide](docs/TROUBLESHOOTING.md) for more help.

<details>
<summary>Launcher commands for setup and diagnostics</summary>

Run these commands individually from PowerShell in the Substone folder.

| Command | Purpose |
| --- | --- |
| `.\start.bat --check` | Check the current installation without changing it |
| `.\start.bat --setup-only` | Install and verify dependencies without starting the app |
| `.\start.bat --no-browser` | Start the services without opening a browser tab |

</details>

## Development

The editor uses React and TypeScript. A local Python service handles transcription, media processing, and rendering.

- [Backend API](docs/BACKEND_CONTRACT.md)
- [Rendering pipeline](docs/RENDERING.md)
- [Testing guide](docs/TESTING.md)
