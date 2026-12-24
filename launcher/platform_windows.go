package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"syscall"
	"unsafe"
)

var kernel = syscall.NewLazyDLL("kernel32.dll")

// Resolve user32 from the Windows system directory, never the download folder.
var windowsUI = sync.OnceValue(func() *syscall.LazyDLL {
	buf := make([]uint16, syscall.MAX_PATH)
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return nil
	}
	dll := syscall.NewLazyDLL(filepath.Join(syscall.UTF16ToString(buf), "user32.dll"))
	if dll.Load() != nil {
		return nil
	}
	// Older Windows 10 installations may lack per-monitor DPI awareness v2.
	if dpi := dll.NewProc("SetProcessDpiAwarenessContext"); dpi.Find() == nil {
		dpi.Call(^uintptr(3)) // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2
	}
	return dll
})

func platformReady() error {
	if windowsUI() == nil {
		return errors.New("Senscope requires a Windows desktop session.")
	}
	return nil
}

func chromePath(value string) string {
	name := strings.TrimSpace(value)
	if len(name) >= 2 && name[0] == '"' && name[len(name)-1] == '"' {
		name = name[1 : len(name)-1]
	}
	// App Paths should hold only the local executable, never switches, a
	// command line, an executable in the working directory or a UNC share.
	if !filepath.IsAbs(name) || len(filepath.VolumeName(name)) != 2 ||
		!strings.EqualFold(filepath.Base(name), "chrome.exe") ||
		strings.ContainsAny(name[2:], "\"\r\n\x00:") {
		return ""
	}
	return filepath.Clean(name)
}

func chromeAppPath(root syscall.Handle, view uint32) string {
	const appPath = `SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe`
	key, _ := syscall.UTF16PtrFromString(appPath)
	var h syscall.Handle
	if syscall.RegOpenKeyEx(root, key, 0, syscall.KEY_QUERY_VALUE|view, &h) != nil {
		return ""
	}
	defer syscall.RegCloseKey(h)
	var kind uint32
	buf := make([]uint16, 32768)
	size := uint32(len(buf) * 2)
	if syscall.RegQueryValueEx(h, nil, nil, &kind, (*byte)(unsafe.Pointer(&buf[0])), &size) != nil ||
		size == 0 || size%2 != 0 || size > uint32(len(buf)*2) {
		return ""
	}
	buf = buf[:size/2]
	switch kind {
	case syscall.REG_SZ:
		return chromePath(syscall.UTF16ToString(buf))
	case syscall.REG_EXPAND_SZ:
		expanded := make([]uint16, 32768)
		src := append(buf, 0)
		n, _, _ := kernel.NewProc("ExpandEnvironmentStringsW").Call(
			uintptr(unsafe.Pointer(&src[0])), uintptr(unsafe.Pointer(&expanded[0])), uintptr(len(expanded)))
		if n > 0 && n <= uintptr(len(expanded)) {
			return chromePath(syscall.UTF16ToString(expanded))
		}
	}
	return ""
}

func launchChrome() error {
	launch := func(path string) bool {
		return path != "" && regularFile(path) && startBrowser(exec.Command(path, launcherURL)) == nil
	}
	for _, base := range []string{"ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"} {
		if dir := os.Getenv(base); dir != "" && launch(chromePath(filepath.Join(dir, "Google", "Chrome", "Application", "chrome.exe"))) {
			return nil
		}
	}
	for _, root := range []syscall.Handle{syscall.HKEY_CURRENT_USER, syscall.HKEY_LOCAL_MACHINE} {
		for _, view := range []uint32{syscall.KEY_WOW64_64KEY, syscall.KEY_WOW64_32KEY} {
			if launch(chromeAppPath(root, view)) {
				return nil
			}
		}
	}
	return errors.New("Senscope could not open Google Chrome. Install or repair Google Chrome, then start Senscope again.")
}

func showError(message string) {
	fmt.Fprintln(os.Stderr, message)
	if ui := windowsUI(); ui != nil {
		text, _ := syscall.UTF16PtrFromString(strings.ReplaceAll(message, "\x00", ""))
		title, _ := syscall.UTF16PtrFromString("Senscope")
		ui.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(text)), uintptr(unsafe.Pointer(title)), 0x10) // MB_ICONERROR
	}
}

// A standard DLGTEMPLATE avoids shipping a GUI toolkit or requiring Windows
// Script Host. Windows supplies keyboard navigation, font scaling and controls.
// Header and control records start on DWORD boundaries. Coordinates are dialog
// units, scaled relative to the selected font.
func statusTemplate() []uint16 {
	const (
		dialogStyle = 0x80000000 | 0x00c00000 | 0x00080000 | 0x00020000 | 0x0800 | 0x0040 // popup, caption, system menu, minimize, center, set font
		childStyle  = 0x40000000 | 0x10000000                                             // WS_CHILD | WS_VISIBLE
		tabStop     = 0x10000
		staticClass = 0x82
		buttonClass = 0x80
	)
	words := make([]uint16, 0, 384)
	style := func(flags uint32) { words = append(words, uint16(flags), uint16(flags>>16), 0, 0) }
	text := func(s string) { units, _ := syscall.UTF16FromString(s); words = append(words, units...) }
	style(dialogStyle)
	words = append(words, 3, 0, 0, 254, 105, 0, 0) // 3 controls, no menu, default class
	text(statusTitle)
	words = append(words, 9)
	text("Segoe UI")
	control := func(flags uint32, x, y, width, height, id, class uint16, label string) {
		if len(words)%2 != 0 {
			words = append(words, 0)
		}
		style(flags | childStyle)
		words = append(words, x, y, width, height, id, 0xffff, class)
		text(label)
		words = append(words, 0) // no extra creation data
	}
	control(0, 11, 9, 232, 64, 0xffff, staticClass, strings.ReplaceAll(statusText, "\n", "\r\n"))
	control(tabStop|1, 82, 78, 76, 16, 1, buttonClass, "&"+openAgainLabel)
	control(tabStop, 163, 78, 80, 16, 2, buttonClass, "&"+quitLabel)
	return words
}

func runUI(url string, done <-chan struct{}, quit func()) {
	const (
		wmInitDialog = 0x0110
		wmCommand    = 0x0111
		wmClose      = 0x0010
		idOK         = 1
		idCancel     = 2
	)
	ui := windowsUI()
	post := ui.NewProc("PostMessageW")
	end := ui.NewProc("EndDialog")
	closed := make(chan struct{})
	callback := syscall.NewCallback(func(hwnd, msg, wparam, lparam uintptr) uintptr {
		switch msg {
		case wmInitDialog:
			go func() {
				select {
				case <-done:
					post.Call(hwnd, wmClose, 0, 0)
				case <-closed:
				}
			}()
			return 1
		case wmCommand:
			switch wparam & 0xffff {
			case idOK:
				if err := openChrome(url); err != nil {
					showError(err.Error())
				}
				return 1
			case idCancel:
				end.Call(hwnd, idCancel)
				return 1
			}
		case wmClose:
			end.Call(hwnd, idCancel)
			return 1
		}
		return 0
	})
	data := statusTemplate()
	module, _, _ := kernel.NewProc("GetModuleHandleW").Call(0)
	result, _, _ := ui.NewProc("DialogBoxIndirectParamW").Call(module, uintptr(unsafe.Pointer(&data[0])), 0, callback, 0)
	runtime.KeepAlive(data)
	close(closed)
	if result == 0 || result == ^uintptr(0) {
		showError("The Senscope window could not open. Restart Senscope from a Windows desktop.")
	}
	select {
	case <-done:
	default:
		quit()
	}
}
