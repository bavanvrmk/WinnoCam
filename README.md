# WinnoCam

**Pick a color from your desktop, an image, or an object in front of you.** WinnoCam fills the screen with the color and copies its value as HEX, RGB, or OKLCH.

Made with ❤️ by [bavanvrmk](https://github.com/bavanvrmk)<br>
Based on [nocamera](https://github.com/os6/nocamera) by [Cody Collier](https://x.com/codycollier)

[Download WinnoCam.exe for Windows x64](https://github.com/bavanvrmk/WinnoCam/releases/latest/download/WinnoCam.exe) · [Release notes](https://github.com/bavanvrmk/WinnoCam/releases/latest) · [Report an issue](https://github.com/bavanvrmk/WinnoCam/issues)

![WinnoCam showing the webcam, screen and image options on a PC without a light sensor](https://raw.githubusercontent.com/bavanvrmk/WinnoCam/main/docs/start.png)

WinnoCam opens full screen on the primary display with the camera off. It can use a compatible Windows light sensor for objects. If your PC has no sensor, you can still sample pixels, match an object by eye, or explicitly turn on the webcam.

## Run

1. Download [**WinnoCam.exe**](https://github.com/bavanvrmk/WinnoCam/releases/latest/download/WinnoCam.exe) and open it. The app ships as one file with all three SDK libraries embedded.
2. Press **P** to try the desktop picker. Click a pixel to copy its color.

The portable build is unsigned. It runs as a regular user on Windows 10/11 x64 with .NET Framework 4.8 and the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).

You can move the EXE by itself, including to a USB drive. WinnoCam loads the two managed WebView2 libraries from memory and automatically caches the native loader under `%LOCALAPPDATA%\WinnoCam\Loader`. It verifies the loader against the embedded copy on startup. The EXE’s folder stays unchanged. Settings and the WebView2 profile stay on each PC.

Every successful pick fills the screen and copies the value. Press **D** to browse this session’s colors and **Esc** to go back or quit.

| Color reveal | Your colors |
| --- | --- |
| ![A red color with the copied HEX value](https://raw.githubusercontent.com/bavanvrmk/WinnoCam/main/docs/result.png) | ![Four color cards in the session history](https://raw.githubusercontent.com/bavanvrmk/WinnoCam/main/docs/deck.png) |

## Choose a method

| Input | How to use it |
| --- | --- |
| Color light sensor | Hold a matte object flat by the sensor, typically near the top bezel. Keep it still. A large, steady change in light starts a scan, or press Space. |
| Brightness-only sensor | First hold up white paper and select **Set white**. Then measure with the object at the same spot. This experimental mode compares the reflections from red, green and blue screen illumination. |
| Webcam | Choose **Use webcam** or press V. Fill the small center circle with one color. Hold still until it scans, or press Space. The camera stops after a scan. |
| Match by eye | Press E. Hold the object beside the screen, adjust the three sliders and choose **Use color**. This is a visual comparison you make yourself. |
| Desktop | Press P. The app hides, freezes the desktop and magnifies the pixels under your pointer. Click to pick, or use arrow keys and Enter. Right-click or Esc cancels. |
| Image | Press I, drop an image or paste one with Ctrl+V. Click a pixel to sample it. Transparent pixels are composited on white. |

**Light changes during measurement.** Color sensor and webcam scans light the display white, blink black once, then return to white. Brightness-only scans also show red, green and blue. Use the desktop, image or visual matching options to avoid flashes. Windows reduced motion shortens the reveal, while the measuring light sequence still runs.

### Tips for physical objects

- Use the display nearest the sensor as your primary screen. Turn brightness above halfway and keep the lighting steady. Avoid reflective surfaces. Turn off display color filters or Night light for closer matches.
- Press **W** with a sensor or an active webcam, hold up plain white paper, then press **Space**. Repeat if lighting or hardware changes. Each physical input type keeps its own white reference on this PC.
- The sensor path uses Windows [LightSensorReading](https://learn.microsoft.com/uwp/api/windows.devices.sensors.lightsensorreading). With valid xy readings it converts xyY to XYZ, subtracts ambient light and converts to sRGB. Without calibration, brightness is approximate. For lux-only hardware it divides each reflected primary by the paper reading for that primary. Slow, filtered or fixed-rate drivers can prevent reliable measurements.
- A webcam averages the center patch under white illumination. It subtracts the dark phase only when the screen contributes a substantial fraction of the light. Automatic exposure and white balance can affect results. Check the privacy shutter and Windows camera permissions for desktop apps if the webcam cannot start.
- Results are estimates. Without an optical input, the computer cannot automatically measure a physical object. Match by eye is the camera-free fallback in that case.

## Shortcuts

| Keys | Action |
| --- | --- |
| Space | Measure now, or open the desktop picker when there is no optical input |
| V / P / I / E | Webcam, desktop, image, match by eye |
| W | Calibrate white |
| D | Your colors. Use ← and → to choose, Enter to copy and Delete to remove. |
| C / Ctrl+C | Change format and copy (hex, RGB, OKLCH) / copy the current format |
| M / ? | Toggle sound / how it works |
| Esc / Q | Cancel, go back or exit / quit immediately |

## Privacy and implementation

The camera starts only after you choose it. It stops when you finish a scan, change inputs, open another view, switch apps or leave the preview idle for a minute. WinnoCam does not request microphone access. Camera frames, desktop snapshots and opened images are processed in memory. The app does not save or upload them. Copied values go to the Windows clipboard. Color history is in memory for the session. WebView2 profile data and white references live under `%LOCALAPPDATA%\WinnoCam`.

The two footer credits link to WinnoCam and the original nocamera project. Press **F** to open Cody Collier’s profile on X.

The C# host embeds the UI, uses a native magnifying desktop picker and polls WinRT for new sensor samples. The WebGL 2 shader adapts the original light field and 1.25-second color reveal to SDR. The no-sensor page adds a soft spectrum to keep the glow visible on white. The scan checks for movement and missing samples. Mac-specific HDR control, accelerometer readings and trackpad haptics are omitted.

## Build and test

From PowerShell in the repository root, run the following commands.

```powershell
.\build.ps1
.\tests\portable.ps1
node --test tests/color.test.js
.\tests\smoke.ps1
```

Build on Windows 11 x64 using the system .NET Framework C# compiler. The first build downloads the pinned WebView2 SDK from NuGet, verifies its SHA-256 checksum and caches it under `.build`. The only distribution file is `dist\WinnoCam.exe`. Node.js 20 or newer is only used for the color tests.

The portability test copies the release EXE into an empty temporary folder. It runs `WinnoCam.exe --check` twice and checks that the UI loads without creating adjacent files. The separate smoke build uses a test profile, a generated desktop fixture, a synthetic video stream and simulated light readings. It skips clipboard writes and saves UI previews in `.build\portable-test`. These tests cannot establish physical color accuracy.

## Credits and license

- **[Cody Collier](https://x.com/codycollier)** created [nocamera for macOS](https://github.com/os6/nocamera). The design, scan sequence, light shader, color conversions and synthesized sounds were adapted from [the original Swift source](https://github.com/os6/nocamera/blob/8ba735699183468fe8ce8e969a29dd7aa392cb52/nocamera.swift).
- **[bavanvrmk](https://github.com/bavanvrmk)** made the Windows port, including the WinRT sensor integration, WebGL rendering, optional webcam sampling, desktop magnifier, image picker and visual matching controls.
- **Microsoft** provides the [WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3650.58). Open **How it works → Licenses** to read the embedded MIT license, WebView2 license and third-party notices.

WinnoCam is distributed under the [MIT license](https://github.com/bavanvrmk/WinnoCam/blob/main/LICENSE), with the original copyright notice preserved.
