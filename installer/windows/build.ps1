param(
    [switch]$CheckOnly,
    [switch]$Unsigned,
    [string]$Thumbprint,
    [string]$TimestampUrl
)

$ErrorActionPreference = 'Stop'
if (($CheckOnly -and $Unsigned) -or (($CheckOnly -or $Unsigned) -and ($Thumbprint -or $TimestampUrl))) {
    throw 'Choose one build mode: -CheckOnly, -Unsigned, or signed with certificate and timestamp.'
}
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
$out = Join-Path $root 'dist\windows'
$work = Join-Path $out ([guid]::NewGuid().ToString('N'))
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'

function Sign-ReleaseFile([string]$file) {
    if ($CheckOnly -or $Unsigned) { return }
    & signtool.exe sign /sha1 $Thumbprint /fd SHA256 /tr $TimestampUrl /td SHA256 $file
    if ($LASTEXITCODE) { throw "Signing failed for $file" }
    & signtool.exe verify /pa /all /tw $file
    if ($LASTEXITCODE) { throw "Signature verification failed for $file" }
    $signature = Get-AuthenticodeSignature -LiteralPath $file
    if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate -or
        $signature.SignerCertificate.Thumbprint -ne $Thumbprint -or
        $signature.SignerCertificate.Subject -eq $signature.SignerCertificate.Issuer) {
        throw "Missing trusted, timestamped publisher signature on $file"
    }
}

Push-Location -LiteralPath $root
try {
    if (!$CheckOnly -and !$Unsigned) {
        if ($Thumbprint -notmatch '^[a-fA-F0-9]{40}$' -or $TimestampUrl -notmatch '^https?://') {
            throw 'Supply a trusted code-signing certificate thumbprint and timestamp URL. Use -CheckOnly to validate without signing.'
        }
        $changes = git status --porcelain
        if ($LASTEXITCODE -or $changes) { throw 'Build releases from a clean reviewed commit.' }
        Get-Command signtool.exe -ErrorAction Stop | Out-Null
    }
    New-Item -ItemType Directory -Path $work -Force | Out-Null
    $name = if ($Unsigned) { 'Substone-Setup-UNSIGNED.exe' } else { 'Substone-Setup.exe' }
    $exe = Join-Path $work $name
    & $compiler /nologo /platform:x64 /target:exe /win32icon:installer\substone.ico "/out:$exe" "$PSScriptRoot\Launcher.cs"
    if ($LASTEXITCODE) { throw 'Installer compilation failed.' }
    if ($CheckOnly) {
        Write-Host 'Online installer compiled. No executable published.'
        return
    }
    Sign-ReleaseFile $exe
    if ($Unsigned) { Write-Warning 'Unsigned preview. Windows may block startup. Keep security protections enabled.' }
    $destination = Join-Path $out $name
    Copy-Item -LiteralPath $exe -Destination $destination -Force
    $checksum = Get-FileHash -LiteralPath $destination -Algorithm SHA256
    Set-Content -LiteralPath "$destination.sha256" -Encoding ASCII -Value ($checksum.Hash + '  ' + $name)
    $checksum
} finally {
    Pop-Location
    if (Test-Path -LiteralPath $work) {
        $actual = (Resolve-Path -LiteralPath $work).Path
        if ((Split-Path $actual -Parent) -eq $out -and (Split-Path $actual -Leaf) -match '^[a-f0-9]{32}$') {
            Remove-Item -LiteralPath $actual -Recurse -Force
        }
    }
}
