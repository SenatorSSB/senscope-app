package main

import (
	"bytes"
	"io/fs"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"testing/fstest"
)

func sampleFiles() fstest.MapFS {
	return fstest.MapFS{
		"index.html":               {Data: []byte("Senscope")},
		"senscope.webmanifest":     {Data: []byte("{}")},
		"senscope-icon.svg":        {Data: []byte("<svg/>")},
		"assets/index-ABCD1234.js": {Data: []byte("1")},
	}
}

func sampleSite(t *testing.T) *staticSite {
	t.Helper()
	site, err := indexSite(sampleFiles())
	if err != nil {
		t.Fatal(err)
	}
	return site
}

func serve(app application, method, path string, headers ...string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, nil)
	r.Host = app.address
	for i := 0; i < len(headers); i += 2 {
		r.Header.Add(headers[i], headers[i+1])
	}
	w := httptest.NewRecorder()
	app.ServeHTTP(w, r)
	return w
}

func TestEmbeddedSite(t *testing.T) {
	site, err := readSite()
	if err != nil {
		t.Fatal(err)
	}
	app := application{site: site, address: launcherAddress}
	for name, file := range site.files {
		body, err := fs.ReadFile(site.source, file.name)
		if err != nil {
			t.Fatal(err)
		}
		for _, method := range []string{"GET", "HEAD"} {
			w := serve(app, method, name, "Origin", launcherOrigin, "Sec-Fetch-Site", "same-origin")
			if w.Code != 200 || w.Header().Get("Content-Type") != file.contentType ||
				w.Header().Get("Content-Length") != strconv.Itoa(len(body)) ||
				(method == "GET" && !bytes.Equal(w.Body.Bytes(), body)) ||
				(method == "HEAD" && w.Body.Len() != 0) {
				t.Errorf("incorrect response for %s %s", method, name)
			}
		}
	}
	// The package must contain the built entry points referenced by index.html.
	index := serve(app, "GET", "/").Body.String()
	for _, ext := range []string{".js", ".css"} {
		found := false
		for name := range site.files {
			if strings.HasSuffix(name, ext) && strings.Contains(index, `"`+name+`"`) {
				found = true
			}
		}
		if !found {
			t.Errorf("no embedded %s entry point in index.html", ext)
		}
	}
}

func TestRejectUnexpectedOrIncompletePackage(t *testing.T) {
	for _, path := range []string{"secret.txt", "assets/source.js", "assets/index-12345678.js.map", "assets/debug-12345678.html", "datasets/private/data.json", ".env"} {
		files := sampleFiles()
		files[path] = &fstest.MapFile{Data: []byte("do not serve")}
		if _, err := indexSite(files); err == nil {
			t.Errorf("accepted %q", path)
		}
	}
	files := sampleFiles()
	files["index.html"].Data = nil
	if _, err := indexSite(files); err == nil {
		t.Error("accepted empty index")
	}
	delete(files, "index.html")
	if _, err := indexSite(files); err == nil {
		t.Error("accepted missing index")
	}
}

func TestLauncherNavigation(t *testing.T) {
	if launcherURL != "http://127.0.0.1:48261/" {
		t.Fatal("origin change would hide existing browser data")
	}
	app := application{site: sampleSite(t), address: launcherAddress}
	for _, headers := range [][]string{
		nil,
		{"Sec-Fetch-Mode", "navigate", "Sec-Fetch-Site", "none", "Sec-Fetch-Dest", "document"},
		{"Sec-Fetch-Mode", "navigate", "Sec-Fetch-Site", "same-origin", "Referer", launcherURL + "?handbook"},
		{"Sec-Fetch-Site", "same-origin", "Origin", launcherOrigin},
	} {
		w := serve(app, "GET", "/?handbook", headers...)
		if w.Code != 200 || w.Body.String() != "Senscope" {
			t.Errorf("navigation %v: status %d", headers, w.Code)
		}
		h := w.Header()
		if h.Get("Content-Type") != "text/html; charset=utf-8" || h.Get("Access-Control-Allow-Origin") != "" ||
			h.Get("Cross-Origin-Resource-Policy") != "same-origin" || h.Get("Cross-Origin-Opener-Policy") != "same-origin" ||
			h.Get("X-Content-Type-Options") != "nosniff" || h.Get("X-Frame-Options") != "DENY" ||
			!strings.Contains(h.Get("Permissions-Policy"), "serial=(self)") || !strings.Contains(h.Get("Cache-Control"), "no-store") {
			t.Errorf("unexpected response headers %v", h)
		}
		for _, directive := range []string{"default-src 'self'", "frame-ancestors 'none'", "connect-src 'self'", "worker-src 'self'", "form-action 'none'", "object-src 'none'"} {
			if !strings.Contains(h.Get("Content-Security-Policy"), directive) {
				t.Errorf("missing policy %s", directive)
			}
		}
	}
}

func TestLocalIsolation(t *testing.T) {
	app := application{site: sampleSite(t), address: launcherAddress}
	for _, host := range []string{"", "localhost:48261", "127.0.0.1", "127.0.0.1:48262", "host.example:48261", "127.0.0.1:48261.example.org"} {
		r := httptest.NewRequest("GET", "/", nil)
		r.Host = host
		r.Header.Set("X-Forwarded-Host", launcherAddress)
		w := httptest.NewRecorder()
		app.ServeHTTP(w, r)
		if w.Code != 403 {
			t.Errorf("accepted host %q", host)
		}
	}
	for _, headers := range [][]string{
		{"Origin", "null"}, {"Origin", ""}, {"Origin", "https://example.org"},
		{"Origin", launcherOrigin, "Origin", "https://example.org"},
		{"Origin", "http://127.0.0.1:48262"},
		{"Referer", launcherOrigin + "@example.org/"}, {"Referer", "https://example.org/"},
		{"Sec-Fetch-Site", "same-site"}, {"Sec-Fetch-Site", "cross-site"},
		{"Sec-Fetch-Site", "none", "Sec-Fetch-Site", "cross-site"},
		{"Sec-Fetch-Dest", "iframe"}, {"Sec-Fetch-Dest", "object"},
		{"Sec-Fetch-Dest", "serviceworker"}, {"Service-Worker", "script"},
	} {
		w := serve(app, "GET", "/", headers...)
		if w.Code != 403 || w.Header().Get("Access-Control-Allow-Origin") != "" || w.Body.String() == "Senscope" {
			t.Errorf("unexpected response to %v: %d", headers, w.Code)
		}
	}
	for _, method := range []string{"POST", "OPTIONS", "PUT", "PATCH", "DELETE", "TRACE"} {
		w := serve(app, method, "/")
		if w.Code != 405 || w.Header().Get("Allow") != "GET, HEAD" {
			t.Errorf("%s unexpectedly returned %d", method, w.Code)
		}
	}
	for _, path := range []string{"/.env", "/assets/", "/assets/../index.html", "//index.html", "/%69ndex.html", "/%2e%2e/index.html", "/assets%2findex-ABCD1234.js", "/other-page", "/api/write", launcherURL} {
		w := serve(app, "GET", path)
		if w.Code != 403 && w.Code != 404 {
			t.Errorf("unsafe path %q returned %d", path, w.Code)
		}
	}
	for _, chunked := range []bool{false, true} {
		r := httptest.NewRequest("GET", "/", strings.NewReader("payload"))
		r.Host = launcherAddress
		if chunked {
			r.ContentLength = 0
			r.TransferEncoding = []string{"chunked"}
		}
		if app.allowed(r) {
			t.Error("accepted GET with body")
		}
	}
}
