package main

import (
	"crypto/sha256"
	"embed"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"path"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// This origin is a storage key for Chrome's project library and pending set.
// Never switch ports or use a different spelling of the loopback address.
const (
	launcherAddress = "127.0.0.1:48261"
	launcherOrigin  = "http://" + launcherAddress
	launcherURL     = launcherOrigin + "/"
)

// Only the reviewed distribution belongs here. Nothing is served from disk.
//
//go:embed site
var embedded embed.FS

type asset struct {
	name        string
	contentType string
	size        int64
}
type staticSite struct {
	source      fs.FS
	files       map[string]asset
	fingerprint [sha256.Size]byte
}

var viteAsset = regexp.MustCompile(`^assets/[A-Za-z0-9][A-Za-z0-9_.-]*-[A-Za-z0-9_-]{8}\.(css|js|json|png)$`)

// An unexpected file is a packaging error. Never offer directory traversal,
// arbitrary file extensions, source maps or fallbacks to index.html.
func assetType(name string) string {
	switch name {
	case "index.html":
		return "text/html; charset=utf-8"
	case "senscope.webmanifest":
		return "application/manifest+json"
	case "senscope-icon.svg":
		return "image/svg+xml"
	case "NOTICES.txt", "LICENSE.txt":
		return "text/plain; charset=utf-8"
	case "datasets/ssbu-13.0.1-gc-right-stick/geometry.v1.json",
		"datasets/ssbu-13.0.1-gc-right-stick/parameter-projections.v1.json",
		"datasets/ssbu-13.0.1-gc-right-stick/standing-c-smash-general.v1.json":
		return "application/json"
	}
	if !viteAsset.MatchString(name) {
		return ""
	}
	switch path.Ext(name) {
	case ".js":
		return "text/javascript; charset=utf-8"
	case ".css":
		return "text/css; charset=utf-8"
	case ".png":
		return "image/png"
	case ".json":
		return "application/json"
	}
	return ""
}

func indexSite(source fs.FS) (*staticSite, error) {
	s := &staticSite{source: source, files: make(map[string]asset)}
	h := sha256.New()
	err := fs.WalkDir(source, ".", func(name string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			return nil
		}
		typ := assetType(name)
		if !d.Type().IsRegular() || typ == "" {
			return fmt.Errorf("unexpected embedded file %q", name)
		}
		file, err := source.Open(name)
		if err != nil {
			return err
		}
		defer file.Close()
		info, err := file.Stat()
		if err != nil {
			return err
		}
		if info.Size() == 0 {
			return fmt.Errorf("empty embedded file %q", name)
		}
		fmt.Fprintf(h, "%s %d\n", name, info.Size())
		if _, err = io.Copy(h, file); err != nil {
			return err
		}
		s.files["/"+name] = asset{name, typ, info.Size()}
		return nil
	})
	if err != nil {
		return nil, err
	}
	for _, name := range []string{"/index.html", "/senscope.webmanifest", "/senscope-icon.svg"} {
		if _, ok := s.files[name]; !ok {
			return nil, fmt.Errorf("missing embedded file %q", name)
		}
	}
	s.files["/"] = s.files["/index.html"]
	copy(s.fingerprint[:], h.Sum(nil))
	return s, nil
}

func readSite() (*staticSite, error) {
	files, err := fs.Sub(embedded, "site")
	if err != nil {
		return nil, err
	}
	return indexSite(files)
}

type application struct {
	site    *staticSite
	address string
	session *session
}

func newServer(app application) *http.Server {
	return &http.Server{
		Addr: app.address, Handler: app, DisableGeneralOptionsHandler: true,
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second,
		WriteTimeout: 60 * time.Second, IdleTimeout: 30 * time.Second,
		MaxHeaderBytes: 16 << 10,
	}
}

func (a application) allowed(r *http.Request) bool {
	if r.Host != a.address || r.URL.IsAbs() || r.URL.Host != "" || r.URL.RawPath != "" ||
		r.ContentLength != 0 || len(r.TransferEncoding) != 0 || r.Header.Get("Service-Worker") != "" {
		return false
	}
	// No allowances for sibling ports, frames or the string "null". Browser
	// requests from the address bar may omit Origin and/or Fetch Metadata.
	for _, key := range []string{"Origin", "Referer", "Sec-Fetch-Site", "Sec-Fetch-Dest"} {
		if len(r.Header.Values(key)) > 1 {
			return false
		}
	}
	origin := "http://" + a.address
	if v := r.Header.Values("Origin"); len(v) > 0 && v[0] != origin {
		return false
	}
	if v := r.Header.Get("Referer"); v != "" && !strings.HasPrefix(v, origin+"/") {
		return false
	}
	switch r.Header.Get("Sec-Fetch-Site") {
	case "", "none", "same-origin":
	default:
		return false
	}
	switch r.Header.Get("Sec-Fetch-Dest") {
	case "embed", "frame", "iframe", "object", "serviceworker":
		return false
	}
	return true
}

func (a application) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("Content-Security-Policy", "default-src 'self'; connect-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'")
	h.Set("Permissions-Policy", "serial=(self), camera=(), microphone=(), geolocation=(), payment=()")
	h.Set("Cross-Origin-Resource-Policy", "same-origin")
	h.Set("Cross-Origin-Opener-Policy", "same-origin")
	h.Set("X-Frame-Options", "DENY")
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Cache-Control", "private, no-store")
	h.Set("Referrer-Policy", "no-referrer")
	if !a.allowed(r) {
		http.Error(w, "Local access only", http.StatusForbidden)
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		h.Set("Allow", "GET, HEAD")
		http.Error(w, "Only GET and HEAD are supported", http.StatusMethodNotAllowed)
		return
	}
	file, ok := a.site.files[r.URL.Path]
	if !ok {
		http.NotFound(w, r)
		return
	}
	if r.Method == http.MethodHead && r.URL.Path == "/" && a.session != nil {
		a.session.answer(h, r)
	}
	h.Set("Content-Type", file.contentType)
	h.Set("Content-Length", strconv.FormatInt(file.size, 10))
	if r.Method == http.MethodHead {
		return
	}
	f, err := a.site.source.Open(file.name)
	if err != nil {
		h.Del("Content-Length")
		http.Error(w, "Missing application resource", 500)
		return
	}
	defer f.Close()
	_, _ = io.Copy(w, f)
}
