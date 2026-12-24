package main

import (
	"os"
	"strings"
	"testing"
)

func TestPlatformNoDesktop(t *testing.T) {
	t.Setenv("DISPLAY", "")
	t.Setenv("WAYLAND_DISPLAY", "")
	if err := platformReady(); err == nil || !strings.Contains(err.Error(), "--serve-only") {
		t.Errorf("expected a headless startup hint, got %v", err)
	}
}

func TestPlatformDevNullIsNotATerminal(t *testing.T) {
	f, err := os.Open(os.DevNull)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	if terminal(f) {
		t.Error("would start without a visible quit prompt")
	}
}
