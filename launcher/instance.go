package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"time"
)

// A listener, its title and its version string alone are not evidence that
// the port belongs to Senscope. A previous launcher must also prove knowledge
// of this user's per-run key. The key never travels to Chrome or over HTTP.
const probeHeader = "X-Senscope-Probe"
const replyHeader = "X-Senscope-Proof"

type session struct {
	key         [32]byte
	fingerprint [sha256.Size]byte
}

func (s session) proof(nonce []byte) []byte {
	mac := hmac.New(sha256.New, s.key[:])
	mac.Write([]byte("Senscope reopen 1\x00" + launcherVersion + "\x00" + revision + "\x00"))
	mac.Write(s.fingerprint[:])
	mac.Write(nonce)
	return mac.Sum(nil)
}

func (s session) answer(h http.Header, r *http.Request) {
	if r.Header.Get("Origin") != "" || r.Header.Get("Sec-Fetch-Site") != "" {
		return
	}
	value := r.Header.Get(probeHeader)
	if len(value) != 64 {
		return
	}
	nonce, err := hex.DecodeString(value)
	if err == nil {
		h.Set(replyHeader, hex.EncodeToString(s.proof(nonce)))
	}
}

func (s session) verify(address string) bool {
	var nonce [32]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return false
	}
	req, err := http.NewRequest(http.MethodHead, "http://"+address+"/", nil)
	if err != nil {
		return false
	}
	req.Header.Set(probeHeader, hex.EncodeToString(nonce[:]))
	client := http.Client{
		// Never consult system proxies, follow redirects or use browser state.
		Transport:     &http.Transport{DisableKeepAlives: true, MaxResponseHeaderBytes: 16 << 10},
		Timeout:       time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	res, err := client.Do(req)
	if err != nil {
		return false
	}
	defer res.Body.Close()
	proof, err := hex.DecodeString(res.Header.Get(replyHeader))
	return err == nil && res.StatusCode == http.StatusOK && hmac.Equal(proof, s.proof(nonce[:]))
}

func privateDir(dir string) bool {
	d, err := os.Lstat(dir)
	return err == nil && d.IsDir() && (runtime.GOOS == "windows" || d.Mode().Perm()&0077 == 0)
}

func instancePath() string {
	cache, err := os.UserCacheDir()
	if err != nil || !filepath.IsAbs(cache) {
		return ""
	}
	return filepath.Join(cache, "Senscope", "launcher.key")
}

// Failure to use the optional private cache only disables the convenience
// of reopening on a second launch. It must not prevent ordinary startup.
func newSession(name string, fingerprint [sha256.Size]byte) *session {
	if name == "" {
		return nil
	}
	dir := filepath.Dir(name)
	if os.MkdirAll(dir, 0700) != nil || !privateDir(dir) {
		return nil
	}
	s := &session{fingerprint: fingerprint}
	if _, err := rand.Read(s.key[:]); err != nil {
		return nil
	}
	f, err := os.CreateTemp(dir, ".launcher-*")
	if err != nil {
		return nil
	}
	_, err = f.Write(s.key[:])
	closeErr := f.Close()
	if err != nil || closeErr != nil || os.Rename(f.Name(), name) != nil {
		_ = os.Remove(f.Name())
		return nil
	}
	return s
}

func loadSession(name string, fingerprint [sha256.Size]byte) *session {
	if name == "" || !privateDir(filepath.Dir(name)) {
		return nil
	}
	info, err := os.Lstat(name)
	if err != nil || !info.Mode().IsRegular() || info.Size() != 32 || (runtime.GOOS != "windows" && info.Mode().Perm()&0077 != 0) {
		return nil
	}
	file, err := os.Open(name)
	if err != nil {
		return nil
	}
	defer file.Close()
	current, err := file.Stat()
	if err != nil || !os.SameFile(info, current) {
		return nil
	}
	s := &session{fingerprint: fingerprint}
	if _, err = io.ReadFull(file, s.key[:]); err != nil {
		return nil
	}
	return s
}
