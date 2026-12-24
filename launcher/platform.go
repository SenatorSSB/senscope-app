package main

import (
	"errors"
	"os"
	"os/exec"
)

// The launcher is never a URL or command handler. In particular, a second
// launch can only open the same local home page as the original process.
func openChrome(url string) error {
	if url != launcherURL {
		return errors.New("Senscope can only open its own local address.")
	}
	return launchChrome()
}

const (
	openAgainLabel = "Open again"
	quitLabel      = "Quit Senscope"
	statusTitle    = "Senscope " + launcherVersion
	statusText     = "Keep this window open. Save your edits and let uploads finish before quitting.\n\nIf Chrome did not open, enter this address in Chrome while Senscope is running.\n" + launcherURL
)

func regularFile(name string) bool {
	stat, err := os.Stat(name)
	return err == nil && stat.Mode().IsRegular()
}

// A fresh browser may outlive Senscope. Reap Chrome if it hands off to an
// already running process, but never own or close the user's browser.
func startBrowser(cmd *exec.Cmd) error {
	if err := cmd.Start(); err != nil {
		return err
	}
	go func() { _ = cmd.Wait() }()
	return nil
}
