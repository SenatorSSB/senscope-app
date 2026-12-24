package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"html"
	"os"
	"os/exec"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

const (
	zenity     = "/usr/bin/zenity"
	kdialog    = "/usr/bin/kdialog"
	xmessage   = "/usr/bin/xmessage"
	notifySend = "/usr/bin/notify-send"
	flatpak    = "/usr/bin/flatpak"
)

func executable(path string) bool {
	info, err := os.Stat(path)
	return err == nil && info.Mode().IsRegular() && info.Mode().Perm()&0111 != 0
}

func desktopSession() bool {
	return os.Getenv("WAYLAND_DISPLAY") != "" || os.Getenv("DISPLAY") != ""
}

func dialogHelper() string {
	if desktopSession() {
		if executable(zenity) {
			return zenity
		}
		if executable(kdialog) {
			return kdialog
		}
		if os.Getenv("DISPLAY") != "" && executable(xmessage) {
			return xmessage
		}
	}
	return ""
}

func terminal(file *os.File) bool {
	// A desktop launcher may inherit /dev/null, which is a character
	// device but cannot display or answer an interactive prompt.
	var settings syscall.Termios
	_, _, errno := syscall.Syscall(syscall.SYS_IOCTL, file.Fd(), syscall.TCGETS, uintptr(unsafe.Pointer(&settings)))
	return errno == 0
}

func platformReady() error {
	if !desktopSession() {
		return errors.New("Start Senscope from a desktop session, or use --serve-only in a terminal and open the printed address in Chrome.")
	}
	if dialogHelper() == "" && !(terminal(os.Stdin) && terminal(os.Stderr)) {
		return errors.New("For the Senscope window, install Zenity or KDialog. You can also start Senscope from a terminal.")
	}
	return nil
}

func launchChrome() error {
	// Avoid PATH, shell expansion and default browser handlers. Chrome
	// also ships as a Flatpak on systems without a system executable.
	for _, path := range []string{
		"/usr/bin/google-chrome-stable", "/usr/bin/google-chrome",
		"/opt/google/chrome/google-chrome", "/usr/local/bin/google-chrome",
	} {
		if executable(path) && startBrowser(exec.Command(path, launcherURL)) == nil {
			return nil
		}
	}
	if executable(flatpak) {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if exec.CommandContext(ctx, flatpak, "info", "com.google.Chrome").Run() == nil &&
			startBrowser(exec.Command(flatpak, "run", "com.google.Chrome", launcherURL)) == nil {
			return nil
		}
	}
	return errors.New("Senscope could not open Google Chrome. Install Chrome, then launch Senscope again. For a custom Chrome installation, run Senscope with --serve-only and open the printed address.")
}

func displayError(message string) {
	var prompt *exec.Cmd
	switch dialogHelper() {
	case zenity:
		prompt = exec.Command(zenity, "--error", "--title=Senscope", "--no-markup", "--text="+message)
	case kdialog:
		prompt = exec.Command(kdialog, "--title", "Senscope", "--error", html.EscapeString(message))
	case xmessage:
		prompt = exec.Command(xmessage, "-center", "-title", "Senscope", "-buttons", "Close:0", message)
	}
	if prompt != nil && prompt.Run() == nil {
		return
	}
	if desktopSession() && executable(notifySend) {
		_ = exec.Command(notifySend, "Senscope", html.EscapeString(message)).Run()
	}
}

func statusPrompt(ctx context.Context) (bool, error) {
	var dialog *exec.Cmd
	switch dialogHelper() {
	case zenity:
		dialog = exec.CommandContext(ctx, zenity, "--question", "--title="+statusTitle, "--width=390", "--no-markup", "--text="+statusText, "--ok-label="+openAgainLabel, "--cancel-label="+quitLabel)
	case kdialog:
		dialog = exec.CommandContext(ctx, kdialog, "--title", statusTitle, "--yesno", statusText, "--yes-label", openAgainLabel, "--no-label", quitLabel)
	case xmessage:
		dialog = exec.CommandContext(ctx, xmessage, "-center", "-title", statusTitle, "-buttons", openAgainLabel+":0,"+quitLabel+":1", statusText)
	}
	if dialog != nil {
		err := dialog.Run()
		if err == nil {
			return true, nil
		}
		if dialog.ProcessState != nil {
			code := dialog.ProcessState.ExitCode()
			if code == 1 || (dialog.Path == xmessage && code == 255) {
				return false, nil
			}
		}
	}
	if terminal(os.Stdin) && terminal(os.Stderr) {
		fmt.Fprintln(os.Stderr, statusText)
		fmt.Fprintln(os.Stderr, "Press Enter to open Chrome again, or type q and press Enter to quit.")
		answer := make(chan bool, 1)
		go func() {
			line, err := bufio.NewReader(os.Stdin).ReadString('\n')
			answer <- err == nil && !strings.EqualFold(strings.TrimSpace(line), "q")
		}()
		select {
		case <-ctx.Done():
			return false, nil
		case reopen := <-answer:
			return reopen, nil
		}
	}
	return false, errors.New("The Senscope window could not open. Restart the launcher in a terminal.")
}
