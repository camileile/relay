package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func fixture(t *testing.T) *hub {
	t.Helper()
	return newHub("127.0.0.1:5777", "192.168.0.3:5777", t.TempDir())
}

func (h *hub) request(route, key, body string) *http.Request {
	host, ip := h.guest, "192.168.0.5:2000"
	if key == h.owner {
		host = h.host
		ip = "127.0.0.1:2222"
	}
	r := httptest.NewRequest("POST", "http://"+host+route, strings.NewReader(body))
	r.RemoteAddr = ip
	r.Header.Set("Origin", "http://"+host)
	r.Header.Set("X-Relay", key)
	return r
}

func (h *hub) do(t *testing.T, r *http.Request, want int) string {
	t.Helper()
	w := httptest.NewRecorder()
	h.handler(http.NotFoundHandler()).ServeHTTP(w, r)
	if w.Code != want {
		t.Fatalf("%s returned %d (want %d)", r.URL.Path, w.Code, want)
	}
	return w.Body.String()
}

func pairForTest(t *testing.T, h *hub) string {
	t.Helper()
	guest := h.do(t, h.request("/pair", "", "{\"code\":\""+h.pin+"\"}"), 200)
	if guest == "" || guest == h.owner {
		t.Fatal("bad guest token")
	}
	h.do(t, h.request("/text", guest, `{"text":"hi"}`), 409)
	h.do(t, h.request("/approve", guest, `{}`), 403)
	data, _ := json.Marshal(map[string]string{"id": h.check})
	h.do(t, h.request("/approve", h.owner, string(data)), 200)
	return guest
}

func TestPairAndReset(t *testing.T) {
	h := fixture(t)
	g := pairForTest(t, h)
	h.do(t, h.request("/text", g, `{"text":"<teste>"}`), 200)
	s, _ := h.snapshot(h.request("/", h.owner, ""), h.owner)
	if len(s.Inbox) != 1 || s.Inbox[0].Text != "<teste>" {
		t.Fatal("missing message")
	}
	h.do(t, h.request("/reset", h.owner, `{}`), 200)
	h.do(t, h.request("/text", g, `{"text":"old"}`), 403)
	if len(h.files) != 0 {
		t.Fatal("items after reset")
	}
}

func TestOriginAndRole(t *testing.T) {
	h := fixture(t)
	r := h.request("/reset", h.owner, `{}`)
	r.Header.Set("Origin", "http://other.invalid")
	h.do(t, r, 403)
	r = h.request("/reset", h.owner, `{}`)
	r.RemoteAddr = "192.168.0.9:1234"
	h.do(t, r, 403)
	for i := 0; i < 5; i++ {
		h.do(t, h.request("/pair", "", `{"code":"wrong"}`), 403)
	}
	h.do(t, h.request("/pair", "", `{"code":"wrong"}`), 429)
	h.do(t, h.request("/pair", "", "{\"code\":\""+h.secret+"\"}"), 200)
	h.expire(time.Now().Add(2 * time.Minute))
	if h.peer != "" {
		t.Fatal("stale request")
	}
}
