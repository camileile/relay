package main

import (
	"context"
	"fmt"
	"net/http"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"golang.org/x/sys/windows"
)

func showError(err error) {
	title, _ := windows.UTF16PtrFromString("Relay")
	message, _ := windows.UTF16PtrFromString(err.Error())
	windows.MessageBox(0, message, title, 0x10)
}

func window(_ context.Context, start string) error {
	// Open the loopback origin so both peers use the same HTTP and WebSocket APIs.
	return wails.Run(&options.App{
		Title: "Relay", Width: 1160, Height: 800, MinWidth: 760, MinHeight: 640,
		BackgroundColour: options.NewRGB(17, 17, 17),
		AssetServer: &assetserver.Options{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/" {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			fmt.Fprintf(w, "<!doctype html><body style='background:#111'><script>location.replace(%q)</script></body>", start)
		})},
	})
}
