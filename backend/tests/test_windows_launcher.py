"""Exercise Windows startup without installing or uninstalling machine software."""
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest


pytestmark = pytest.mark.skipif(sys.platform != "win32", reason="Windows launcher")
ROOT = Path(__file__).resolve().parents[2]


def test_online_installer_installs_updates_and_launches_in_isolation(tmp_path):
    compiler = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    node = shutil.which("node.exe")
    if not compiler.exists() or not node:
        pytest.skip("Requires .NET Framework compiler and Node")
    # Compile the normal flow with a private app directory and a stand-in npm client.
    work = tmp_path / "Test installer"
    work.mkdir()
    source = (ROOT / "installer/windows/Launcher.cs").read_text(encoding="ascii")
    source = source.replace("Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)",
                            "AppDomain.CurrentDomain.BaseDirectory")
    source = source.replace("var node = FindNode();", 'var node = Environment.GetEnvironmentVariable("TEST_NODE");')
    source = source.replace(r'Path.Combine(node, @"node_modules\npm\bin\npx-cli.js")',
                            'Path.Combine(Local, "mock.cjs")')
    assert "Environment.SpecialFolder.LocalApplicationData" not in source
    assert 'var npx = Path.Combine(Local, "mock.cjs")' in source
    assert 'var node = Environment.GetEnvironmentVariable("TEST_NODE")' in source
    (work / "Launcher.cs").write_text(source, encoding="ascii")
    (work / "mock.cjs").write_text(r"""
const fs = require('node:fs'), path = require('node:path');
const app = path.join(__dirname,'Substone','app');
const args = process.argv.slice(2);
if (args.join(' ') !== '--yes --prefer-online --registry=https://registry.npmjs.org/ substone@latest update') process.exit(2);
if (process.env.TEST_FAIL) process.exit(3);
fs.mkdirSync(app,{recursive:true});
fs.writeFileSync(path.join(app,'.substone-npm'),'test');
fs.writeFileSync(path.join(app,'start.bat'),'@echo launched>>launches.txt\r\n');
""", encoding="ascii")
    subprocess.run([compiler, "/nologo", "/out:Setup.exe", "Launcher.cs"], check=True, cwd=work)
    env = {**os.environ, "TEST_NODE": str(Path(node).parent)}
    def install(**extra):
        return subprocess.run([work / "Setup.exe"], cwd=tmp_path, input="\n", text=True,
                              capture_output=True, env={**env, **extra}, timeout=15)
    for _ in range(2):
        result = install()
        assert result.returncode == 0, result.stdout + result.stderr
    assert install(TEST_FAIL="1").returncode != 0
    assert (work / "Substone/app/launches.txt").read_text().splitlines() == ["launched", "launched"]


def test_missing_python_bootstrap(tmp_path):
    # Simulate WinGet making the current interpreter available, then really
    # create and check a fresh Python environment in a path containing spaces.
    folder = tmp_path / "Substone (new PC)"
    (folder / "backend").mkdir(parents=True)
    (folder / "src").mkdir()
    for file in ("backend/run.py", "backend/requirements.txt", "package.json", "package-lock.json", "index.html", "src/main.tsx"):
        (folder / file).touch()
    script = (ROOT / "start.bat").read_text(encoding="ascii")
    injection = r"""
function Find-Python311 {
    if ($script:installed) { return $env:TEST_PYTHON }
}
function Install-WindowsTool($id) {
    if ($id -eq 'Microsoft.VCRedist.2015+.x64') { return }
    if ($id -ne 'Python.Python.3.11') { throw "Unexpected package $id" }
    $script:installed = $true
    Write-Host 'Requested Python 3.11'
}
"""
    before, rest = script.split("$children = New-Object", 1)
    first_step = rest.split("    Write-Host '[2/5]", 1)[0]
    test_script = before + injection + "$children = New-Object" + first_step + """
    if (!(Test-Python311 $python)) { throw 'Invalid Python environment' }
    Write-Host 'Python verified'
} catch { Write-Host $_; exit 1 }
"""
    launcher = folder / "start.bat"
    launcher.write_text(test_script, encoding="ascii")

    def run():
        return subprocess.run(
            ["cmd.exe", "/d", "/c", ".\\start.bat", "--setup-only"], cwd=folder,
            env={**os.environ, "TEST_PYTHON": sys._base_executable},
            timeout=90, capture_output=True, text=True,
        )

    first = run()
    assert first.returncode == 0, first.stdout + first.stderr
    assert "Requested Python 3.11" in first.stdout and "Python verified" in first.stdout
    again = run()
    assert again.returncode == 0, again.stdout + again.stderr
    assert "Requested Python 3.11" not in again.stdout and "Python verified" in again.stdout


def test_incomplete_zip_stops_before_installing(tmp_path):
    launcher = tmp_path / "start.bat"
    launcher.write_bytes((ROOT / "start.bat").read_bytes())
    result = subprocess.run(
        ["cmd.exe", "/d", "/c", ".\\start.bat", "--setup-only"], cwd=tmp_path,
        timeout=20, capture_output=True, text=True,
    )
    assert result.returncode != 0
    assert "Extract All" in result.stdout and "START HERE.txt" in result.stdout
    assert "[1/5]" not in result.stdout
