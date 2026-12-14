param([int]$Workers = [Math]::Min(6,[Math]::Max(1,[int]([Environment]::ProcessorCount / 3))))
$ErrorActionPreference='Stop'
$project = (Resolve-Path -LiteralPath "$PSScriptRoot/..").Path
if ($Workers -lt 1 -or $Workers -gt 6) { throw 'Choose 1-6 workers' }
$jobs = @()
function Confirm-Step {
    param($Record)
    $Record.process.WaitForExit()
    $out = Get-Content -Raw -LiteralPath $Record.log
    if ($Record.process.ExitCode -ne 0 -or $out -notmatch 'PASS game') { throw "netlist replay failed in stage $($Record.id)" }
    Write-Output $out.Trim()
}
foreach($i in @(5,6,4,2,3,1)){
    if ($jobs.Count -ge $Workers) {
        while(-not ($jobs | Where-Object {$_.process.HasExited})){Start-Sleep 1}
        foreach ($entry in $jobs) {if($entry.process.HasExited -and !$entry.done){Confirm-Step $entry; $entry.done=$true}}
        $jobs = @($jobs | Where-Object {!$_.done})
    }
    $log=Join-Path $project "results/net-stage$i.log"
    $err=Join-Path $project "build/net-stage$i.stderr"
    $p=Start-Process -FilePath "$project/build/net.exe" -ArgumentList 'game',$i -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError $err -PassThru
    $p.PriorityClass='BelowNormal'
    $jobs += [pscustomobject]@{id=$i;process=$p;log=$log;done=$false}
}
foreach ($entry in $jobs) {Confirm-Step $entry}
