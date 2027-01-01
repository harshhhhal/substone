# Troubleshooting

## Windows blocked a file

If Smart App Control, SmartScreen, Defender or a device policy blocks a file, stop setup. Leave protection enabled. A blocked launcher cannot print diagnostics. The GitHub source ZIP uses unsigned batch files. Check [Releases](https://github.com/harshhhhal/substone/releases) for a signed Windows build. If none is available, report the block or ask your administrator.

Note the time and the exact file name. For a Smart App Control block, open **Event Viewer → Applications and Services Logs → Microsoft → Windows → CodeIntegrity → Operational**. Look for event **3077** at that time. For a Defender detection, check **Windows Security → Protection history**. Share only the file name and message, with personal paths removed. The blocked file might be a dependency. See [Microsoft’s testing guide](https://learn.microsoft.com/windows/apps/develop/smart-app-control/test-your-app-with-smart-app-control).

## Other startup problems

Start with `backend\diagnose.bat`, then the end of `backend\logs\backend.log`.

| What you see | What to do |
|---|---|
| WinGet cannot install a prerequisite | Check the internet connection and approve the Windows installer prompt. If Windows Package Manager is blocked by policy, contact your administrator. Run `start.bat` again to resume. |
| Setup fails while installing packages | Check the internet connection, write permissions and free disk space. Run `start.bat` again. A very long folder path can also cause this. |
| "Backend not reachable" in the top bar | Make sure the backend window is open and shows no error. The page retries every few seconds. |
| Port 8000 already in use | Set `SS_PORT=8010` in `backend\.env` and restart the launcher. It passes the port to the interface automatically. |
| Port 5173 already in use | Close the other program. Using another port also means adding it to `SS_ALLOWED_ORIGINS`, and browser-stored projects are tied to the address. |
| "Requests from this web origin are not allowed" | You opened the app from another address. Use http://127.0.0.1:5173 or add yours to `SS_ALLOWED_ORIGINS`. |
| "FFmpeg was not found" | `winget install Gyan.FFmpeg` and reopen the backend, or copy `ffmpeg.exe` and `ffprobe.exe` to `backend\bin\`. |
| `DLL load failed` on start | Install the Microsoft Visual C++ Redistributable: https://aka.ms/vs/17/release/vc_redist.x64.exe |
| "cublas64_12.dll could not be loaded" | In `backend`: `.venv\Scripts\python.exe -m pip install -r requirements-gpu.txt`, then restart. |
| GPU not detected | Update the NVIDIA driver. Check that `nvidia-smi` works in a new window. On laptops, plug in power and let Windows use the NVIDIA GPU for Python. |
| "The GPU run failed ... out of memory" | Close games and video editors, choose a smaller model or the `int8` compute type. |
| "The GPU process crashed" | Update the driver. Set Device to CPU until then. The log has the exit code. |
| Model download fails | Check access to huggingface.co (proxies and antivirus can block it), then `backend\download_models.bat small`. A partial download resumes. |
| Windows reports access denied while downloading a model | Use the updated backend and retry the same model. New downloads go straight into the model folder. Older `.partial` folders can be reused in place, so keep them. If access is still denied, check that your account can write to `backend\models` and close programs locking the files. |
| Offline computer | Run `download_models.bat` on a connected computer and copy `backend\models\` across. |
| "No speech was detected" | Turn off *Skip silence* under Advanced, choose the language, or use a larger model. |
| Wrong language or nonsense text | Choose the language instead of Auto. Tiny and Base are weak outside English. |
| Text repeats in a loop | Keep *Skip silence* on and try a larger model. |
| Importing AVI takes a while | A preview copy is being made. Long videos take longer. |
| Very slow | Check the Settings page. If it says CPU, fix the GPU or use Small or Base. |
| WhisperX warning after transcribing | The first run needs internet for its models: `download_models.bat --align en`. |
| "OMP: Error #15" after installing WhisperX | PyTorch and CTranslate2 each ship an OpenMP library. Set `KMP_DUPLICATE_LIB_OK=TRUE` before starting, or uninstall WhisperX. |
