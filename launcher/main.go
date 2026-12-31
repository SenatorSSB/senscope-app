package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/signal"
	"runtime"
	"syscall"
	"time"
)

const launcherVersion = "v0.1.0-beta.1.1"

// Production builds supply the corresponding source ID with -X main.revision.
var revision = "development"

func main() {
	args := os.Args[1:]
	if len(args) == 1 {
		switch args[0] {
		case "--version":
			fmt.Println("Senscope", launcherVersion, revision)
			return
		case "-h", "--help":
			fmt.Println("Run Senscope to open the offline app in Google Chrome.\n--serve-only  Start the local server without opening Chrome. Stop with Ctrl+C.\n--version     Print the application version and source revision.")
			return
		}
	}
	serveOnly := len(args) == 1 && args[0] == "--serve-only"
	if len(args) != 0 && !serveOnly {
		fmt.Fprintln(os.Stderr, "Unexpected arguments. Run Senscope without arguments, or use --help.")
		os.Exit(2)
	}
	if serveOnly {
		if _, err := os.Stdout.Stat(); err != nil {
			showError("Run Senscope without arguments, or use --serve-only in a terminal that receives its output.")
			os.Exit(1)
		}
	}
	if err := start(serveOnly); err != nil {
		if serveOnly {
			fmt.Fprintln(os.Stderr, err)
		} else {
			showError(err.Error())
		}
		os.Exit(1)
	}
}

func start(serveOnly bool) error {
	site, err := readSite()
	if err != nil {
		return fmt.Errorf("This Senscope package is incomplete. Download a fresh copy. Details: %w", err)
	}
	if !serveOnly {
		if err := platformReady(); err != nil {
			return err
		}
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	return run(ctx, stop, site, launcherAddress, instancePath(), serveOnly, openChrome, runUI)
}

func addressInUse(err error) bool {
	// Go's portable EADDRINUSE constant differs from the native Winsock error.
	const wsaAddressInUse = syscall.Errno(10048)
	return errors.Is(err, syscall.EADDRINUSE) || (runtime.GOOS == "windows" && errors.Is(err, wsaAddressInUse))
}

func run(ctx context.Context, stop func(), site *staticSite, address, keyFile string, serveOnly bool, open func(string) error, ui func(string, <-chan struct{}, func())) error {
	ln, err := net.Listen("tcp4", address)
	if err != nil {
		if !serveOnly && addressInUse(err) {
			if prior := loadSession(keyFile, site.fingerprint); prior != nil && prior.verify(address) {
				return open("http://" + address + "/")
			}
		}
		return errors.New("Senscope cannot use its local address. If Senscope is already running, use Open again in its window. Otherwise, close the app using port 48261 and try again. Your saved projects have not moved.")
	}
	defer ln.Close()
	app := application{site: site, address: ln.Addr().String()}
	if !serveOnly {
		app.session = newSession(keyFile, site.fingerprint)
	}
	url := "http://" + app.address + "/"
	server := newServer(app)
	stopped := make(chan error, 1)
	go func() {
		err := server.Serve(ln)
		stopped <- err
		stop()
	}()
	if serveOnly {
		fmt.Println(url)
		<-ctx.Done()
	} else if err = open(url); err == nil {
		ui(url, ctx.Done(), stop)
	}
	// In normal shutdown remove the per-run key before releasing the port.
	if app.session != nil {
		if current := loadSession(keyFile, site.fingerprint); current != nil && current.key == app.session.key {
			_ = os.Remove(keyFile)
		}
	}
	drain, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if server.Shutdown(drain) != nil {
		_ = server.Close()
	}
	if serveErr := <-stopped; !errors.Is(serveErr, http.ErrServerClosed) {
		return errors.New("Senscope's local server stopped unexpectedly. Keep your Chrome window open and restart Senscope.")
	}
	return err
}
