# relay

![Relay](docs/relay.svg)

Transfer files and text between a Windows PC and a phone over local Wi-Fi. No cloud, no account, no app to install on the phone: the PC runs a small Go server and the phone opens it in the browser.

<p>
  <img src="docs/pairing.png" alt="Pairing screen on the PC" width="640">
  <img src="docs/phone.png" alt="Sending from the phone" width="200">
</p>

## How it works

1. Relay starts an HTTP server on `127.0.0.1` and on the PC's private IPv4 address.
2. The PC shows a QR code and a 6-digit code. The phone scans it (or types the code) to ask for pairing.
3. Both screens show a check number; the PC approves the phone.
4. Files (up to 512 MiB each) and text go both ways. State updates live over a WebSocket.
5. Items expire after 15 minutes and the session closes after 30 minutes of inactivity. Files are kept in a temporary folder that is removed when Relay closes.

## Security notes

- Only one phone at a time, and only after the PC approves it.
- Pairing attempts are rate limited (5 per minute) and the codes rotate every session.
- Every request checks `Host` and `Origin`; the PC's own token only works from loopback.
- Uploaded file names are treated as labels and never used as paths.
- The connection is plain HTTP inside the local network: use it on a network you trust.

## Stack

- **Backend:** Go (`net/http`, [gorilla/websocket](https://github.com/gorilla/websocket), [go-qrcode](https://github.com/skip2/go-qrcode))
- **Desktop window:** [Wails](https://wails.io) (WebView2)
- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Installer:** NSIS

## Running locally

Requirements: Go 1.27+, Node.js 22+.

```powershell
cd frontend
npm ci
npm run build
cd ..
go run .
```

Flags:

| Flag | Description |
|---|---|
| `-local` | Only this computer, don't listen on the local network |
| `-ip 192.168.x.x` | Pick which private IPv4 address to use |
| `-headless` | Print the PC's address in the terminal instead of opening a window |

## Tests

```powershell
go test ./...
```

## Building the installer

```powershell
go build -ldflags "-H windowsgui" -o bin/Relay.exe .
makensis installer.nsi
```

The installer is written to `bin/Relay-Setup.exe`.
