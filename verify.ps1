# Rebuild the application. -Full also performs both independent hardware runs.
[CmdletBinding()]
param(
    [switch]$Full,
    [switch]$Browser,
    [switch]$Movie,
    [string]$Python='python',
    [string]$Yosys='yowasp-yosys',
    [int]$Workers=[Math]::Min(6,[Math]::Max(1,[int]([Environment]::ProcessorCount / 3)))
)
$ErrorActionPreference='Stop'
function Invoke-Checked {
    param([string]$Command,[string[]]$Options,[string]$Save)
    if ($Save) {
        & $Command @Options | Tee-Object -Variable result
        if ($LASTEXITCODE) {throw "$Command $Options failed ($LASTEXITCODE)"}
        $result | Set-Content -LiteralPath $Save -Encoding utf8
    } else {
        & $Command @Options
        if ($LASTEXITCODE) {throw "$Command $Options failed ($LASTEXITCODE)"}
    }
}
Push-Location -LiteralPath $PSScriptRoot
try {
    foreach ($d in @('build','results')) {
        if (!(Test-Path -LiteralPath $d)) {New-Item -ItemType Directory -Path $d | Out-Null}
    }
    if (!(Test-Path -LiteralPath 'node_modules/esbuild')) {Invoke-Checked npm.cmd @('ci','--no-fund','--no-audit')}
    Invoke-Checked $Python @('toolchain/seed.py')
    foreach($file in @('toolchain/bootstrap.mjs','rom/art.mjs','rom/assemble.mjs','rom/solve.mjs','tests/nest.mjs')){
        Invoke-Checked node @($file)
    }
    if($Full){
        Invoke-Checked $Yosys @('-q','-l','results/yosys.log','-s','rtl/verify.ys')
        Invoke-Checked node @('toolchain/netlist.mjs')
        Invoke-Checked node @('toolchain/formal.mjs')
        foreach($name in @('edge','negative')){
            Invoke-Checked $Yosys @('-q','-l',"results/$name.log",'-s',"build/$name.ys")
        }
        Invoke-Checked node @('toolchain/trace.mjs')
        $include=& $Python -c "import pathlib,yowasp_yosys;print(pathlib.Path(yowasp_yosys.__file__).parent/'share/include/backends/cxxrtl/runtime')"
        if ($LASTEXITCODE -or !(Test-Path -LiteralPath $include)) {throw 'CXXRTL runtime missing'}
        $flags=@('-std=c++17','-O3','-DNDEBUG','rtl/compare.cpp')
        Invoke-Checked g++ ($flags+@("-I$include",'-o','build/rtl.exe'))
        Invoke-Checked g++ ($flags+@('-DBOOLEAN','-o','build/net.exe'))
        foreach($task in @('seed','boot','game')) {
            Invoke-Checked './build/rtl.exe' @($task) "results/rtl-$task.log"
        }
        foreach($task in @('seed','boot','first')) {
            Invoke-Checked './build/net.exe' @($task) "results/net-$task.log"
        }
        & './tests/verify-games.ps1' -Workers $Workers
        Invoke-Checked node @('toolchain/evidence.mjs')
    } elseif (!(Test-Path -LiteralPath 'build/nodes.bin')) {
        throw 'Use -Full to create the netlist from a fresh checkout.'
    }
    Invoke-Checked npm.cmd @('test') 'results/node-tests.log'
    Invoke-Checked node @('build.mjs')
    if ($Browser){Invoke-Checked $Python @('tests/view.py','--nest','--test') 'results/browser.log'}
    if ($Movie){
        Invoke-Checked node @('tests/pack-film.mjs')
        Invoke-Checked $Python @('tests/movie.py','--render')
    }
} finally {Pop-Location}

