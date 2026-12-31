"""Exercise Windows startup without installing or uninstalling machine software."""
import os
import subprocess
import sys
from pathlib import Path

import pytest


pytestmark = pytest.mark.skipif(sys.platform != "win32", reason="Windows launcher")
ROOT = Path(__file__).resolve().parents[2]


def test_missing_python_bootstrap(tmp_path):
    # Simulate WinGet making the current interpreter available, then really
    # create and check a fresh Python environment in a path containing spaces.
    folder = tmp_path / "Substone (new PC)"
    (folder / "backend").mkdir(parents=True)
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
            ["cmd.exe", "/d", "/c", "start.bat", "--setup-only"], cwd=folder,
            env={**os.environ, "TEST_PYTHON": sys._base_executable},
            timeout=90, capture_output=True, text=True,
        )

    first = run()
    assert first.returncode == 0, first.stdout + first.stderr
    assert "Requested Python 3.11" in first.stdout and "Python verified" in first.stdout
    again = run()
    assert again.returncode == 0, again.stdout + again.stderr
    assert "Requested Python 3.11" not in again.stdout and "Python verified" in again.stdout
