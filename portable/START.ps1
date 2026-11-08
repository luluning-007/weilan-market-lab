$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot/..
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Please install Node.js 22.13+ first.' }
if (-not (Test-Path .venv/Scripts/python.exe)) { python -m venv .venv; if ($LASTEXITCODE) { throw 'Python 3.10+ required.' } }
& .venv/Scripts/python.exe -c 'import akshare' 2>$null
if ($LASTEXITCODE) { & .venv/Scripts/python.exe -m pip install -r portable/requirements.txt; if ($LASTEXITCODE) { throw 'Python dependency installation failed.' } }
if (-not (Test-Path portable-dist/index.html)) {
 if (-not (Test-Path node_modules/vite)) { npm.cmd ci; if ($LASTEXITCODE) { throw 'Node dependency installation failed.' } }
 node portable/build.mjs; if ($LASTEXITCODE) { throw 'Build failed.' }
}
Start-Process 'http://127.0.0.1:8787'
node --experimental-sqlite portable/server.mjs
