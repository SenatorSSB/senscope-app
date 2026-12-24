//go:build darwin || linux

package main

import (
	"context"
	"fmt"
	"os"
)

func showError(message string) {
	fmt.Fprintln(os.Stderr, message)
	displayError(message)
}

// Native helpers run in their own processes. A stop request must dismiss
// the prompt too, without relying on the user to click a button.
func runUI(url string, done <-chan struct{}, quit func()) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go func() {
		select {
		case <-done:
			cancel()
		case <-ctx.Done():
		}
	}()
	for ctx.Err() == nil {
		reopen, err := statusPrompt(ctx)
		if ctx.Err() != nil {
			return
		}
		if err != nil {
			showError(err.Error())
		}
		if !reopen {
			quit()
			return
		}
		if err := openChrome(url); err != nil {
			showError(err.Error())
		}
	}
}
