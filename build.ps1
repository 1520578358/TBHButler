# 从原版 TBH助手.exe 生成游戏内脚本，并打包成 dist\TBH助手精简版.exe
# 用法：.\build.ps1 -SourceExe "D:\TBHHelper\TBH助手.exe"
param(
    [Parameter(Mandatory = $true)][string]$SourceExe,
    [string]$Python = 'python'
)
$ErrorActionPreference = 'Stop'
$SourceExe = (Resolve-Path -LiteralPath $SourceExe).Path
Push-Location $PSScriptRoot
try {
    if (-not (Test-Path '.venv')) { & $Python -m venv .venv; if ($LASTEXITCODE) { throw '创建 Python 环境失败' } }
    $py = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
    & $py -m pip install -q -r requirements.txt
    if ($LASTEXITCODE) { throw '安装依赖失败' }
    & $py build_lite_js.py $SourceExe
    if ($LASTEXITCODE) { throw '生成游戏内脚本失败（原版 exe 可能不是 v1.4.3）' }
    & $py -m PyInstaller --noconfirm --onefile --windowed --log-level WARN --name 'TBH助手精简版' --icon app.ico `
        --add-data 'tbh_lite.js;.' --add-data 'items_lite.json;.' --add-data 'market_lite.json;.' --add-data 'app.ico;.' tbh_lite.py
    if ($LASTEXITCODE) { throw '打包失败' }
    Write-Host '完成：dist\TBH助手精简版.exe'
} finally { Pop-Location }
