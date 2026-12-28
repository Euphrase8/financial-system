//go:build integration

package identity_test

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"testing"

	"gorm.io/gorm"

	"financial-system/backend/internal/apptest"
	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/platform/database"
)

type body = map[string]any

func credentials(email, password string) body { return body{"email": email, "password": password} }

func TestSessionLife(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	if name := user.Must(t, 200, "GET", "/me", nil).Data["name"]; name != "Asha" {
		t.Fatalf("name = %v", name)
	}
	first := user.Cookies["session"]
	stolen := server.Client()
	stolen.Cookies["session"] = first

	user.Must(t, 200, "POST", "/auth/sign-in", credentials(strings.ToUpper(user.Email), apptest.Password))
	if user.Cookies["session"] == first {
		t.Fatal("signing in must replace the session")
	}
	stolen.Must(t, 401, "GET", "/me", nil)

	kept := user.Cookies["session"]
	user.Must(t, 204, "POST", "/auth/sign-out", nil)
	user.Must(t, 401, "GET", "/me", nil)
	user.Cookies["session"] = kept
	user.Must(t, 401, "GET", "/me", nil)
}

func TestExpiredSessionIsRefusedAndUseExtendsIt(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	const own = "user_id = (SELECT id FROM users WHERE email = ?)"
	server.DB.Exec("UPDATE sessions SET last_seen_at = now() - interval '2 days', expires_at = now() + interval '1 day' WHERE "+own, user.Email)
	user.Must(t, 200, "GET", "/me", nil)
	var days int
	server.DB.Raw("SELECT extract(day FROM expires_at - now())::int FROM sessions WHERE "+own, user.Email).Scan(&days)
	if days < 89 {
		t.Fatalf("session ends in %d days, want 90", days)
	}
	server.DB.Exec("UPDATE sessions SET expires_at = now() - interval '1 second' WHERE "+own, user.Email)
	user.Must(t, 401, "GET", "/me", nil)
}

func TestFailedSignInsLookTheSameAndAreLimited(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	device := server.Client()

	wrong := device.Must(t, 401, "POST", "/auth/sign-in", credentials(user.Email, "not the password"))
	unknown := device.Must(t, 401, "POST", "/auth/sign-in", credentials(apptest.Email(), "not the password"))
	if wrong.Message() == "" || wrong.Message() != unknown.Message() {
		t.Fatalf("answers differ: %q and %q", wrong.Message(), unknown.Message())
	}
	for range 9 {
		device.Must(t, 401, "POST", "/auth/sign-in", credentials(user.Email, "not the password"))
	}
	device.Must(t, 429, "POST", "/auth/sign-in", credentials(user.Email, apptest.Password))
	server.Client().Must(t, 200, "POST", "/auth/sign-in", credentials(user.Email, apptest.Password))
}

func TestRegistrationChecksAndLimit(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	device := server.Client()

	bad := device.Must(t, 422, "POST", "/auth/register", body{"name": " ", "email": "x", "password": "short"})
	for _, field := range []string{"name", "email", "password"} {
		if bad.Field(field) == "" {
			t.Errorf("no message for %s", field)
		}
	}
	device.Must(t, 422, "POST", "/auth/register", body{"name": "A", "email": apptest.Email(), "password": strings.Repeat("a", 73)})
	device.Must(t, 400, "POST", "/auth/register", body{"name": "A", "email": apptest.Email(), "password": apptest.Password, "admin": true})

	taken := body{"name": "B", "email": user.Email, "password": apptest.Password}
	for range 5 {
		if reply := device.Must(t, 409, "POST", "/auth/register", taken); reply.Field("email") == "" {
			t.Fatal("the email field needs the message")
		}
	}
	device.Must(t, 429, "POST", "/auth/register", taken)
}

func TestWritesFromOtherSitesAreRefused(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	user.Header.Del("X-Requested-With")
	user.Must(t, 403, "PATCH", "/me", body{"daily_limit": 1})
	user.Header.Set("X-Requested-With", "app")
	user.Header.Set("Origin", "https://evil.example")
	user.Must(t, 403, "PATCH", "/me", body{"daily_limit": 1})
	user.Must(t, 403, "POST", "/auth/sign-in", credentials(user.Email, apptest.Password))
}

func TestCookieIsProtectedAndNotStored(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	header := user.Must(t, 200, "GET", "/me", nil).Header.Get("Set-Cookie")
	for _, part := range []string{"HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=7776000"} {
		if !strings.Contains(header, part) {
			t.Errorf("cookie %q has no %s", header, part)
		}
	}
	token := user.Cookies["session"]
	raw, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil || len(raw) != 32 {
		t.Fatalf("token holds %d bytes, %v", len(raw), err)
	}
	var stored []byte
	server.DB.Raw("SELECT token_hash FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = ?)", user.Email).Row().Scan(&stored)
	sum := sha256.Sum256([]byte(token))
	if !bytes.Equal(stored, sum[:]) || bytes.Equal(stored, raw) || bytes.Equal(stored, []byte(token)) {
		t.Fatal("only the SHA-256 of the cookie may be stored")
	}
}

func TestSettingsAreKept(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	user.Must(t, 200, "PATCH", "/me", body{"name": "Asha Juma", "daily_limit": 1500000, "emergency_minimum": 30000000, "setup_completed": true})
	me := user.Must(t, 200, "GET", "/me", nil).Data
	if me["name"] != "Asha Juma" || me["daily_limit"] != 1500000.0 || me["emergency_minimum"] != 30000000.0 || me["setup_completed_at"] == nil {
		t.Fatalf("got %v", me)
	}
	if me["currency"] != "TZS" || me["time_zone"] != "Africa/Dar_es_Salaam" {
		t.Fatalf("defaults: %v", me)
	}
	finished := me["setup_completed_at"]
	if again := user.Must(t, 200, "PATCH", "/me", body{"setup_completed": true}).Data["setup_completed_at"]; again != finished {
		t.Fatal("setup is finished once")
	}
	user.Must(t, 422, "PATCH", "/me", body{"daily_limit": -1})
	user.Must(t, 400, "PATCH", "/me", body{"daily_limit": 1.5})
	user.Must(t, 400, "PATCH", "/me", body{"email": "other@example.com"})
}

func TestPasswordChangeSignsOutOtherDevices(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	other := server.Client()
	other.Must(t, 200, "POST", "/auth/sign-in", credentials(user.Email, apptest.Password))

	if user.Must(t, 422, "POST", "/me/password", body{"current": "wrong", "new": "a much longer one"}).Field("current") == "" {
		t.Fatal("the current password needs the message")
	}
	user.Must(t, 422, "POST", "/me/password", body{"current": apptest.Password, "new": "short"})
	user.Must(t, 204, "POST", "/me/password", body{"current": apptest.Password, "new": "a much longer one"})
	user.Must(t, 200, "GET", "/me", nil)
	other.Must(t, 401, "GET", "/me", nil)
	other.Must(t, 401, "POST", "/auth/sign-in", credentials(user.Email, apptest.Password))
	other.Must(t, 200, "POST", "/auth/sign-in", credentials(user.Email, "a much longer one"))
}

func TestExportAndDelete(t *testing.T) {
	server := apptest.Start(t)
	user := server.User(t)
	file := user.Must(t, 200, "GET", "/me/export", nil)
	var content struct {
		Profile body   `json:"profile"`
		History []body `json:"account_history"`
	}
	if err := json.Unmarshal(file.Body, &content); err != nil {
		t.Fatal(err)
	}
	if content.Profile["email"] != user.Email || len(content.History) != 2 || bytes.Contains(file.Body, []byte("$2a$")) {
		t.Fatalf("export: %s", file.Body)
	}

	user.Must(t, 422, "DELETE", "/me", body{"password": "wrong"})
	user.Must(t, 204, "DELETE", "/me", body{"password": apptest.Password})
	user.Must(t, 401, "GET", "/me", nil)
	var left int64
	server.DB.Raw("SELECT count(*) FROM users WHERE email = ?", user.Email).Scan(&left)
	if left != 0 {
		t.Fatal("the account is still there")
	}
}

func TestOneUserCannotSeeAnother(t *testing.T) {
	server := apptest.Start(t)
	first, second := server.User(t), server.User(t)
	firstID := first.Must(t, 200, "GET", "/me", nil).Data["id"].(string)

	err := database.InUserTx(context.Background(), server.DB, firstID, false, func(tx *gorm.DB) error {
		var emails []string
		if err := tx.Raw("SELECT email FROM users").Scan(&emails).Error; err != nil {
			return err
		}
		if len(emails) != 1 || emails[0] != first.Email {
			t.Errorf("first user sees %v", emails)
		}
		settings, err := identity.LoadSettings(t.Context(), tx)
		if err != nil {
			return err
		}
		if _, err := settings.Location(); err != nil {
			t.Error(err)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	refused := database.InUserTx(context.Background(), server.DB, firstID, false, func(tx *gorm.DB) error {
		return tx.Exec("SELECT password_hash FROM users").Error
	})
	if refused == nil {
		t.Error("the application role must not read password hashes")
	}
	second.Must(t, 200, "GET", "/me", nil)
}

// A failing hook must leave no half-made account.
func TestRegistrationIsAllOrNothing(t *testing.T) {
	server := apptest.Start(t)
	service, err := identity.NewService(server.DB, identity.Options{})
	if err != nil {
		t.Fatal(err)
	}
	service.OnRegistered(func(context.Context, *gorm.DB, string) error { return errors.New("no categories") })
	email := apptest.Email()
	if _, err := service.Register(t.Context(), identity.Visit{Address: "address"}, identity.RegisterRequest{Name: "A", Email: email, Password: apptest.Password}); err == nil {
		t.Fatal("want the hook's error")
	}
	server.Client().Must(t, http.StatusUnauthorized, "POST", "/auth/sign-in", credentials(email, apptest.Password))
}
