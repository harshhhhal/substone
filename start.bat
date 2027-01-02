@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "STUDIO_LAUNCHER=%~f0"
set "STUDIO_MODE=%~1"
powershell.exe -NoLogo -NoProfile -Command "$source = [IO.File]::ReadAllText($env:STUDIO_LAUNCHER); & ([scriptblock]::Create(($source -split '(?m)^# PowerShell launcher\r?$',2)[1]))"
set "result=%ERRORLEVEL%"
if not "%result%"=="0" echo If Windows blocked a file, stop and read START HERE.txt. Keep protection enabled.
popd
if not "%result%"=="0" if "%~1"=="" pause
exit /b %result%

# PowerShell launcher
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$backend = Join-Path $root 'backend'
$python = Join-Path $backend '.venv\Scripts\python.exe'
$check = $env:STUDIO_MODE -eq '--check'
$env:PYTHONNOUSERSITE = '1'
$env:PIP_DISABLE_PIP_VERSION_CHECK = '1'
$env:npm_config_update_notifier = 'false'

function Test-Program($exe, [string[]]$arguments) {
    if (!$exe) { return $false }
    $ErrorActionPreference = 'Continue'
    try {
        & $exe @arguments *> $null
        return $LASTEXITCODE -eq 0
    } catch { return $false }
}

function Test-SetupFolder {
    foreach ($required in 'backend\run.py','backend\requirements.txt','package-lock.json','package.json','index.html','src\main.tsx') {
        if (!(Test-Path -LiteralPath (Join-Path $root $required) -PathType Leaf)) {
            throw "Missing $required. Use Extract All and open the complete folder. See START HERE.txt."
        }
    }
    if ($check) { return }
    foreach ($dir in $root, $backend) {
        $probe = Join-Path $dir ([guid]::NewGuid().ToString('N') + '.tmp')
        try {
            $file = [IO.File]::Open($probe, 'CreateNew', 'Write', 'None')
            $file.Dispose()
            Remove-Item -LiteralPath $probe -ErrorAction Stop
        } catch {
            throw "Windows did not allow setup to write in $dir. Use a folder you can write to. If a security policy blocked it, contact your administrator."
        }
    }
}

function Update-ToolPath {
    $dirs = @([Environment]::GetEnvironmentVariable('Path','Machine'),
              [Environment]::GetEnvironmentVariable('Path','User'),
              "$env:LOCALAPPDATA\Microsoft\WindowsApps",
              "$env:LOCALAPPDATA\Microsoft\WinGet\Links", $env:Path)
    $env:Path = [Environment]::ExpandEnvironmentVariables(($dirs -join ';'))
}

function Install-WindowsTool($id) {
    if ($check) { throw "Missing requirement: $id. Run start.bat without --check to install it." }
    Write-Host "Installing $id through Windows Package Manager..." -ForegroundColor Cyan
    if (!(Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        Write-Host 'Registering Windows App Installer...'
        Add-AppxPackage -RegisterByFamilyName -MainPackage Microsoft.DesktopAppInstaller_8wekyb3d8bbwe -ErrorAction SilentlyContinue
        Update-ToolPath
    }
    if (!(Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        Write-Host 'Installing Microsoft WinGet for this user...'
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Install-PackageProvider -Name NuGet -MinimumVersion 2.8.5.201 -Scope CurrentUser -Force | Out-Null
        Install-Module -Name Microsoft.WinGet.Client -Repository PSGallery -Scope CurrentUser -Force
        Repair-WinGetPackageManager -Force -Latest
        Update-ToolPath
    }
    & winget.exe install --id $id --exact --source winget --silent --accept-package-agreements --accept-source-agreements --disable-interactivity
    if ($LASTEXITCODE -ne 0) { throw "WinGet could not install $id (code $LASTEXITCODE). Check the installer output and run start.bat again." }
    Update-ToolPath
}

function Test-Python311($exe) {
    return (Test-Path -LiteralPath $exe -PathType Leaf) -and
        (Test-Program $exe @('-c', 'import sys,venv; sys.exit(sys.version_info[:2] != (3,11) or sys.maxsize < 2**32)'))
}

function Find-Python311 {
    $choices = @("$env:LOCALAPPDATA\Programs\Python\Python311\python.exe",
                 "$env:ProgramFiles\Python311\python.exe")
    if (Test-Program 'py.exe' @('-3.11','-c','import sys')) {
        $found = & py.exe -3.11 -c 'import sys; print(sys.executable)' 2>$null
        if ($LASTEXITCODE -eq 0 -and $found) { $choices += $found }
    }
    $choices += @(Get-Command python.exe -All -ErrorAction SilentlyContinue |
        Where-Object { $_.Source -notlike '*\Microsoft\WindowsApps\*' } | Select-Object -ExpandProperty Source)
    foreach ($exe in $choices) { if (Test-Python311 $exe) { return $exe } }
}

function Test-Node {
    $versionCheck = "let [m,n]=process.versions.node.split('.').map(Number);process.exit((m===20&&n>=19)||(m===22&&n>=12)||m>=23?0:1)"
    return (Test-Program 'node.exe' @('-e', $versionCheck)) -and
        (Test-Program 'npm.cmd' @('--version'))
}

function Confirm-PythonPackages($file) {
    $requirements = @('-m','pip','install','--no-input','-r',$file)
    if (Test-Program $python ($requirements + @('--no-index','--dry-run'))) { return }
    if ($check) { throw "Missing packages from $file. Run start.bat to install them." }
    Write-Host "Installing packages from $file..."
    & $python @requirements --timeout 120 --retries 5
    if ($LASTEXITCODE -ne 0) { throw "Package installation failed for $file." }
}

function Test-Frontend {
    if (!(Test-Path -LiteralPath 'node_modules\vite\bin\vite.js')) { return $false }
    if (!(Test-Program 'npm.cmd' @('ls','--depth=0','--include=dev'))) { return $false }
    # Load native modules as well. node_modules copied from another OS can look complete.
    return Test-Program 'node.exe' @('--input-type=module','-e', "import 'vite'; import '@tailwindcss/vite'; import '@vitejs/plugin-react'; import 'playwright-core';")
}

function Get-ServiceState($url, $kind) {
    $client = New-Object Net.Sockets.TcpClient
    try {
        $client.Connect('127.0.0.1', ([uri]$url).Port)
    } catch { return 'free' }
    finally { $client.Dispose() }
    try {
        if ($kind -eq 'Backend') {
            $data = Invoke-RestMethod "$url/api/health" -TimeoutSec 3 -MaximumRedirection 0 -UseBasicParsing
            if ($data.status -eq 'ok' -and $data.version -and $null -ne $data.ffmpeg) {
                if (!$data.ffmpeg) { return 'missing-ffmpeg' }
                return 'ready'
            }
        } else {
            $page = Invoke-WebRequest "$url/" -TimeoutSec 3 -MaximumRedirection 0 -UseBasicParsing
            if ($page.Content -match '<title>Substone</title>' -and $page.Content -match '/src/main.tsx') { return 'ready' }
        }
    } catch { return 'busy' }
    return 'busy'
}

function Start-StudioService($kind, $url, $exe, $arguments, $folder) {
    $state = Get-ServiceState $url $kind
    if ($state -eq 'ready') { Write-Host "$kind already running at $url"; return }
    if ($state -eq 'missing-ffmpeg') { throw 'The running backend cannot find FFmpeg. Close that backend and run start.bat again.' }
    if ($state -ne 'free') { throw "$url is in use by another service or is not responding. No process was stopped." }
    Write-Host "Starting $kind at $url..."
    $child = Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $folder -NoNewWindow -PassThru
    $children.Add($child)
    $until = (Get-Date).AddSeconds(75)
    do {
        Start-Sleep -Milliseconds 400
        if ($child.HasExited) { throw "$kind exited (code $($child.ExitCode)). See the output above." }
        if ((Get-ServiceState $url $kind) -eq 'ready') { return }
    } while ((Get-Date) -lt $until)
    throw "$kind did not become ready at $url within 75 seconds."
}

$children = New-Object 'System.Collections.Generic.List[System.Diagnostics.Process]'
try {
    Write-Host 'Substone' -ForegroundColor Yellow
    if ($env:STUDIO_MODE -notin @('', '--check', '--setup-only', '--no-browser') -and $env:STUDIO_MODE) {
        throw 'Usage: start.bat [--check | --setup-only | --no-browser]'
    }
    if (![Environment]::Is64BitOperatingSystem) { throw 'Substone requires 64-bit Windows.' }
    Test-SetupFolder
    Write-Host '[1/5] Checking Python 3.11 and the Windows runtime...'
    if (!(Test-Path "$env:SystemRoot\System32\msvcp140.dll") -or !(Test-Path "$env:SystemRoot\System32\vcruntime140_1.dll")) {
        Install-WindowsTool 'Microsoft.VCRedist.2015+.x64'
    }
    if (!(Test-Python311 $python)) {
        if ($check) { throw 'Python environment missing or incompatible. Run start.bat to set it up.' }
        $base = Find-Python311
        if (!$base) {
            Install-WindowsTool 'Python.Python.3.11'
            $base = Find-Python311
        }
        if (!$base) { throw 'Could not locate 64-bit Python 3.11 after installation.' }
        Write-Host 'Preparing the local Python environment...'
        & $base -m venv (Join-Path $backend '.venv')
        if ($LASTEXITCODE -ne 0 -or !(Test-Python311 $python)) { throw 'Could not prepare backend\.venv.' }
    }
    Write-Host '[2/5] Checking Node.js and npm...'
    if (!(Test-Node)) {
        Install-WindowsTool 'OpenJS.NodeJS.LTS'
        if (!(Test-Node)) { throw 'A compatible Node.js LTS and npm were not found after installation.' }
    }

    Write-Host '[3/5] Checking backend packages, media tools and GPU support...'
    Push-Location -LiteralPath $backend
    try {
        if (!(Test-Program $python @('-m','pip','--version'))) {
            if ($check) { throw 'pip is missing.' }
            & $python -m ensurepip --upgrade
            if ($LASTEXITCODE -ne 0) { throw 'Could not install pip.' }
        }
        Confirm-PythonPackages 'requirements.txt'
        if ($check) {
            & $python -m app.download_models --check tiny
            if ($LASTEXITCODE -ne 0) { Write-Warning 'Automatic language detection unavailable. Run setup or select a language manually.' }
        } elseif (!(Test-Path -LiteralPath '.venv\.tiny-attempted') -or $env:STUDIO_MODE -eq '--setup-only') {
            & $python -m app.download_models tiny
            if ($LASTEXITCODE -ne 0) { Write-Warning 'Tiny could not be installed. Select a language manually or retry in Models.' }
            Set-Content -LiteralPath '.venv\.tiny-attempted' -Value 'yes' -Encoding ASCII
        }
        if (Get-Command nvidia-smi.exe -ErrorAction SilentlyContinue) {
            try { Confirm-PythonPackages 'requirements-gpu.txt' }
            catch { Write-Warning "$_ GPU acceleration is optional. CPU mode is available." }
        }
        $mediaCheck = "from app.config import get_settings; from app.services.ffmpeg import FFmpeg; import subprocess; s=get_settings(); f=FFmpeg(s.ffmpeg_path,s.ffprobe_path); f.require(); [subprocess.run([cmd,'-version'],check=True,timeout=15) for cmd in (f.ffmpeg,f.ffprobe)]"
        if (!(Test-Program $python @('-c',$mediaCheck))) {
            Install-WindowsTool 'Gyan.FFmpeg'
            if (!(Test-Program $python @('-c',$mediaCheck))) { throw 'FFmpeg or FFprobe failed. Check SS_FFMPEG_PATH and SS_FFPROBE_PATH in backend\.env.' }
        }
        $browserCheck = 'from app.services.renderer import browser_path; import sys; sys.exit(not browser_path())'
        if (!(Test-Program $python @('-c',$browserCheck))) {
            Install-WindowsTool 'Google.Chrome'
            if (!(Test-Program $python @('-c',$browserCheck))) { throw 'Chrome or Edge is required for animated exports.' }
        }
        & $python -m pip check
        if ($LASTEXITCODE -ne 0) { throw 'The Python packages above have incompatible or missing dependencies.' }
        & $python -c "import app.main, uvicorn, faster_whisper, ctranslate2, av, onnxruntime; from app.services.hardware import detect; hw=detect(); print('Acceleration:', hw.gpu.name if hw.cuda_usable and hw.gpu else 'CPU')"
        if ($LASTEXITCODE -ne 0) { throw 'The transcription engine could not load. Check the error above.' }
        $port = & $python -c 'from app.config import get_settings; print(get_settings().port)'
        if ($LASTEXITCODE -ne 0 -or $port -notmatch '^\d+$') { throw 'Invalid backend configuration.' }
        if (!$check) { Set-Content -LiteralPath '.venv\.installed' -Value 'ok' -Encoding ASCII }
    } finally { Pop-Location }

    Write-Host '[4/5] Checking interface and rendering packages...'
    if (!(Test-Frontend)) {
        if ($check) { throw 'Interface packages need installation. Run start.bat.' }
        & npm.cmd ci --include=dev --no-audit --no-fund
        if ($LASTEXITCODE -ne 0 -or !(Test-Frontend)) { throw 'Could not install or load the interface packages.' }
    }
    Write-Host '[5/5] All required components verified.' -ForegroundColor Green
    if ($check -or $env:STUDIO_MODE -eq '--setup-only') { exit 0 }

    $env:VITE_API_URL = "http://127.0.0.1:$port"
    $ui = 'http://127.0.0.1:5173'
    $updateFile = $null
    Remove-Item Env:STUDIO_UPDATE_ID -ErrorAction SilentlyContinue
    if (($root -eq (Join-Path $env:LOCALAPPDATA 'Substone\app')) -and
        (Test-Path -LiteralPath (Join-Path $root '.substone-npm')) -and
        (Get-ServiceState $ui 'Interface') -eq 'free') {
        $env:STUDIO_UPDATE_ID = [guid]::NewGuid().ToString('N')
        $updateFile = Join-Path (Split-Path $root -Parent) "update-$env:STUDIO_UPDATE_ID"
    }
    Start-StudioService 'Backend' $env:VITE_API_URL $python 'run.py' $backend
    Start-StudioService 'Interface' $ui (Get-Command node.exe).Source 'node_modules/vite/bin/vite.js' $root
    Write-Host "Substone is ready at $ui" -ForegroundColor Green
    if ($env:STUDIO_MODE -ne '--no-browser') {
        try { Start-Process "$ui/" } catch { Write-Warning "Open $ui in Chrome or Edge." }
    }
    if ($children.Count) {
        Write-Host 'Keep this window open. Press Ctrl+C to stop the services started here.'
        while ($true) {
            Start-Sleep -Seconds 1
            if ($updateFile -and $children.Count -eq 2 -and (Test-Path -LiteralPath $updateFile)) {
                $release = Get-Content -LiteralPath $updateFile -Raw
                Remove-Item -LiteralPath $updateFile
                if ($release -notmatch '^[0-9]{1,9}\.[0-9]{1,9}\.[0-9]{1,9}$') { throw 'Invalid update version.' }
                Write-Host "Restarting Substone for version $release..."
                Start-Process -FilePath (Get-Command node.exe).Source -WorkingDirectory (Split-Path $root -Parent) -ArgumentList @('app\installer\restart.cjs', "$PID", $release)
                break
            }
            foreach ($child in $children) {
                if ($child.HasExited) { throw "A service exited with code $($child.ExitCode)." }
            }
        }
    }
} catch {
    Write-Host "Substone could not start. $($_.Exception.Message)" -ForegroundColor Red
    exit 1
} finally {
    foreach ($child in $children) {
        # The Windows venv launcher starts a child Python interpreter.
        if (!$child.HasExited) { & taskkill.exe /PID $child.Id /T /F | Out-Null }
    }
}

