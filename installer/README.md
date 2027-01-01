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

## Maintainers

Use the installer directory. The repository root is the private frontend package.

1. Set revision in cli.cjs to a reviewed full GitHub commit ID. Verify the codeload ZIP contents against that source before recording SHA-256 in digest. If GitHub changes the archive bytes, review again before updating the digest.
2. Run npm test on Windows. This downloads the archive, uses a test setup script and creates temporary shortcuts. Test real setup on a clean Windows machine before release.
3. Run npm pack --dry-run and check the file list. Verify name availability and run npm publish --access public only when ready.
4. For later releases bump the npm version and repeat the checks. Existing installs upgrade explicitly with npx substone@latest update.
