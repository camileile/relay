package main

import (
	"context"
	"embed"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"time"
)

//go:embed all:frontend/dist
var assets embed.FS

func privateIP() string {
	interfaces, _ := net.Interfaces()
	var fallback string
	for _, iface := range interfaces {
		if iface.Flags&net.FlagUp == 0 || iface.Flags&net.FlagLoopback != 0 {
			continue
		}
		addresses, _ := iface.Addrs()
		for _, addr := range addresses {
			ip, _, err := net.ParseCIDR(addr.String())
			if err != nil || ip.To4() == nil || !ip.IsPrivate() {
				continue
			}
			if fallback == "" {
				fallback = ip.String()
			}
			if iface.Name == "Wi-Fi" || iface.Name == "Ethernet" {
				return ip.String()
			}
		}
	}
	return fallback
}

func main() {
	local := flag.Bool("local", false, "This computer only, without the local network")
	headless := flag.Bool("headless", false, "Print the local address instead of opening a window")
	addr := flag.String("ip", "", "Private IPv4 address of the local network interface")
	flag.Parse()
	if err := run(*local, *headless, *addr); err != nil {
		log.Print(err)
		showError(err)
	}
}

func run(local, headless bool, ip string) error {
	loop, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return err
	}
	defer loop.Close()
	host := loop.Addr().String()
	guest := host
	if ip == "" {
		ip = privateIP()
	}
	if local {
		ip = ""
	}
	var lan net.Listener
	if ip != "" {
		if parsed := net.ParseIP(ip); parsed.To4() == nil || !parsed.IsPrivate() {
			return fmt.Errorf("use this computer's private IPv4 address")
		}
		lan, err = net.Listen("tcp4", net.JoinHostPort(ip, fmt.Sprint(loop.Addr().(*net.TCPAddr).Port)))
		if err != nil {
			return fmt.Errorf("couldn't open the local network: %w", err)
		}
		defer lan.Close()
		guest = lan.Addr().String()
	}
	dir, err := os.MkdirTemp("", "relay-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(dir)
	ui, _ := fs.Sub(assets, "frontend/dist")
	h := newHub(host, guest, filepath.Clean(dir))
	server := &http.Server{Handler: h.handler(http.FileServer(http.FS(ui))), ReadHeaderTimeout: 6 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16384}
	defer server.Close()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	go h.housekeeping(ctx)
	go server.Serve(loop)
	if lan != nil {
		go server.Serve(lan)
	}
	start := "http://" + host + "/#host=" + h.owner
	if headless {
		fmt.Println(start)
		<-ctx.Done()
		return nil
	}
	return window(ctx, start)
}
