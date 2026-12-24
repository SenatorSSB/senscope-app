package main

import "testing"

func TestPlatformChromePath(t *testing.T) {
	const valid = `C:\Program Files\Google\Chrome\Application\chrome.exe`
	for _, input := range []string{valid, `"` + valid + `"`, "  " + valid + "  "} {
		if path := chromePath(input); path != valid {
			t.Errorf("unexpected Chrome path %q for %q", path, input)
		}
	}
	for _, input := range []string{
		"", `C:chrome.exe`, `chrome.exe`, `\\server\share\chrome.exe`,
		`\\?\C:\Chrome\chrome.exe`, `C:\other.exe`, `C:\folder:alt\chrome.exe`,
		valid + " --private", `"` + valid + `" "%1"`, valid + "\x00",
	} {
		if path := chromePath(input); path != "" {
			t.Errorf("unexpectedly accepted %q as %q", input, path)
		}
	}
}
