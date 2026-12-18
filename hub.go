package main

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math/big"
	"net"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"github.com/skip2/go-qrcode"
)

const (
	maxFile  = 512 << 20
	capacity = 1 << 30
)

type item struct {
	ID      string
	Name    string
	Size    int64
	Text    string
	path    string
	from    string
	expires time.Time
}

type hub struct {
	mu                       sync.Mutex
	host, guest, dir, owner  string
	secret, pin, peer, check string
	approved                 bool
	until, attemptWindow     time.Time
	attempts                 int
	files                    []*item
	reserved                 int64
	uploads                  int
	changed                  chan struct{}
}

func digits() string {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		panic(err)
	}
	return fmt.Sprintf("%06d", n.Int64())
}

func newHub(host, guest, dir string) *hub {
	h := &hub{host: host, guest: guest, dir: dir, owner: rand.Text(), changed: make(chan struct{})}
	h.reset()
	return h
}

// Each revision wakes every connected reader without blocking the sender.
func (h *hub) notify() { close(h.changed); h.changed = make(chan struct{}) }

func (h *hub) reset() {
	for _, f := range h.files {
		if f.path != "" {
			os.Remove(f.path)
		}
	}
	h.files = nil
	h.peer = ""
	h.check = ""
	h.approved = false
	h.secret = rand.Text()
	h.pin = digits()
	h.until = time.Now().Add(5 * time.Minute)
	h.notify()
}

func (h *hub) expire(now time.Time) {
	if !now.Before(h.until) {
		h.reset()
		return
	}
	keep := h.files[:0]
	for _, f := range h.files {
		if now.Before(f.expires) {
			keep = append(keep, f)
		} else if f.path != "" {
			os.Remove(f.path)
		}
	}
	if len(keep) != len(h.files) {
		clear(h.files[len(keep):])
		h.files = keep
		h.notify()
	}
}
func (h *hub) housekeeping(ctx context.Context) {
	t := time.NewTicker(2 * time.Second)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-t.C:
			h.mu.Lock()
			h.expire(now)
			h.mu.Unlock()
		}
	}
}

func (h *hub) handler(ui http.Handler) http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("POST /pair", h.pair)
	m.HandleFunc("POST /{action}", h.action)
	m.HandleFunc("POST /file", h.upload)
	m.HandleFunc("POST /save", h.save)
	m.HandleFunc("GET /live", h.live)
	m.Handle("GET /", ui)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "same-origin")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; connect-src 'self' ws://"+r.Host+"; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
		if r.Host != h.host && r.Host != h.guest {
			w.WriteHeader(403)
			return
		}
		if r.Method == "POST" || r.URL.Path == "/live" {
			if r.Header.Get("Origin") != "http://"+r.Host {
				w.WriteHeader(403)
				return
			}
		}
		if r.URL.Path != "/file" {
			r.Body = http.MaxBytesReader(w, r.Body, 32768)
		}
		m.ServeHTTP(w, r)
	})
}

func (h *hub) pair(w http.ResponseWriter, r *http.Request) {
	var in struct{ Code string }
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		w.WriteHeader(400)
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	now := time.Now()
	h.expire(now)
	if now.After(h.attemptWindow) {
		h.attemptWindow = now.Add(time.Minute)
		h.attempts = 0
	}
	if h.peer != "" {
		http.Error(w, "Já existe um aparelho conectado ou aguardando.", 409)
		return
	}
	if in.Code != h.secret {
		if h.attempts >= 5 {
			http.Error(w, "Aguarde um minuto antes de tentar novamente.", 429)
			return
		}
		if in.Code != h.pin {
			h.attempts++
			http.Error(w, "Código inválido ou expirado.", 403)
			return
		}
	}
	h.peer = rand.Text()
	h.check = digits()
	h.until = now.Add(90 * time.Second)
	h.notify()
	fmt.Fprint(w, h.peer)
}

func (h *hub) authorized(r *http.Request, key string) bool {
	if key == "" {
		return false
	}
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	if key == h.owner {
		return r.Host == h.host && net.ParseIP(ip).IsLoopback()
	}
	return key == h.peer
}

func (h *hub) action(w http.ResponseWriter, r *http.Request) {
	var input struct{ ID, Text string }
	if json.NewDecoder(r.Body).Decode(&input) != nil {
		w.WriteHeader(400)
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	h.expire(time.Now())
	key := r.Header.Get("X-Relay")
	if !h.authorized(r, key) {
		w.WriteHeader(403)
		return
	}
	switch r.PathValue("action") {
	case "approve":
		if key != h.owner || h.peer == "" || input.ID != h.check || h.approved {
			w.WriteHeader(403)
			return
		}
		h.approved = true
		h.until = time.Now().Add(30 * time.Minute)
		h.notify()
	case "reset":
		h.reset()
	case "text":
		if !h.approved || len(input.Text) == 0 || len(input.Text) > 20000 || len(h.files) >= 50 {
			w.WriteHeader(409)
			return
		}
		h.add(&item{Name: "Mensagem", Text: input.Text, Size: int64(len(input.Text)), from: key})
	case "remove":
		for i, f := range h.files {
			if f.ID == input.ID && f.from != key {
				if f.path != "" {
					os.Remove(f.path)
				}
				h.files = append(h.files[:i], h.files[i+1:]...)
				h.notify()
				return
			}
		}
		w.WriteHeader(404)
	default:
		w.WriteHeader(404)
	}
}

func (h *hub) add(f *item) {
	f.ID = rand.Text()
	f.expires = time.Now().Add(15 * time.Minute)
	h.files = append([]*item{f}, h.files...)
	h.until = time.Now().Add(30 * time.Minute)
	h.notify()
}

type state struct {
	Host, Connected, Local   bool
	Code, Check, Address, QR string
	Inbox                    []*item
}

func (h *hub) snapshot(r *http.Request, key string) (state, <-chan struct{}) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.expire(time.Now())
	if !h.authorized(r, key) {
		return state{}, nil
	}
	s := state{Host: key == h.owner, Connected: h.approved, Local: h.guest == h.host}
	if !h.approved {
		if h.peer != "" {
			s.Check = h.check
		} else if s.Host {
			s.Address = "http://" + h.guest
			s.Code = h.pin
			s.QR = s.Address + "/#join=" + h.secret
		}
	} else {
		for _, f := range h.files {
			if f.from != key {
				s.Inbox = append(s.Inbox, f)
			}
		}
	}
	return s, h.changed
}

func (h *hub) live(w http.ResponseWriter, r *http.Request) {
	upgrader := websocket.Upgrader{}
	c, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	defer c.Close()
	c.SetReadLimit(512)
	c.SetReadDeadline(time.Now().Add(8 * time.Second))
	_, b, err := c.ReadMessage()
	if err != nil {
		return
	}
	key := string(b)
	c.SetReadDeadline(time.Now().Add(50 * time.Second))
	c.SetPongHandler(func(string) error { return c.SetReadDeadline(time.Now().Add(50 * time.Second)) })
	done := make(chan struct{})
	go func() {
		defer close(done)
		for {
			if _, _, err := c.ReadMessage(); err != nil {
				return
			}
		}
	}()
	for {
		s, changed := h.snapshot(r, key)
		if changed == nil {
			c.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(4001, "session ended"), time.Now().Add(time.Second))
			return
		}
		if s.QR != "" {
			png, _ := qrcode.Encode(s.QR, qrcode.Medium, 480)
			s.QR = fmt.Sprintf("data:image/png;base64,%s", base64.StdEncoding.EncodeToString(png))
		}
		c.SetWriteDeadline(time.Now().Add(8 * time.Second))
		if c.WriteJSON(s) != nil {
			return
		}
		select {
		case <-done:
			return
		case <-changed:
		case <-time.After(20 * time.Second):
			if c.WriteControl(websocket.PingMessage, nil, time.Now().Add(time.Second)) != nil {
				return
			}
		}
	}
}
