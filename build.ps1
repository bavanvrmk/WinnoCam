param([switch]$TestBuild)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$net = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$meta = "$env:WINDIR\System32\WinMetadata"
$version = '1.0.3650.58'
$sha = '911A472128C82AC8BAA0C486C23342CC9DD6E7DC50D754E676726642CA065C60'
$cache = ".build\WebView2-$version"
$out = if ($TestBuild) { '.build\test' } else { 'dist' }
New-Item -ItemType Directory -Force -Path .build,$out | Out-Null
if (!(Test-Path "$cache\lib\net462\Microsoft.Web.WebView2.WinForms.dll")) {
    $zip = "$cache.zip"
    if (!(Test-Path $zip)) {
        Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $zip
    }
    if ((Get-FileHash $zip).Hash -ne $sha) { throw 'Unexpected WebView2 SDK checksum.' }
    Expand-Archive $zip $cache -Force
}
$refs = @("$net\System.Runtime.dll", "$net\System.Runtime.WindowsRuntime.dll",
          "$meta\Windows.Devices.winmd", "$meta\Windows.Foundation.winmd",
          "System.Windows.Forms.dll", "System.Drawing.dll", "System.Web.Extensions.dll")
foreach ($lib in 'Core','WinForms') {
    $path = "$cache\lib\net462\Microsoft.Web.WebView2.$lib.dll"
    Copy-Item $path $out -Force
    $refs += $path
}
Copy-Item "$cache\runtimes\win-x64\native\WebView2Loader.dll" $out -Force
Copy-Item "$cache\LICENSE.txt" "$out\WebView2-LICENSE.txt"
Copy-Item "$cache\NOTICE.txt" "$out\WebView2-NOTICE.txt"
Copy-Item LICENSE "$out\LICENSE.txt"
$opts = @('/nologo','/optimize+','/platform:x64','/target:winexe','/codepage:65001',"/out:$out\WinnoCam.exe",'/win32manifest:src\app.manifest','/win32icon:src\app.ico')
$opts += $refs | ForEach-Object { "/reference:$_" }
$opts += Get-ChildItem ui -File | ForEach-Object { "/resource:$($_.FullName),$($_.Name)" }
if ($TestBuild) { $opts += '/define:TEST','tests\Smoke.cs' }
& "$net\csc.exe" @opts 'src\*.cs'
if ($LASTEXITCODE) { throw 'Build failed' }
if (!$TestBuild) {
    Copy-Item README.md $out
    Compress-Archive -Path "$out\*" -DestinationPath 'WinnoCam-windows-x64.zip' -Force
}
Write-Host "Built $out\WinnoCam.exe"
