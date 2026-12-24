package main

import "testing"

func TestPlatformRejectsUnexpectedURL(t *testing.T) {
	for _, url := range []string{
		"", "--user-data-dir=/tmp", "https://example.com/",
		"http://localhost:48261/", "http://127.0.0.1:48261@example.com/",
		launcherURL + "?open=profile", launcherURL + "#fragment",
	} {
		if err := openChrome(url); err == nil {
			t.Errorf("accepted unexpected launcher URL %q", url)
		}
	}
}
