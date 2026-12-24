package main

import (
	"context"
	"errors"
	"os/exec"
	"strings"
	"time"
)

const osascript = "/usr/bin/osascript"

func platformReady() error {
	if !regularFile(osascript) || !regularFile("/usr/bin/open") {
		return errors.New("Senscope needs the standard macOS open and osascript utilities.")
	}
	return nil
}

func launchChrome() error {
	// Launch Services finds Chrome in /Applications or the user's own
	// Applications folder. This requires no Apple Events access to Chrome.
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if err := exec.CommandContext(ctx, "/usr/bin/open", "-b", "com.google.Chrome", launcherURL).Run(); err != nil {
		return errors.New("Senscope could not open Google Chrome. Install or open Chrome, then start Senscope again.")
	}
	return nil
}

// Constant scripts use argv for all displayed data. Never concatenate an
// error path, URL or process text into executable AppleScript.
const macError = `on run argv
	display dialog (item 2 of argv) with title (item 1 of argv) buttons {"Close"} default button 1 with icon stop
end run`

const macStatus = `on run argv
	set reply to display dialog (item 2 of argv) with title (item 1 of argv) buttons {(item 3 of argv), (item 4 of argv)} default button 2
	return button returned of reply
end run`

func displayError(message string) {
	_ = exec.Command(osascript, "-e", macError, "Senscope", message).Run()
}

func statusPrompt(ctx context.Context) (bool, error) {
	out, err := exec.CommandContext(ctx, osascript, "-e", macStatus, statusTitle, statusText, quitLabel, openAgainLabel).Output()
	if err != nil {
		return false, errors.New("The Senscope window could not open. Restart Senscope from the Applications folder.")
	}
	return strings.TrimSpace(string(out)) == openAgainLabel, nil
}
