# Open Senscope on your computer

Install desktop Google Chrome, then download the archive for your computer from [Releases](https://github.com/SenatorSSB/senscope-app/releases). The launcher opens the editor locally in Chrome. You can use a different browser as your default.

## Beta targets

| Computer | Filename ending | How to start |
| --- | --- | --- |
| Mac with Apple silicon or Intel, macOS 13 or later | `macOS-universal.zip` | Unzip and open **Senscope.app**. |
| Windows 10 or later, Intel or AMD | `windows-x64.zip` | Choose **Extract All** and open **Senscope.exe**. |
| Windows 11 on Arm | `windows-arm64.zip` | Choose **Extract All** and open **Senscope.exe**. |
| Linux desktop, x64 or ARM64 | `linux-x64.tar.gz` or `linux-arm64.tar.gz` | Extract to your home folder and run **Senscope**. |

These are build targets. Check [Chrome availability for your system](https://support.google.com/chrome/a/answer/7100626?hl=en).

**Keep the small launcher window open.** Choose **Open again** to return to the editor. Save your changes and wait for any Glyph upload to finish before choosing **Quit Senscope**.

[Create your first layout](../docs/handbook/01-start.md) · [Edit a profile from Glyph](../docs/handbook/09-connect.md) · [Use an AI assistant](../README.md#with-an-external-assistant)

## If the editor doesn’t open

- **Chrome didn’t appear.** With Senscope running, choose **Open again** or enter the address printed in the launcher in desktop Chrome. If Chrome is missing, install it and start Senscope again.
- **Address in use.** Look for an existing Senscope window and use **Open again**. If another app is using port 48261, close that app and restart Senscope.
- **Linux file manager won’t launch the app.** In the extracted folder, run `./Senscope`. If you have no Zenity, KDialog or xmessage, run `./Senscope --serve-only` and open the printed address in Chrome. Keep the terminal open. Press Ctrl+C when finished.
- **Windows or macOS blocks the launcher.** The Windows beta is unsigned. The Mac app has a local signature and lacks Apple notarization. You can [run the editor from source](../README.md#run-from-source) without changing your security settings.
- **Your library looks empty.** Use the same Chrome profile and start Senscope the same way as before. The launcher and a development server use separate browser storage. [Export a project backup](../docs/handbook/02-profiles.md) to move a layout between them.
- **Glyph doesn’t appear.** Check [the connection steps](../docs/handbook/09-connect.md#if-glyph-does-not-connect). A sandboxed browser may lack access to USB serial devices.

## How the launcher works

The launcher serves the bundled web app at `http://127.0.0.1:48261/` on IPv4 loopback. It accepts GET and HEAD for embedded assets. Chrome handles project storage and the serial port chooser. There are no filesystem or controller operations over HTTP, automatic updates, background service installation or administrator prompts. The [profile CLI](../tools/profile/README.md) runs separately from source.

When the port is occupied, the launcher checks the running build using a per-session key in the user’s cache. Start the app each time. A bookmark can reach a different local process if it owns that port while Senscope is closed.

## Build and verify

Use the [engineering setup](../docs/ENGINEERING.md) with a clean clone on a Mac, Xcode command line tools, Go 1.26.12 and go-winres 0.3.3 on PATH. The launcher uses the Go standard library with cgo disabled. The resource compiler is a build tool. The following commands build the web application and all five archives. Use a new directory outside the checkout for each build.

```sh
npm ci
go install github.com/tc-hib/go-winres@v0.3.3
export PATH="$(go env GOPATH)/bin:$PATH"
python3 launcher/package.py ../desktop-beta
cd ../desktop-beta
shasum -a 256 -c SHA256SUMS
```

The version in VERSION, main.go, artwork/winres.json and the Info.plist template in package.py must agree before a new beta. Rebuild the checked-in icons only after a change to the project SVG with `node launcher/render-icon.mjs` on macOS with Playwright Chromium installed.

For native tests after the web build, copy apps/web/dist into an empty launcher/site directory and run `go test ./...` in launcher. The optional Desktop checks workflow builds from source on six runners when dispatched. For a packaged executable, extract its archive and run `python3 launcher/smoke.py PATH_TO_EXECUTABLE apps/web/dist` from the matching build checkout. On Mac the executable is inside Senscope.app/Contents/MacOS. The smoke test exercises startup, every embedded file, port contention and restart without opening a browser or controller. Also test a real first launch, **Open again**, **Quit Senscope**, saving a draft and reopening the same profile on each desktop. Check downloaded-file security prompts separately before distribution.
