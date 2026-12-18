package main

import (
	"fmt"
	"io"
	"mime"
	"net/http"
	"net/url"
	"os"
	"path"
	"strings"
	"time"
	"unicode"
)

// The sender's filename is only a display label, never a filesystem path.
func filename(raw string) string {
	name, err := url.PathUnescape(raw)
	if err != nil {
		return ""
	}
	name = path.Base(strings.ReplaceAll(name, "\\", "/"))
	name = strings.Map(func(c rune) rune {
		if unicode.IsControl(c) || unicode.Is(unicode.Cf, c) || strings.ContainsRune("<>:\"|?*", c) {
			return '_'
		}
		return c
	}, name)
	if len(name) > 512 {
		return ""
	}
	return strings.Trim(name, " .")
}

func (h *hub) upload(w http.ResponseWriter, r *http.Request) {
	key := r.Header.Get("X-Relay")
	name := filename(r.Header.Get("X-Name"))
	size := r.ContentLength
	if name == "" || size < 0 || size > maxFile {
		http.Error(w, "Confira o nome e o limite de 512 MiB por arquivo.", 413)
		return
	}
	h.mu.Lock()
	h.expire(time.Now())
	if !h.authorized(r, key) || !h.approved {
		h.mu.Unlock()
		w.WriteHeader(403)
		return
	}
	used := h.reserved
	for _, f := range h.files {
		used += f.Size
	}
	if used+size > capacity || len(h.files)+h.uploads >= 50 || h.uploads >= 2 {
		h.mu.Unlock()
		http.Error(w, "Caixa cheia ou ocupada. Remova itens recebidos e tente novamente.", 409)
		return
	}
	peer := h.peer
	h.reserved += size
	h.uploads++
	h.mu.Unlock()
	defer func() { h.mu.Lock(); h.reserved -= size; h.uploads--; h.mu.Unlock() }()

	f, err := os.CreateTemp(h.dir, "part-")
	if err != nil {
		w.WriteHeader(500)
		return
	}
	kept := false
	defer func() {
		if !kept {
			os.Remove(f.Name())
		}
	}()
	n, err := io.Copy(f, http.MaxBytesReader(w, r.Body, size))
	closeErr := f.Close()
	if err != nil || closeErr != nil || n != size || r.Context().Err() != nil {
		w.WriteHeader(400)
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if !h.approved || h.peer != peer {
		w.WriteHeader(409)
		return
	}
	h.add(&item{Name: name, Size: n, path: f.Name(), from: key})
	kept = true
	w.WriteHeader(201)
}

func (h *hub) save(w http.ResponseWriter, r *http.Request) {
	if r.ParseForm() != nil {
		w.WriteHeader(400)
		return
	}
	key, id := r.PostForm.Get("key"), r.PostForm.Get("id")
	h.mu.Lock()
	h.expire(time.Now())
	var target *item
	if h.approved && h.authorized(r, key) {
		for _, f := range h.files {
			if f.ID == id && f.from != key && f.path != "" {
				target = f
				break
			}
		}
	}
	h.mu.Unlock()
	if target == nil {
		w.WriteHeader(404)
		return
	}
	f, err := os.Open(target.path)
	if err != nil {
		w.WriteHeader(410)
		return
	}
	defer f.Close()
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": target.Name}))
	w.Header().Set("Content-Length", fmt.Sprint(target.Size))
	io.Copy(w, f)
}
