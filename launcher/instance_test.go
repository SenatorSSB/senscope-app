package main

import (
	"context"
	"encoding/hex"
	"errors"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func testKeyPath(t *testing.T) string {
	return filepath.Join(t.TempDir(), "cache", "launcher.key")
}

func TestSessionLifetime(t *testing.T) {
	path := testKeyPath(t)
	id := sampleSite(t).fingerprint
	if newSession("", id) != nil || loadSession(path, id) != nil {
		t.Fatal("found an unexpected session")
	}
	first := newSession(path, id)
	if first == nil {
		t.Fatal("cannot create cache")
	}
	second := newSession(path, id)
	if second == nil || second.key == first.key {
		t.Fatal("stale session was not rotated")
	}
	if read := loadSession(path, id); read == nil || *read != *second {
		t.Fatal("incorrect session read back")
	}
	if err := os.WriteFile(path, []byte("short"), 0600); err != nil {
		t.Fatal(err)
	}
	if loadSession(path, id) != nil {
		t.Fatal("read an incomplete key")
	}
	if runtime.GOOS == "windows" {
		return
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(filepath.Dir(path), "other")
	if err := os.WriteFile(target, first.key[:], 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(target, path); err != nil {
		t.Fatal(err)
	}
	if loadSession(path, id) != nil {
		t.Fatal("followed a symlink")
	}
	if newSession(path, id) == nil {
		t.Fatal("could not replace stale link")
	}
	if got, err := os.ReadFile(target); err != nil || string(got) != string(first.key[:]) {
		t.Fatal("modified link target")
	}
	if err := os.Chmod(path, 0644); err != nil {
		t.Fatal(err)
	}
	if loadSession(path, id) != nil {
		t.Fatal("trusted a publicly readable key")
	}
	if err := os.Chmod(filepath.Dir(path), 0755); err != nil {
		t.Fatal(err)
	}
	if newSession(path, id) != nil {
		t.Fatal("accepted a non-private directory")
	}
}

func TestProbeIsNotABrowserEndpoint(t *testing.T) {
	site := sampleSite(t)
	s := newSession(testKeyPath(t), site.fingerprint)
	if s == nil {
		t.Fatal("expected a session")
	}
	app := application{site: site, address: launcherAddress, session: s}
	probe := strings.Repeat("12", 32)
	for _, w := range []string{
		serve(app, "GET", "/", probeHeader, probe).Header().Get(replyHeader),
		serve(app, "HEAD", "/index.html", probeHeader, probe).Header().Get(replyHeader),
		serve(app, "HEAD", "/", probeHeader, "abc").Header().Get(replyHeader),
		serve(app, "HEAD", "/", probeHeader, strings.Repeat("xx", 32)).Header().Get(replyHeader),
		serve(app, "HEAD", "/", probeHeader, probe, "Sec-Fetch-Site", "none").Header().Get(replyHeader),
		serve(app, "HEAD", "/", probeHeader, probe, "Origin", launcherOrigin).Header().Get(replyHeader),
	} {
		if w != "" {
			t.Error("unexpected probe reply")
		}
	}
	nonce, _ := hex.DecodeString(probe)
	w := serve(app, "HEAD", "/", probeHeader, probe)
	if w.Header().Get(replyHeader) != hex.EncodeToString(s.proof(nonce)) || w.Body.Len() != 0 {
		t.Error("valid launcher did not get expected probe reply")
	}
}

func noUI(t *testing.T) func(string, <-chan struct{}, func()) {
	return func(string, <-chan struct{}, func()) { t.Error("unexpected second status dialog") }
}

func TestLoopbackAndSecondLaunch(t *testing.T) {
	site := sampleSite(t)
	path := testKeyPath(t)
	ctx, stop := context.WithTimeout(context.Background(), 10*time.Second)
	defer stop()
	opened := ""
	open := func(url string) error { opened = url; return nil }
	ui := func(url string, done <-chan struct{}, quit func()) {
		defer quit()
		if opened != url || !strings.HasPrefix(url, "http://127.0.0.1:") {
			t.Fatalf("unexpected URL %s", url)
		}
		addr := strings.TrimSuffix(strings.TrimPrefix(url, "http://"), "/")
		client := http.Client{Timeout: 2 * time.Second, Transport: &http.Transport{DisableKeepAlives: true}}
		resp, err := client.Get(url)
		if err != nil {
			t.Fatal(err)
		}
		body, err := io.ReadAll(resp.Body)
		resp.Body.Close()
		if err != nil || resp.StatusCode != 200 || string(body) != "Senscope" {
			t.Errorf("wrong loopback response %d", resp.StatusCode)
		}
		otherAsset := sampleFiles()
		otherAsset["index.html"].Data = []byte("different build")
		other, err := indexSite(otherAsset)
		if err != nil {
			t.Fatal(err)
		}
		for _, test := range []struct {
			name              string
			site              *staticSite
			keyPath           string
			serveOnly, reopen bool
		}{
			{"different build", other, path, false, false},
			{"different user", site, testKeyPath(t), false, false},
			{"serve only", site, path, true, false},
			{"same owner", site, path, false, true},
		} {
			t.Run(test.name, func(t *testing.T) {
				ctx2, stop2 := context.WithTimeout(ctx, 2*time.Second)
				defer stop2()
				opened = ""
				err := run(ctx2, stop2, test.site, addr, test.keyPath, test.serveOnly, open, noUI(t))
				if test.reopen {
					if err != nil || opened != url {
						t.Errorf("failed to reopen %q, err=%v", opened, err)
					}
				} else if err == nil || opened != "" {
					t.Errorf("unexpected reopen %q, err=%v", opened, err)
				}
			})
		}
	}
	if err := run(ctx, stop, site, "127.0.0.1:0", path, false, open, ui); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(path); !errors.Is(err, os.ErrNotExist) {
		t.Error("stale key after quit")
	}
}

func TestUnrelatedListener(t *testing.T) {
	site := sampleSite(t)
	path := testKeyPath(t)
	s := newSession(path, site.fingerprint)
	if s == nil {
		t.Fatal("missing key")
	}
	ln, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	addr := ln.Addr().String()
	server := http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			t.Error("followed a redirect")
		}
		if r.Method != "HEAD" || len(r.Header.Get(probeHeader)) != 64 {
			t.Error("unexpected probe")
		}
		w.Header().Set(replyHeader, hex.EncodeToString(s.proof(make([]byte, 32)))) // stale response
		w.Header().Set("Location", "/moved")
		w.WriteHeader(http.StatusFound)
	})}
	go server.Serve(ln)
	defer server.Close()
	ctx, stop := context.WithTimeout(context.Background(), 3*time.Second)
	defer stop()
	err = run(ctx, stop, site, addr, path, false, func(string) error { t.Error("opened unrelated listener"); return nil }, noUI(t))
	if err == nil {
		t.Fatal("expected busy port")
	}
}

func TestBrowserErrorReleasesPort(t *testing.T) {
	path := testKeyPath(t)
	ctx, stop := context.WithTimeout(context.Background(), 3*time.Second)
	defer stop()
	want := errors.New("Chrome unavailable")
	addr := ""
	err := run(ctx, stop, sampleSite(t), "127.0.0.1:0", path, false, func(url string) error {
		addr = strings.TrimSuffix(strings.TrimPrefix(url, "http://"), "/")
		return want
	}, noUI(t))
	if !errors.Is(err, want) || addr == "" {
		t.Fatalf("unexpected browser startup error %v", err)
	}
	if _, err := os.Lstat(path); !errors.Is(err, os.ErrNotExist) {
		t.Error("stale key after browser launch failure")
	}
	ln, err := net.Listen("tcp4", addr)
	if err != nil {
		t.Fatalf("port still in use: %v", err)
	}
	ln.Close()
}
