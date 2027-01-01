const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { install, download, shortcuts, managed, removeApp, launch } = require('./cli.cjs');
const restart = require('./restart.cjs');

test('restart only runs a fixed npm package and reopens after an update failure', async () => {
  const calls = [];
  const execute = (_, args) => { calls.push(args); return {status:calls.length === 1 ? 1 : 0}; };
  await assert.rejects(restart(1, '2.0.0 & echo', execute), /Invalid/);
  const child = require('node:child_process').spawnSync(process.execPath, ['-v']);
  await restart(child.pid, '1.10.0', execute);
  assert.deepEqual(calls[0].slice(-2), ['substone@1.10.0', 'update']);
  assert.deepEqual(calls[1].slice(-2), ['.\\app\\start.bat', '--no-browser']);
});

test('verified GitHub archive, Windows launcher, update rollback and uninstall', async t => {
  const temp = fs.realpathSync(os.tmpdir());
  const root = fs.mkdtempSync(path.join(temp, 'Substone test '));
  t.after(() => {
    if (path.dirname(root) === temp && !fs.lstatSync(root).isSymbolicLink())
      fs.rmSync(root, { recursive:true, maxRetries:3 });
  });
  const app = path.join(root,'app');
  const archive = await download();
  const fetchRelease = async () => archive;
  await assert.rejects(install(root, async () => Buffer.from('invalid')), /verification/);
  assert(!fs.existsSync(app));
  const setup = (folder, args) => {
    assert.equal(folder,app);
    assert.deepEqual(args,['--setup-only']);
    assert.match(fs.readFileSync(path.join(app,'backend/.env'),'utf8'),/SS_DATA_DIR=..\/..\/workspace\/data/);
    // Exercise the Windows command invocation without installing system software.
    fs.writeFileSync(path.join(app,'start.bat'),'@echo %1>invoked.txt\r\n');
    launch(folder,args);
    assert.equal(fs.readFileSync(path.join(app,'invoked.txt'),'utf8').trim(),'--setup-only');
  };
  await install(root,fetchRelease,setup);
  assert(managed(app));
  const folders = ['Desktop','Programs'].map(name=>path.join(root,name));
  for (const folder of folders) fs.mkdirSync(folder);
  shortcuts(app,false,folders);
  for (const folder of folders) {
    const link = fs.readFileSync(path.join(folder,'Substone.lnk'));
    assert(link.includes(Buffer.from('substone.ico','utf16le')));
  }
  fs.mkdirSync(path.join(root,'workspace'));
  const data = path.join(root,'workspace','saved.txt');
  fs.writeFileSync(data,'original');
  await assert.rejects(install(root,fetchRelease,()=>{throw Error('setup failed')}),/setup failed/);
  assert(fs.existsSync(path.join(app,'invoked.txt')));
  await install(root,fetchRelease,setup);
  shortcuts(app,true,folders);
  for (const folder of folders) assert(!fs.existsSync(path.join(folder,'Substone.lnk')));
  assert.throws(()=>removeApp(root,'workspace'),/unmanaged/);
  removeApp(root,'app');
  assert.equal(fs.readFileSync(data,'utf8'),'original');
  fs.mkdirSync(app);
  await assert.rejects(install(root,fetchRelease,setup),/Existing folder/);
});
