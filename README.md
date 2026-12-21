<div align="center">

<img src="docs/assets/hero.svg" alt="Relay: from PC to phone, over your Wi-Fi. A laptop and a phone trading files and messages, with the pairing code 475 367." width="100%">

<br>

![Go](https://img.shields.io/badge/Go-1.27-111111?style=flat-square&logo=go&logoColor=white&labelColor=111111&color=CAFF33)
![React](https://img.shields.io/badge/React-19.3-111111?style=flat-square&logo=react&logoColor=white&labelColor=111111&color=CAFF33)
![TypeScript](https://img.shields.io/badge/TypeScript-7.1-111111?style=flat-square&logo=typescript&logoColor=white&labelColor=111111&color=CAFF33)
![Vite](https://img.shields.io/badge/Vite-8.4-111111?style=flat-square&logo=vite&logoColor=white&labelColor=111111&color=CAFF33)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.3-111111?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=111111&color=CAFF33)
![Wails](https://img.shields.io/badge/Wails-2.17-111111?style=flat-square&labelColor=111111&color=F5F5F0)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-111111?style=flat-square&labelColor=111111&color=F5F5F0)

**English** · **[Português](README.pt-BR.md)**

**[How it works](#how-it-works)** · **[Run locally](#run-locally)** · **[API](#api)** · **[Security](#security)** · **[Visual identity](#visual-identity)**

</div>

<br>

**Relay** moves files and text between your PC and your phone over your home Wi-Fi. No cloud, no account and nothing to install on the phone: the PC runs a small Go server, shows a QR code, and the phone opens the app right in the browser.

> The name is the relay race: one device hands the baton to the other, with nobody in between. The two arrows in the logo are that handoff, one going and one coming back.

<img src="docs/assets/divider.svg" alt="" width="100%">

## From request to inbox

The QR and manual code lead to the same request. Compare the number on both screens before approving it on the PC.

| Action | Follow the code |
| --- | --- |
| Compare, approve and receive state updates | [hub.go](hub.go) |
| Send and receive files | [files.go](files.go) |
| Switch between pairing and inbox | [React interface](frontend/src.tsx) |

Items expire after 15 minutes. Save a local copy of anything you want to keep.

## How it works

<img src="docs/assets/how-it-works.svg" alt="Three steps: the PC shows a QR code, both devices confirm the same number and files go both ways." width="100%">

1. **Open on the PC.** Relay starts an HTTP server on `127.0.0.1` and on the PC's private IPv4 address, and shows a QR code and a 6-digit code.
2. **Check.** The phone scans the QR (or types the code). Both devices show the same check number, and the session only starts after the PC approves it.
3. **Send and receive.** Files up to 512 MiB and text go both ways. Each screen gets the new state right away over a WebSocket.

<p align="center">
  <img src="docs/pairing.png" alt="Pairing screen on the PC, with the QR code and the manual code" width="49%">
  <img src="docs/inbox.png" alt="Inbox on the PC with a message and a file received from the phone" width="49%">
</p>

## What it does

|  |  |
| --- | --- |
| **One executable** | The React frontend is embedded in the binary with `go:embed`. On Windows it opens in a native window (Wails + WebView2). |
| **Nothing to install on the phone** | The phone uses its own browser. |
| **Both ways** | PC to phone and phone to PC, files and text. |
| **Live** | The inbox updates by itself over a WebSocket, with a ping every 20 seconds to catch dropped connections. |
| **Gone afterwards** | Items expire after 15 minutes and files live in a temporary folder that is deleted when Relay closes. |
| **English and Portuguese** | The app follows the browser language and has a PT/EN button in the header. |
| **Night and Day** | Dark theme by default plus a light theme, with a layout made for phones. |

<p align="center">
  <img src="docs/phone.png" alt="Phone screen while connected, ready to send files or text" width="260">
</p>

<img src="docs/assets/divider.svg" alt="" width="100%">

## Run locally

**You'll need:** Go 1.27+ and Node.js 22+. WebView2 already ships with Windows 10 and 11.

```powershell
git clone https://github.com/camileile/relay.git
cd relay

cd frontend
npm ci
npm run build
cd ..

go run -tags desktop,production .
```

The frontend has to be built before Go, because `go:embed` packs the `frontend/dist` folder into the executable. Wails requires the `desktop,production` tags; without them the window won't open.

| Flag | What it does |
| --- | --- |
| `-local` | This computer only, without opening the local network |
| `-ip 192.168.x.x` | Picks which private IPv4 address to use when the PC has more than one network |
| `-headless` | Prints the address in the terminal instead of opening a window |

> [!TIP]
> If the phone can't open the address, check that both devices are on the same Wi-Fi and that Windows Firewall allowed Relay on private networks.

### Tests

```powershell
go test ./...
```

The tests run the `hub` with `httptest`, without a real network. They cover pairing (PIN, secret link, approval, attempt limit), the `Host`/`Origin` checks and each device's role, files going both ways with malicious names (`../../anexo ã.bin`), expiry and cleanup of temporary files, and incomplete or oversized uploads.

### Build the installer

```powershell
go build -tags desktop,production -ldflags "-w -s -H windowsgui" -o bin/Relay.exe .
makensis installer.nsi
```

The installer is written to `bin/Relay-Setup.exe`. It installs per user (no administrator prompt) and adds a Start Menu shortcut.

<img src="docs/assets/divider.svg" alt="" width="100%">

## API

Every route requires a `Host` that matches Relay's address. `POST` requests and the WebSocket also require an `Origin` from that same address. The session key goes in the `X-Relay` header.

| Method | Route | What it does |
| --- | --- | --- |
| `POST` | `/pair` | The phone asks to pair with the PIN or the QR secret and gets its own key |
| `POST` | `/approve` | The PC approves the phone by sending the check number |
| `POST` | `/text` | Sends a text message (up to 20,000 characters) |
| `POST` | `/file` | Sends a file; the name goes in `X-Name` and the size in `Content-Length` |
| `POST` | `/save` | Downloads a received file (form with `key` and `id`) |
| `POST` | `/remove` | Deletes a received item |
| `POST` | `/reset` | Ends the session and creates new codes |
| `GET` | `/live` | WebSocket; the first message is the key, then the state arrives on every change |

Errors come back as status codes (`403`, `409`, `413`, `429`) with a short English message; the interface turns them into text in the user's language.

<details>
<summary><b>WebSocket state format</b></summary>

<br>

```json
{
  "Host": true,
  "Connected": true,
  "Local": false,
  "Code": "",
  "Check": "",
  "Address": "",
  "QR": "",
  "Inbox": [
    { "ID": "…", "Name": "beach-trip.jpg", "Size": 4404019, "Text": "" },
    { "ID": "…", "Name": "Message", "Size": 38, "Text": "https://…" }
  ]
}
```

Before approval, the PC gets `Address`, `Code` and `QR` (a PNG data URL), and both sides get `Check`. After that, each device only sees in `Inbox` what the **other** one sent. When the session ends, the server closes the socket with code `4001`.

</details>

### Limits

| What | Limit |
| --- | --- |
| PIN attempts | 5 per minute |
| Pairing request without approval | expires in 90 seconds |
| Session with nobody connected | new codes every 5 minutes |
| Idle connected session | ends after 30 minutes |
| Received item | expires in 15 minutes |
| File | 512 MiB each, 1 GiB in total, 2 uploads at a time |
| Inbox | 50 items |

<img src="docs/assets/divider.svg" alt="" width="100%">

## Security

Relay is meant for a network you trust, like your home Wi-Fi. The connection is unencrypted HTTP, and the app says so on screen.

- **One phone at a time.** While a device is connected or waiting, new pairing requests are refused.
- **Two-step approval.** Getting the PIN right isn't enough: the PC has to confirm the same number shown on the phone.
- **Keys per role.** The PC's key only works from loopback (`127.0.0.1`) and through the local address; the phone's key is created at pairing and dies on reset.
- **Host and Origin.** Requests with another `Host` or an `Origin` from another site are refused, which blocks DNS rebinding and CSRF.
- **A file name is just a label.** The uploaded name is cleaned (no path, no control characters) and the file is stored under a random temporary name.
- **Headers.** Strict CSP, `nosniff`, `Referrer-Policy: same-origin`, `frame-ancestors 'none'` and `Cache-Control: no-store`.
- **Read limits.** JSON bodies up to 32 KiB, headers up to 16 KiB and timeouts on the HTTP server.

## Architecture

```text
relay/
├── main.go               Finds the network IP, opens the listeners and starts the server
├── hub.go                Session state: pairing, approval, messages, expiry and WebSocket
├── files.go              Streams uploads to a temporary folder and serves received files
├── hub_test.go           Hub tests with httptest
├── window_windows.go     Native window with Wails and the Windows error dialog
├── window_other.go       Outside Windows, just prints the address in the terminal
├── installer.nsi         NSIS installer
└── frontend/             React 19, TypeScript, Tailwind CSS 4 and Vite
    ├── src.tsx           Pairing, sending and inbox screens
    ├── i18n.ts           English and Portuguese strings
    └── app.css           Color and typography tokens
```

All state lives in a single `hub`, guarded by a `sync.Mutex`. Every change closes the `changed` channel and creates a new one: that wakes every waiting WebSocket connection at once, without whoever changed the state needing to know how many there are. Uploads reserve space before they start and write outside the lock, so a large file doesn't block the rest of the app.

<img src="docs/assets/divider.svg" alt="" width="100%">

## Visual identity

<img src="docs/assets/palette.svg" alt="Relay palette: graphite #111111, lime #CAFF33, paper #F5F5F0 and moss #506F00." width="100%">

- **Two colors do the work.** Graphite `#111111` is the background and lime `#CAFF33` is the signal: main action, connected state and the logo. On the light theme the signal turns moss `#506F00` to keep the contrast.
- **Typography.** [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) for headings and body text and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) for codes, labels and file sizes.
- **Shape.** Rounded cards, thin borders and a green glow only where there's a connection.
- **Voice.** Short and direct: "Connect your phone.", "What are we sending?", "Sent. Check the inbox on the other device."

The tokens live in [`frontend/app.css`](frontend/app.css), the strings in [`frontend/i18n.ts`](frontend/i18n.ts) and the logo in [`frontend/public/mark.svg`](frontend/public/mark.svg).

<br>

<div align="center">

<img src="frontend/public/mark.svg" alt="Relay logo" width="48">

<sub><b>Relay</b> · from PC to phone, over your Wi-Fi.</sub>

</div>
