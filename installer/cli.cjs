#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { createInterface } = require('node:readline/promises');
const { version } = require('./package.json');

const revision = '31aae933d49da5daf37c398a73995eac2ff95ad6';
const digest = '4f7dd8139916fc190020b1021359a838323080c5283bd63f9488a9739a26aaf8';
const url = 'https://codeload.github.com/harshhhhal/substone/zip/' + revision;
const marker = '.substone-npm';
const system = name => path.join(process.env.SystemRoot, 'System32', name);

function run(file, args, cwd, env = process.env) {
  const result = spawnSync(file, args, { cwd, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(path.basename(file) + ' failed. Check the message above.');
}

function launch(app, mode) {
  // Keep paths out of the shell command, including usernames with spaces.
  run(system('cmd.exe'), ['/d', '/c', '.\\start.bat', ...mode], app);
}

async function download() {
  console.log('Downloading Substone from GitHub...');
  const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw Error('GitHub returned HTTP ' + response.status);
  return Buffer.from(await response.arrayBuffer());
}

function managed(folder) {
  return fs.existsSync(folder) && !fs.lstatSync(folder).isSymbolicLink()
    && fs.existsSync(path.join(folder, marker))
    && /^[a-f0-9]{40}$/.test(fs.readFileSync(path.join(folder, marker), 'utf8'));
}

function removeApp(root, name) {
  const target = path.resolve(root, name);
  if (path.dirname(target) !== root || !['app', 'previous'].includes(name) || !managed(target))
    throw Error('Refusing to remove an unmanaged folder.');
  fs.rmSync(target, { recursive: true, maxRetries: 3 });
}

async function install(root, getArchive = download, setup = launch) {
  const app = path.join(root, 'app');
  const previous = path.join(root, 'previous');
  if (fs.existsSync(previous)) throw Error('Check the interrupted installation at ' + previous);
  if (fs.existsSync(app) && !managed(app)) throw Error('Existing folder is not an npm installation: ' + app);
  const bytes = await getArchive();
  if (createHash('sha256').update(bytes).digest('hex') !== digest)
    throw Error('Download verification failed. Your current installation was left untouched.');
  const stage = fs.mkdtempSync(path.join(root, 'stage-'));
  try {
    fs.writeFileSync(path.join(stage, 'source.zip'), bytes);
    run(system('tar.exe'), ['-xf', 'source.zip'], stage);
    const source = path.join(stage, 'substone-' + revision);
    for (const file of ['start.bat', 'package-lock.json', 'backend/run.py'])
      fs.accessSync(path.join(source, file));
    // Backend resolves relative paths from app/backend. Keep data across releases.
    const settings = ['data','exports','models','logs','temp'].map(
      key => 'SS_' + key.toUpperCase() + '_DIR=../../workspace/' + key);
    fs.writeFileSync(path.join(source, 'backend/.env'), settings.join('\n'));
    fs.writeFileSync(path.join(source, marker), revision);
    let placed = false;
    if (managed(app)) fs.renameSync(app, previous);
    try {
      fs.renameSync(source, app);
      placed = true;
      setup(app, ['--setup-only']);
    } catch (error) {
      if (placed && managed(app)) removeApp(root, 'app');
      if (managed(previous)) fs.renameSync(previous, app);
      throw error;
    }
    if (managed(previous)) removeApp(root, 'previous');
  } finally {
    if (path.dirname(stage) === root && !fs.lstatSync(stage).isSymbolicLink())
      fs.rmSync(stage, { recursive: true, maxRetries: 3 });
  }
}

function shortcuts(app, remove, folders) {
  if (!remove) fs.copyFileSync(path.join(__dirname,'substone.ico'), path.join(app,'substone.ico'));
  const script = `
    $ErrorActionPreference = 'Stop'
    $shell = New-Object -ComObject WScript.Shell
    $target = Join-Path $env:SUBSTONE_APP 'start.bat'
    $folders = if ($env:SUBSTONE_LINK_TEST) { $env:SUBSTONE_LINK_TEST | ConvertFrom-Json }
      else { [Environment]::GetFolderPath('DesktopDirectory'), [Environment]::GetFolderPath('Programs') }
    foreach ($folder in $folders) {
      if (!$folder) { continue }
      $file = Join-Path $folder 'Substone.lnk'
      $link = $shell.CreateShortcut($file)
      if ((Test-Path -LiteralPath $file) -and $link.TargetPath -ne $target) {
        Write-Warning "Keeping existing shortcut $file"
        continue
      }
      if ($env:SUBSTONE_REMOVE -eq 'yes') {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
      } else {
        $link.TargetPath = $target
        $link.IconLocation = (Join-Path $env:SUBSTONE_APP 'substone.ico') + ',0'
        $link.WorkingDirectory = $env:SUBSTONE_APP
        $link.Description = 'Open Substone'
        $link.Save()
      }
    }`;
  run(system('WindowsPowerShell/v1.0/powershell.exe'), ['-NoProfile','-NonInteractive','-Command',script],
    path.dirname(app), { ...process.env, SUBSTONE_APP:app, SUBSTONE_REMOVE: remove ? 'yes' : 'no',
      SUBSTONE_LINK_TEST: folders ? JSON.stringify(folders) : '' });
}

async function main(args) {
  const [action = 'start', flag] = args;
  if (action === '--version') return console.log(version);
  if (['--help','-h','help'].includes(action)) return console.log(
    'Substone ' + version + ' | Windows 11\n' +
    '  substone              Install if needed and open the editor\n' +
    '  substone install      Set up without opening the editor\n' +
    '  substone doctor       Check installed components\n' +
    '  substone doctor --fix Run dependency setup again\n' +
    '  npx substone@latest update   Install the release bundled with the latest CLI\n' +
    '  substone uninstall    Remove app and shortcuts, keeping workspace files');
  if (!['start','install','update','doctor','uninstall'].includes(action) ||
      args.length > 2 || (flag && !(action === 'doctor' && flag === '--fix')))
    throw Error('Unknown command. Run substone --help.');
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA)
    throw Error('Substone requires Windows 11.');
  const root = path.resolve(process.env.LOCALAPPDATA, 'Substone');
  const app = path.join(root, 'app');
  console.log('Substone  ' + version + '  |  ' + root);
  if (fs.existsSync(root) && fs.lstatSync(root).isSymbolicLink()) throw Error('Unexpected linked install folder.');
  const installed = managed(app);
  if (!installed && ['doctor','uninstall'].includes(action)) throw Error('No managed installation found.');
  if (action === 'doctor') return launch(app, [flag ? '--setup-only' : '--check']);
  if (action === 'uninstall') {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const answer = await prompt.question('Close Substone. Remove ' + app + ' and its shortcuts? [y/N] ');
      if (!/^y(es)?$/i.test(answer.trim())) return console.log('Cancelled.');
    } finally { prompt.close(); }
    shortcuts(app, true);
    removeApp(root, 'app');
    console.log('Removed Substone. Workspace retained at ' + path.join(root,'workspace'));
    return;
  }
  const current = installed && fs.readFileSync(path.join(app, marker),'utf8') === revision;
  if (!installed || (action === 'update' && !current)) {
    fs.mkdirSync(root,{ recursive:true });
    console.log('Setup may install missing Windows components and request approval.');
    await install(root);
  } else if (action === 'install') launch(app, ['--setup-only']);
  else if (action === 'update') console.log('Already on the release for this installer.');
  if (!installed || action !== 'start') {
    try { shortcuts(app, false); }
    catch { console.warn('Could not create shortcuts. Open ' + path.join(app,'start.bat')); }
  }
  if (action === 'start') launch(app, []);
  else console.log('Ready. Open Substone from the Start menu or run ' + path.join(app,'start.bat'));
}

module.exports = { install, download, shortcuts, managed, removeApp, revision, launch };
if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error('Substone: ' + error.message);
  process.exitCode = 1;
});
