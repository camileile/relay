package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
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
	h.do(t, h.request("/file", "unknown", "a"), 413)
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

func TestFilesBothWays(t *testing.T) {
	h := fixture(t)
	guest := pairForTest(t, h)
	for _, peers := range [][2]string{{guest, h.owner}, {h.owner, guest}} {
		sender, receiver := peers[0], peers[1]
		payload := string(bytes.Repeat([]byte{0, 1, 4, 5, 255}, 1024))
		upload := h.request("/file", sender, payload)
		upload.Header.Set("X-Name", url.PathEscape("../../anexo ã.bin"))
		h.do(t, upload, 201)
		f := h.files[0]
		if f.Name != "anexo ã.bin" || f.Size != int64(len(payload)) {
			t.Fatal("filename or size")
		}
		save := func(key string, status int) string {
			form := url.Values{"key": {key}, "id": {f.ID}}
			r := h.request("/save", key, form.Encode())
			r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
			return h.do(t, r, status)
		}
		save(sender, 404)
		if save(receiver, 200) != payload {
			t.Fatal("different payload")
		}
		h.expire(time.Now().Add(16 * time.Minute))
		save(receiver, 404)
		if _, err := os.Stat(f.path); !os.IsNotExist(err) {
			t.Fatal("file not cleaned up")
		}
	}
}

func TestPartialAndOversizedFiles(t *testing.T) {
	h := fixture(t)
	g := pairForTest(t, h)
	r := h.request("/file", g, "123")
	r.Header.Set("X-Name", "x.txt")
	r.ContentLength = maxFile + 1
	h.do(t, r, 413)
	r.ContentLength = 3
	r.Body = io.NopCloser(strings.NewReader("1"))
	h.do(t, r, 400)
	entries, err := os.ReadDir(h.dir)
	if err != nil || len(entries) > 0 || len(h.files) > 0 || h.reserved != 0 {
		t.Fatal("incomplete upload retained")
	}
}
