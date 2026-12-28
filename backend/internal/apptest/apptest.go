//go:build integration

// Package apptest drives the whole API against a real, migrated, disposable database.
package apptest

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"log/slog"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"financial-system/backend/internal/app"
	"financial-system/backend/internal/platform/config"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/mail"
)

const (
	Origin   = "http://app.test"
	Password = "correct horse battery"
)

func init() {
	gin.SetMode(gin.TestMode)
	slog.SetDefault(slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: slog.LevelError})))
}

type Server struct {
	Handler *gin.Engine
	DB      *gorm.DB // may do everything, to prepare and to look
	API     *gorm.DB // the connections of the API itself
	Mail    *Mailbox
}

// Mailbox keeps the messages instead of sending them.
type Mailbox struct{ sent chan mail.Message }

func (m *Mailbox) Send(_ context.Context, message mail.Message) error {
	m.sent <- message
	return nil
}

// Next waits for the next message.
func (m *Mailbox) Next(t testing.TB) mail.Message {
	t.Helper()
	select {
	case message := <-m.sent:
		return message
	case <-time.After(5 * time.Second):
		t.Fatal("no message was sent")
		return mail.Message{}
	}
}

// Empty is true when nothing arrives for a moment.
func (m *Mailbox) Empty() bool {
	select {
	case <-m.sent:
		return false
	case <-time.After(200 * time.Millisecond):
		return true
	}
}

// Start needs TEST_DATABASE_URL to name a migrated database that holds nothing of value.
// Tests run side by side, because every one has its own people.
func Start(t testing.TB) *Server {
	t.Helper()
	return StartAt(t, time.Now)
}

// StartAt chooses what time it is for the rules about days.
func StartAt(t testing.TB, now func() time.Time) *Server {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Fatal("TEST_DATABASE_URL is required")
	}
	if test, ok := t.(*testing.T); ok {
		test.Parallel()
	}
	join := "?"
	if strings.Contains(url, "?") {
		join = "&"
	}
	// The API gets no more rights than in production, so a missing grant fails a test.
	limited := open(t, url+join+"role=finance_identity", 3)
	pool, err := limited.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = pool.Close() })
	mailbox := &Mailbox{sent: make(chan mail.Message, 100)}
	handler, err := app.NewWith(config.Config{Env: "test", AllowedOrigin: Origin, SecretKey: make([]byte, 32)}, limited, now, mailbox)
	if err != nil {
		t.Fatal(err)
	}
	return &Server{Handler: handler, API: limited, DB: owner(t, url), Mail: mailbox}
}

func open(t testing.TB, url string, connections int) *gorm.DB {
	t.Helper()
	db, err := database.Open(context.Background(), url) // the shared pool outlives this test
	if err != nil {
		t.Fatal(err)
	}
	pool, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	pool.SetMaxOpenConns(connections)
	return db
}

var shared struct {
	sync.Mutex
	db *gorm.DB
}

// owner is one pool for all tests of a package. PostgreSQL has room for about a hundred connections.
func owner(t testing.TB, url string) *gorm.DB {
	t.Helper()
	shared.Lock()
	defer shared.Unlock()
	if shared.db == nil {
		shared.db = open(t, url, 3)
	}
	return shared.db
}

// Client is one device: its own address and its own cookies.
type Client struct {
	Email   string
	Cookies map[string]string
	Header  http.Header
	server  *Server
	address string
}

func (s *Server) Client() *Client {
	random := make([]byte, 3)
	_, _ = rand.Read(random)
	return &Client{
		Cookies: map[string]string{}, server: s,
		address: fmt.Sprintf("10.%d.%d.%d:1000", random[0], random[1], random[2]),
		Header:  http.Header{"X-Requested-With": {"app"}, "Origin": {Origin}},
	}
}

func Email() string { return strings.ToLower(rand.Text()) + "@example.com" }

// User is a new, signed-in person who is removed after the test.
func (s *Server) User(t testing.TB) *Client {
	t.Helper()
	client := s.Client()
	client.Email = Email()
	client.Must(t, http.StatusCreated, "POST", "/auth/register", map[string]any{"name": "Asha", "email": client.Email, "password": Password})
	t.Cleanup(func() { s.DB.Exec("DELETE FROM users WHERE email = ?", client.Email) })
	return client
}

type Reply struct {
	Status int
	Body   []byte
	Data   map[string]any
	Header http.Header
}

func (r Reply) error() map[string]any {
	var body struct {
		Error map[string]any `json:"error"`
	}
	_ = json.Unmarshal(r.Body, &body)
	return body.Error
}

func (r Reply) Message() string {
	message, _ := r.error()["message"].(string)
	return message
}

func (r Reply) Field(name string) string {
	fields, _ := r.error()["fields"].(map[string]any)
	message, _ := fields[name].(string)
	return message
}

// Into reads the data part of the answer.
func (r Reply) Into(t testing.TB, target any) {
	t.Helper()
	if err := json.Unmarshal(r.Body, &struct {
		Data any `json:"data"`
	}{target}); err != nil {
		t.Fatalf("read %s: %v", r.Body, err)
	}
}

func (c *Client) Do(method, path string, body any) Reply {
	var payload bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&payload).Encode(body); err != nil {
			panic(err)
		}
	}
	return c.send(method, path, &payload, "")
}

func (c *Client) send(method, path string, payload *bytes.Buffer, contentType string) Reply {
	req := httptest.NewRequest(method, "/api/v1"+path, payload)
	req.RemoteAddr = c.address
	req.Header = c.Header.Clone()
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	for name, value := range c.Cookies {
		req.AddCookie(&http.Cookie{Name: name, Value: value})
	}
	recorder := httptest.NewRecorder()
	c.server.Handler.ServeHTTP(recorder, req)
	result := recorder.Result()
	defer result.Body.Close()
	for _, cookie := range result.Cookies() {
		if cookie.MaxAge < 0 {
			delete(c.Cookies, cookie.Name)
		} else {
			c.Cookies[cookie.Name] = cookie.Value
		}
	}
	reply := Reply{Status: recorder.Code, Body: recorder.Body.Bytes(), Header: result.Header}
	var data struct {
		Data map[string]any `json:"data"`
	}
	_ = json.Unmarshal(reply.Body, &data)
	reply.Data = data.Data
	return reply
}

// Upload sends one file as a form.
func (c *Client) Upload(path string, fields map[string]string, content []byte) Reply {
	var payload bytes.Buffer
	form := multipart.NewWriter(&payload)
	for name, value := range fields {
		_ = form.WriteField(name, value)
	}
	part, err := form.CreateFormFile("file", "any-name.exe")
	if err != nil {
		panic(err)
	}
	_, _ = part.Write(content)
	_ = form.Close()
	return c.send("POST", path, &payload, form.FormDataContentType())
}

func (c *Client) Must(t testing.TB, status int, method, path string, body any) Reply {
	t.Helper()
	reply := c.Do(method, path, body)
	if reply.Status != status {
		t.Fatalf("%s %s: status %d, want %d: %s", method, path, reply.Status, status, reply.Body)
	}
	return reply
}
