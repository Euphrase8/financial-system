//go:build integration

package app_test

import (
	"crypto/rand"
	"encoding/hex"
	"strings"
	"testing"

	"financial-system/backend/internal/apptest"
)

type body = map[string]any

func newID() string {
	raw := make([]byte, 16)
	_, _ = rand.Read(raw)
	raw[6], raw[8] = raw[6]&0x0f|0x40, raw[8]&0x3f|0x80
	text := hex.EncodeToString(raw)
	return strings.Join([]string{text[:8], text[8:12], text[12:16], text[16:20], text[20:]}, "-")
}

const (
	day    = "2026-12-01"
	moment = "2026-12-01T10:00:00+03:00"
)

// TestEveryRecordIsPrivate walks the real list of routes, so a new one cannot be forgotten: it fails
// until its line is added here.
func TestEveryRecordIsPrivate(t *testing.T) {
	server := apptest.Start(t)
	asha, juma := server.User(t), server.User(t)

	account := func(owner *apptest.Client) string {
		id := newID()
		owner.Must(t, 201, "POST", "/accounts", body{"client_id": id, "name": "M-Pesa", "kind": "mobile", "provider": "mpesa", "opening_balance": 100000000, "opening_on": "2026-01-01"})
		return id
	}
	hers, his := account(asha), account(juma)
	category := func(owner *apptest.Client) string {
		var list []struct{ ID, Direction string }
		owner.Must(t, 200, "GET", "/categories", nil).Into(t, &list)
		for _, one := range list {
			if one.Direction == "out" {
				return one.ID
			}
		}
		t.Fatal("no category")
		return ""
	}
	expense := func(account, category string) body {
		return body{"client_id": newID(), "type": "expense", "amount": 100000, "fee": 0, "account_id": account, "category_id": category, "occurred_at": moment, "source": "manual"}
	}
	id := func(reply apptest.Reply) string { text, _ := reply.Data["id"].(string); return text }
	entry := id(asha.Must(t, 201, "POST", "/transactions", expense(hers, category(asha))))
	question := body{"client_id": newID(), "title": "Phone", "amount": 1000000}
	if reply := asha.Do("POST", "/forecast/checks", question); reply.Status != 201 {
		t.Fatalf("question: %s", reply.Body)
	}
	var checks []struct{ ID string }
	asha.Must(t, 200, "GET", "/forecast/checks", nil).Into(t, &checks)
	asha.Must(t, 200, "POST", "/capture/sms", body{"text": "Hello from the shop, your order is ready"})
	var messages []struct{ ID string }
	asha.Must(t, 200, "GET", "/capture/messages", nil).Into(t, &messages)
	file := asha.Upload("/attachments", map[string]string{"client_id": newID(), "transaction_id": entry}, []byte("%PDF-1.4\n%%EOF"))
	var devices []struct{ ID string }
	asha.Must(t, 200, "GET", "/me/devices", nil).Into(t, &devices)
	var passkey string
	server.DB.Raw(`INSERT INTO passkeys (user_id, credential_id, credential, name) SELECT id, sha256(email::bytea), '{}', 'Phone' FROM users WHERE email = ? RETURNING id`, asha.Email).Scan(&passkey)
	var pin string
	server.DB.Raw(`INSERT INTO device_pins (user_id, token_hash, pin_check, name) SELECT id, sha256(email::bytea), sha256(email::bytea), 'Phone' FROM users WHERE email = ? RETURNING id`, asha.Email).Scan(&pin)
	if len(checks) == 0 || pin == "" || len(messages) == 0 || file.Status != 201 || passkey == "" {
		t.Fatalf("not everything was made: %d %d %s", len(checks), len(messages), file.Body)
	}

	pay := body{"client_id": newID(), "account_id": his, "amount": 100, "fee": 0, "occurred_at": moment}
	move := body{"client_id": newID(), "account_id": his, "amount": 100}
	records := map[string]string{
		"/accounts": hers, "/categories": category(asha), "/transactions": entry,
		"/plan/items":  id(asha.Must(t, 201, "POST", "/plan/items", body{"client_id": newID(), "title": "Rent", "kind": "bill", "amount": 1000, "category_id": category(asha), "schedule": "monthly", "due_day": 5, "starts_on": "2026-12-01"})),
		"/goals":       id(asha.Must(t, 201, "POST", "/goals", body{"client_id": newID(), "name": "Emergency", "target": 1000000})),
		"/investments": id(asha.Must(t, 201, "POST", "/investments", body{"client_id": newID(), "title": "Land", "kind": "land"})),
		"/debts":       id(asha.Must(t, 201, "POST", "/debts", body{"client_id": newID(), "person": "Neema", "direction": "lent", "amount": 1000, "account_id": hers, "occurred_at": moment})),
		"/forecast":    checks[0].ID, "/capture": messages[0].ID, "/attachments": id(file),
		"/me/devices": devices[0].ID, "/me/passkeys": passkey, "/me/pins": pin,
	}
	bodies := map[string]body{
		"PATCH /accounts/:id":               {"name": "Mine"},
		"POST /accounts/:id/checks":         {"client_id": newID(), "actual": 1},
		"POST /accounts/:id/checks/adjust":  {"client_id": newID()},
		"PATCH /categories/:id":             {"name": "Mine"},
		"GET /transactions/:id":             nil,
		"PUT /transactions/:id":             expense(his, category(juma)),
		"POST /transactions/:id/void":       {"client_id": newID()},
		"PATCH /plan/items/:id":             {"title": "Mine"},
		"POST /plan/items/:id/skip":         {"period": "2026-12"},
		"DELETE /plan/items/:id/skip":       {"period": "2026-12"},
		"GET /goals/:id":                    nil,
		"PATCH /goals/:id":                  {"name": "Mine"},
		"POST /goals/:id/moves":             move,
		"GET /investments/:id":              nil,
		"PATCH /investments/:id":            {"title": "Mine"},
		"POST /investments/:id/payments":    pay,
		"POST /investments/:id/returns":     pay,
		"POST /investments/:id/valuations":  {"valued_on": day, "value": 1},
		"POST /investments/:id/moves":       move,
		"PATCH /debts/:id":                  {"person": "Mine"},
		"POST /debts/:id/repayments":        pay,
		"DELETE /forecast/checks/:id":       nil,
		"POST /capture/messages/:id/ignore": nil,
		"POST /capture/messages/:id/link":   {"transaction_id": entry},
		"GET /attachments/:id":              nil,
		"DELETE /attachments/:id":           nil,
		"DELETE /me/devices/:id":            nil,
		"DELETE /me/passkeys/:id":           nil,
		"DELETE /me/pins/:id":               nil,
	}
	before := asha.Must(t, 200, "GET", "/transactions?corrections=true", nil).Body

	stranger := server.Client()
	tried := 0
	for _, one := range server.Handler.Routes() {
		path, isAPI := strings.CutPrefix(one.Path, "/api/v1")
		if !isAPI || (strings.HasPrefix(path, "/auth/") && path != "/auth/sign-out") {
			continue
		}
		if reply := stranger.Do(one.Method, strings.NewReplacer(":id", newID(), ":type", "account").Replace(path), nil); reply.Status != 401 {
			t.Errorf("%s %s without a session: %d", one.Method, path, reply.Status)
		}
		prefix, _, named := strings.Cut(path, "/:id")
		if !named {
			continue
		}
		send, listed := bodies[one.Method+" "+path]
		record := records[prefix]
		if record == "" { // /forecast/checks and /capture/messages
			record = records[prefix[:strings.LastIndex(prefix, "/")]]
		}
		if !listed || record == "" {
			t.Errorf("%s %s is not tried yet. Add it to this test.", one.Method, path)
			continue
		}
		var payload any
		if send != nil {
			payload = send
		}
		if reply := juma.Do(one.Method, strings.Replace(path, ":id", record, 1), payload); reply.Status != 404 {
			t.Errorf("%s %s with the record of another person: %d %s", one.Method, path, reply.Status, reply.Body)
		}
		tried++
	}
	if tried != len(bodies) {
		t.Errorf("tried %d routes, %d are listed", tried, len(bodies))
	}
	if after := asha.Must(t, 200, "GET", "/transactions?corrections=true", nil).Body; string(after) != string(before) {
		t.Error("something of hers changed")
	}
}
