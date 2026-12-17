$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
.\build.ps1 -TestBuild
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion'
if (Get-ChildItem .build\portable-test -Filter *.dll) { throw 'Test folder contains loose DLLs' }
$process = Start-Process .build\portable-test\WinnoCam.exe -WindowStyle Hidden -PassThru
if (!$process.WaitForExit(45000)) {
    $process.Kill()
    throw 'Smoke test timed out'
}
Get-Content .build\portable-test\smoke.log
if ($process.ExitCode -ne 0) { throw 'Smoke test failed' }
