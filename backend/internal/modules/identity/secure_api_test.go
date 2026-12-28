//go:build integration

package identity_test

import (
	"crypto/hmac"
	"crypto/sha1" //nolint:gosec // what authenticator apps use
	"encoding/base32"
	"encoding/binary"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"financial-system/backend/internal/apptest"
)

func tokenIn(t *testing.T, text string) string {
	t.Helper()
	_, after, found := strings.Cut(text, "#token=")
	if !found {
		t.Fatalf("no link in %q", text)
	}
	token, _, _ := strings.Cut(after, "\n")
	return token
}

// appCode is a second implementation, as an authenticator app has.
func appCode(t *testing.T, secret string, periods int64) string {
	t.Helper()
	key, err := base32.StdEncoding.WithPadding(base32.NoPadding).DecodeString(secret)
	if err != nil {
		t.Fatal(err)
	}
	mac := hmac.New(sha1.New, key)
	_ = binary.Write(mac, binary.BigEndian, time.Now().Unix()/30+periods)
	sum := mac.Sum(nil)
	at := sum[19] & 15
	return fmt.Sprintf("%06d", (binary.BigEndian.Uint32(sum[at:at+4])&0x7fffffff)%1000000)
}

func TestVerifyEmail(t *testing.T) {
	server := apptest.Start(t)
	asha := server.User(t)
	message := server.Mail.Next(t)
	if message.To != asha.Email || !strings.Contains(message.Text, apptest.Origin+"/auth/verify-email#token=") {
		t.Fatalf("message %+v", message)
	}
	if asha.Must(t, 200, "GET", "/me", nil).Data["email_verified"] != false {
		t.Error("the email is confirmed too early")
	}
	asha.Must(t, 204, "POST", "/me/email/verify", nil)
	newest := tokenIn(t, server.Mail.Next(t).Text)
	visitor := server.Client()
	visitor.Must(t, 409, "POST", "/auth/verify-email", map[string]any{"token": tokenIn(t, message.Text)})
	visitor.Must(t, 204, "POST", "/auth/verify-email", map[string]any{"token": newest})
	visitor.Must(t, 409, "POST", "/auth/verify-email", map[string]any{"token": newest})
	if asha.Must(t, 200, "GET", "/me", nil).Data["email_verified"] != true {
		t.Error("the email is not confirmed")
	}
	asha.Must(t, 204, "POST", "/me/email/verify", nil)
	if !server.Mail.Empty() {
		t.Error("a confirmed email got another link")
	}
}

func TestResetPassword(t *testing.T) {
	server := apptest.Start(t)
	asha := server.User(t)
	verify := tokenIn(t, server.Mail.Next(t).Text)
	visitor := server.Client()

	unknown := visitor.Must(t, 204, "POST", "/auth/forgot-password", map[string]any{"email": apptest.Email()})
	known := visitor.Must(t, 204, "POST", "/auth/forgot-password", map[string]any{"email": strings.ToUpper(asha.Email)})
	if string(unknown.Body) != string(known.Body) {
		t.Error("the answer tells whether the email exists")
	}
	message := server.Mail.Next(t)
	if message.To != asha.Email || !server.Mail.Empty() {
		t.Error("exactly one message must go to the owner")
	}
	token := tokenIn(t, message.Text)
	next := "another long password"
	visitor.Must(t, 422, "POST", "/auth/reset-password", map[string]any{"token": token, "password": "short"})
	visitor.Must(t, 409, "POST", "/auth/reset-password", map[string]any{"token": verify, "password": next})
	visitor.Must(t, 204, "POST", "/auth/reset-password", map[string]any{"token": token, "password": next})
	visitor.Must(t, 409, "POST", "/auth/reset-password", map[string]any{"token": token, "password": next})
	asha.Must(t, 401, "GET", "/me", nil)
	visitor.Must(t, 401, "POST", "/auth/sign-in", map[string]any{"email": asha.Email, "password": apptest.Password})
	visitor.Must(t, 200, "POST", "/auth/sign-in", map[string]any{"email": asha.Email, "password": next})

	// A link that waited too long.
	visitor.Must(t, 204, "POST", "/auth/forgot-password", map[string]any{"email": asha.Email})
	old := tokenIn(t, server.Mail.Next(t).Text)
	server.DB.Exec("UPDATE one_time_codes SET expires_at = now() - interval '1 minute' WHERE user_id = (SELECT id FROM users WHERE email = ?)", asha.Email)
	visitor.Must(t, 409, "POST", "/auth/reset-password", map[string]any{"token": old, "password": next})

	// The fourth message within an hour is not sent, and the answer does not say so.
	for range 3 {
		visitor.Must(t, 204, "POST", "/auth/forgot-password", map[string]any{"email": asha.Email})
	}
	server.Mail.Next(t)
	if !server.Mail.Empty() {
		t.Error("too many messages")
	}
}

func TestTwoStep(t *testing.T) {
	server := apptest.Start(t)
	asha := server.User(t)
	other := server.Client()
	signIn := map[string]any{"email": asha.Email, "password": apptest.Password}
	other.Must(t, 200, "POST", "/auth/sign-in", signIn)

	asha.Must(t, 422, "POST", "/me/two-step", map[string]any{"password": "not the password"})
	secret, _ := asha.Must(t, 200, "POST", "/me/two-step", map[string]any{"password": apptest.Password}).Data["secret"].(string)
	server.Client().Must(t, 200, "POST", "/auth/sign-in", signIn) // not on yet
	asha.Must(t, 422, "POST", "/me/two-step/confirm", map[string]any{"code": "abcdef"})
	first := appCode(t, secret, 0)
	var on struct {
		Codes []string `json:"recovery_codes"`
	}
	asha.Must(t, 200, "POST", "/me/two-step/confirm", map[string]any{"code": first}).Into(t, &on)
	if len(on.Codes) != 10 {
		t.Fatalf("recovery codes %v", on.Codes)
	}
	other.Must(t, 401, "GET", "/me", nil)
	asha.Must(t, 409, "POST", "/me/two-step", map[string]any{"password": apptest.Password})
	if asha.Must(t, 200, "GET", "/me", nil).Data["two_step"] != true {
		t.Error("two-step sign-in is not on")
	}

	challenge := func(client *apptest.Client) string {
		reply := client.Must(t, 200, "POST", "/auth/sign-in", signIn)
		if reply.Data["status"] != "code_required" || len(client.Cookies) != 0 {
			t.Fatalf("the password alone was enough: %s", reply.Body)
		}
		text, _ := reply.Data["challenge"].(string)
		return text
	}
	verify := func(client *apptest.Client, status int, challenge, code string) {
		t.Helper()
		client.Must(t, status, "POST", "/auth/verify", map[string]any{"challenge": challenge, "code": code})
	}
	phone := server.Client()
	open := challenge(phone)
	verify(phone, 422, open, first) // used before
	verify(phone, 200, open, appCode(t, secret, 1))
	phone.Must(t, 200, "GET", "/me", nil)
	verify(server.Client(), 401, open, appCode(t, secret, 1)) // the challenge is used up

	lost := server.Client()
	open = challenge(lost)
	verify(lost, 200, open, strings.ToUpper(on.Codes[0]))
	open = challenge(server.Client())
	verify(server.Client(), 422, open, on.Codes[0])
	for range 4 {
		verify(server.Client(), 422, open, "000000")
	}
	verify(server.Client(), 401, open, on.Codes[1]) // five tries are over

	export := asha.Must(t, 200, "GET", "/me/export", nil)
	if strings.Contains(string(export.Body), secret) || strings.Contains(string(export.Body), "two_step_secret") {
		t.Error("the export holds the secret")
	}
	asha.Must(t, 422, "DELETE", "/me/two-step", map[string]any{"password": "wrong"})
	asha.Must(t, 204, "DELETE", "/me/two-step", map[string]any{"password": apptest.Password})
	again := server.Client()
	again.Must(t, 200, "POST", "/auth/sign-in", signIn)
	again.Must(t, 200, "GET", "/me", nil)
}

func TestDevices(t *testing.T) {
	server := apptest.Start(t)
	asha, juma := server.User(t), server.User(t)
	phone := server.Client()
	phone.Header.Set("User-Agent", "Mozilla/5.0 (Linux; Android 14) Chrome/126.0 Mobile")
	phone.Must(t, 200, "POST", "/auth/sign-in", map[string]any{"email": asha.Email, "password": apptest.Password})
	var list []struct {
		ID, Name string
		Current  bool
	}
	asha.Must(t, 200, "GET", "/me/devices", nil).Into(t, &list)
	if len(list) != 2 || !list[0].Current || list[1].Current || list[1].Name != "Chrome on Android" {
		t.Fatalf("devices %+v", list)
	}
	juma.Must(t, http.StatusNotFound, "DELETE", "/me/devices/"+list[1].ID, nil)
	phone.Must(t, 200, "GET", "/me", nil)
	asha.Must(t, 204, "DELETE", "/me/devices/"+list[1].ID, nil)
	phone.Must(t, 401, "GET", "/me", nil)
	asha.Must(t, 404, "DELETE", "/me/devices/"+list[1].ID, nil)
	asha.Must(t, 200, "GET", "/me", nil)
}

// The whole round with a device runs in the browser tests, where Edge plays the device.
func TestPasskeysRefuse(t *testing.T) {
	server := apptest.Start(t)
	asha, juma := server.User(t), server.User(t)
	asha.Must(t, 422, "POST", "/me/passkeys/start", map[string]any{"password": "wrong"})
	question := asha.Must(t, 200, "POST", "/me/passkeys/start", map[string]any{"password": apptest.Password}).Data["question"]
	answer := map[string]any{"question": question, "credential": map[string]any{"id": "x"}}
	juma.Must(t, 409, "POST", "/me/passkeys/finish", answer)
	asha.Must(t, 409, "POST", "/me/passkeys/finish", answer)

	visitor := server.Client()
	open := visitor.Must(t, 200, "POST", "/auth/passkey/start", nil).Data["question"]
	visitor.Must(t, 401, "POST", "/auth/passkey/finish", map[string]any{"question": open, "credential": map[string]any{}})
	visitor.Must(t, 401, "POST", "/auth/passkey/finish", map[string]any{"question": question, "credential": map[string]any{}})

	var id string
	if err := server.DB.Raw(`INSERT INTO passkeys (user_id, credential_id, credential, name) SELECT id, sha256(email::bytea), '{}', 'Phone' FROM users WHERE email = ? RETURNING id`, asha.Email).Scan(&id).Error; err != nil {
		t.Fatal(err)
	}
	juma.Must(t, 404, "DELETE", "/me/passkeys/"+id, nil)
	asha.Must(t, 204, "DELETE", "/me/passkeys/"+id, nil)
	asha.Must(t, 404, "DELETE", "/me/passkeys/"+id, nil)
}
