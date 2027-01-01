# Substone for Windows 11

Requires 64-bit Windows 11, current Node.js LTS with npm, and internet for setup. After publication run

    npx substone@latest

The first run downloads a pinned GitHub release snapshot, checks SHA-256 and runs Windows setup. Setup can install missing tools using Windows Package Manager, accept package agreements and request administrator approval. Models download on first use. Keep the terminal open while editing.

Use the Desktop or Start menu shortcut for subsequent launches. Close Substone before updating or uninstalling.

| Command | Action |
| --- | --- |
| npx substone@latest install | Set up or restore shortcuts without opening the editor |
| npx substone@latest doctor | Check installed components |
| npx substone@latest doctor --fix | Run dependency setup again |
| npx substone@latest update | Apply the latest installer package’s pinned revision |
| npx substone@latest uninstall | Confirm removal of the managed app and shortcuts |

The app folder under %LOCALAPPDATA%\Substone\app is replaceable. Save personal files elsewhere. The sibling workspace folder holds backend data, models and exports. Uninstall keeps that folder, browser storage and shared tools. Existing ZIP installations stay separate. If installed globally, remove the CLI separately with npm uninstall -g substone.

## Updates in Settings

In 1.1.0 or later, finish queued exports and transcriptions, save your work and choose **Settings → Check for updates**. If a newer stable version exists, the Windows launcher installs it and restarts automatically. Leave the tab open. Git and ZIP users get a version check and manual instructions so local edits stay intact.

On 1.0.0, close Substone and run `npx substone@latest update` once to get the button.

## Maintainers

Use the installer directory. The repository root is the private frontend package.

1. Set VERSION in backend/app/services/updates.py to the upcoming stable npm version, then commit and push the app source. Set revision in cli.cjs to that reviewed full GitHub commit ID. Verify the codeload ZIP contents against that source before recording SHA-256 in digest. If GitHub changes the archive bytes, review again before updating the digest.
2. Run npm test on Windows. This downloads the archive, uses a test setup script and creates temporary shortcuts. Test real setup on a clean Windows machine before release.
3. Run npm pack --dry-run and check the file list. Verify name availability and run npm publish --access public only when ready.
4. Keep installer/package.json at the same version as the app release before publishing. Repeat these checks for every new release.

## Standalone Windows installer

The EXE installs Node.js LTS through WinGet if needed. It calls the official npm registry for `substone@latest update` on every run, then opens the managed installation. The npm package still pins and verifies a specific GitHub snapshot. Publishing a new npm release updates what the same EXE downloads. A Git push alone does not release an app update.

Build from the repository root on Windows with the .NET Framework compiler.

```powershell
.\installer\windows\build.ps1 -CheckOnly
.\installer\windows\build.ps1 -Unsigned
.\dist\windows\Substone-Setup-UNSIGNED.exe --check
```

The last command uses an existing Node.js installation to run the published CLI’s version check. It may populate the npm cache. It does not install Substone. The unsigned preview may be blocked by Windows. Keep protections enabled.

For signed builds use a clean reviewed commit, Windows SDK SignTool, a trusted code-signing certificate in the current user’s Personal store and the timestamp URL from its provider.

```powershell
.\installer\windows\build.ps1 -Thumbprint $publisherThumbprint -TimestampUrl $providerTimestampUrl
```

Test the download on a clean Windows 11 machine with Smart App Control on. Verify any signatures, check first setup, shortcuts, updates, transcription and export. If a component is blocked, investigate before release.

The public release tagged `windows-installer` uses `Substone-Setup.exe` and `Substone-Setup.exe.sha256`. The preview workflow keeps the unsigned suffix on local builds but removes it for the download and writes a matching checksum. Keep the unsigned warning on the release and website until a signed build has been verified. Replace the assets only when changing the installer itself.
