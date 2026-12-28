//go:build integration

package ledger_test

import (
	"crypto/rand"
	"fmt"
	"testing"
	"time"

	"financial-system/backend/internal/apptest"
)

type body = map[string]any

func newID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}

const tzs = 100 // minor units in one shilling

func daysAgo(days int) string {
	return time.Now().AddDate(0, 0, -days).UTC().Format(time.RFC3339)
}

// wallet is a person with helpers for the ledger.
type wallet struct {
	*apptest.Client
	categories map[string]string // "out Food" to its ID
}

func newWallet(t *testing.T, server *apptest.Server) wallet {
	t.Helper()
	w := wallet{server.User(t), map[string]string{}}
	var list []struct{ ID, Name, Direction string }
	w.Must(t, 200, "GET", "/categories", nil).Into(t, &list)
	for _, category := range list {
		w.categories[category.Direction+" "+category.Name] = category.ID
	}
	return w
}

// account opens an account 30 days ago.
func (w wallet) account(t *testing.T, name string, opening int64) string {
	t.Helper()
	return w.Must(t, 201, "POST", "/accounts", body{
		"client_id": newID(), "name": name, "kind": "bank", "provider": "other", "opening_balance": opening,
		"opening_on": time.Now().AddDate(0, 0, -30).Format(time.DateOnly),
	}).Data["id"].(string)
}

func (w wallet) spend(account string, amount int64, extra body) body {
	entry := body{
		"client_id": newID(), "type": "expense", "amount": amount, "account_id": account,
		"category_id": w.categories["out Food"], "occurred_at": daysAgo(0),
	}
	for key, value := range extra {
		entry[key] = value
	}
	return entry
}

func move(from, to string, amount, fee int64) body {
	return body{"client_id": newID(), "type": "transfer", "amount": amount, "fee": fee, "account_id": from, "to_account_id": to, "occurred_at": daysAgo(0)}
}

func (w wallet) post(t *testing.T, entry body) string {
	t.Helper()
	return w.Must(t, 201, "POST", "/transactions", entry).Data["id"].(string)
}

// balances maps account IDs to balances, at a moment when one is given.
func (w wallet) balances(t *testing.T, at string) map[string]int64 {
	t.Helper()
	path := "/accounts"
	if at != "" {
		path += "?at=" + at
	}
	var list []struct {
		ID      string
		Balance int64
		Free    int64
	}
	w.Must(t, 200, "GET", path, nil).Into(t, &list)
	found := map[string]int64{}
	for _, account := range list {
		if account.Balance != account.Free {
			t.Errorf("free %d differs from balance %d with nothing set aside", account.Free, account.Balance)
		}
		found[account.ID] = account.Balance
	}
	return found
}

func (w wallet) wantBalance(t *testing.T, account string, want int64) {
	t.Helper()
	if got := w.balances(t, "")[account]; got != want {
		t.Fatalf("balance = %d, want %d", got, want)
	}
}

type row struct {
	ID         string
	Type       string
	Amount     int64
	Change     int64
	Balance    *int64
	Payee      string
	Source     string
	Reference  string
	ReversesID *string `json:"reverses_id"`
	VoidedAt   *string `json:"voided_at"`
	Category   *struct{ Name string }
	Account    *struct{ ID string }
	ToAccount  *struct{ ID string } `json:"to_account"`
}

type page struct {
	Data []row
	Days []struct {
		On     string
		Change int64
	}
	Total int64
}
