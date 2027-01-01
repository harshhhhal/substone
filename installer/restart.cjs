'use strict';
// Loaded from app/ but launched in its parent so Windows can replace app/.
const { spawnSync } = require('node:child_process');
const { setTimeout: wait } = require('node:timers/promises');
const path = require('node:path');

function running(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { if (error.code === 'ESRCH') return false; throw error; }
}

async function restart(pid, version, execute = spawnSync) {
  if (!Number.isSafeInteger(pid) || pid <= 0 || !/^\d{1,9}\.\d{1,9}\.\d{1,9}$/.test(version))
    throw Error('Invalid launcher or version.');
  console.log('Substone | Updating to ' + version);
  const deadline = Date.now() + 45000;
  while (running(pid)) {
    if (Date.now() > deadline) throw Error('Substone did not close. Restart it before trying again.');
    await wait(250);
  }
  // Let the batch shell release its working directory after PowerShell exits.
  await wait(1000);
  const cmd = path.join(process.env.SystemRoot, 'System32', 'cmd.exe');
  const run = args => execute(cmd, ['/d', '/c', ...args], { stdio: 'inherit' });
  const result = run(['npx.cmd', '--yes', '--registry=https://registry.npmjs.org/', 'substone@' + version, 'update']);
  if (result.status !== 0) console.error('Update failed. Trying to reopen your existing installation.');
  if (run(['.\\app\\start.bat', '--no-browser']).status !== 0)
    throw Error('Could not restart Substone. Close this window and try the Desktop shortcut.');
}

module.exports = restart;
if (require.main === module) restart(Number(process.argv[2]), process.argv[3]).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
