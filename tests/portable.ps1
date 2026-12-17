param([string]$Executable = "$PSScriptRoot\..\dist\WinnoCam.exe")
$ErrorActionPreference = 'Stop'
$folder = Join-Path ([IO.Path]::GetTempPath()) ("WinnoCam check " + [Guid]::NewGuid().ToString('N'))
$copy = Join-Path $folder 'WinnoCam.exe'
New-Item -ItemType Directory -Path $folder | Out-Null
try {
    Copy-Item -LiteralPath $Executable -Destination $copy
    foreach ($launch in 1,2) {
        $process = Start-Process -FilePath $copy -WorkingDirectory $folder -ArgumentList '--check' -WindowStyle Hidden -PassThru
        if (!$process.WaitForExit(30000)) {
            $process.Kill()
            $process.WaitForExit()
            throw 'Portable startup timed out'
        }
        if ($process.ExitCode -ne 0) { throw "Startup check $launch failed" }
        if (@(Get-ChildItem -LiteralPath $folder -Force).Count -ne 1) {
            throw 'The application wrote additional files beside the EXE'
        }
    }
    Write-Host 'PASS - Two standalone launches without adjacent DLLs'
} finally {
    if (Test-Path -LiteralPath $copy) { Remove-Item -LiteralPath $copy }
    if (!(Get-ChildItem -LiteralPath $folder -Force)) { Remove-Item -LiteralPath $folder }
}
