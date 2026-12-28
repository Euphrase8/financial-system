//go:build integration

package capture_test

import (
	"crypto/rand"
	"fmt"
	"strings"
	"testing"
	"time"

	"financial-system/backend/internal/apptest"
)

type body = map[string]any

const tzs = 100

func newID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}

type owner struct {
	*apptest.Client
	crdb, mpesa, food string
}

type found struct {
	ID, Kind, Body string
	AccountID      string `json:"account_id"`
	ToAccountID    string `json:"to_account_id"`
	CategoryID     string `json:"category_id"`
	Transaction    *struct{ ID string }
	Other          *struct{ ID string }
	Ready          bool
	Reading        struct{ Amount, Fee int64 }
}

func newOwner(t *testing.T) (owner, *apptest.Server) {
	t.Helper()
	server := apptest.StartAt(t, func() time.Time { return time.Date(2026, 12, 28, 9, 0, 0, 0, time.UTC) })
	return account(t, server), server
}

func account(t *testing.T, server *apptest.Server) owner {
	t.Helper()
	o := owner{Client: server.User(t)}
	o.crdb = o.make(t, "/accounts", body{"name": "CRDB", "kind": "bank", "provider": "crdb", "opening_balance": 1_000_000 * tzs, "opening_on": "2026-12-01"})
	o.mpesa = o.make(t, "/accounts", body{"name": "M-Pesa", "kind": "mobile", "provider": "mpesa", "opening_balance": 50_000 * tzs, "opening_on": "2026-12-01"})
	var categories []struct{ ID, Name string }
	o.Must(t, 200, "GET", "/categories", nil).Into(t, &categories)
	for _, one := range categories {
		if one.Name == "Food" {
			o.food = one.ID
		}
	}
	return o
}

func (o owner) make(t *testing.T, path string, item body) string {
	t.Helper()
	item["client_id"] = newID()
	return o.Must(t, 201, "POST", path, item).Data["id"].(string)
}

// paste answers with added, known, recorded and refused.
func (o owner) paste(t *testing.T, text string) [4]int {
	t.Helper()
	data := o.Must(t, 200, "POST", "/capture/sms", body{"text": text}).Data
	number := func(name string) int { return int(data[name].(float64)) }
	return [4]int{number("added"), number("known"), number("recorded"), number("refused")}
}

func (o owner) list(t *testing.T) (list []found) {
	t.Helper()
	o.Must(t, 200, "GET", "/capture/messages", nil).Into(t, &list)
	return list
}

func (o owner) balance(t *testing.T, id string) (balance int64, difference *float64) {
	t.Helper()
	var accounts []struct {
		ID        string
		Balance   int64
		LastCheck *struct{ Difference float64 } `json:"last_check"`
	}
	o.Must(t, 200, "GET", "/accounts", nil).Into(t, &accounts)
	for _, one := range accounts {
		if one.ID == id {
			if one.LastCheck != nil {
				difference = &one.LastCheck.Difference
			}
			return one.Balance, difference
		}
	}
	t.Fatal("no account")
	return 0, nil
}

func (o owner) entry(kind string, amount int64, account, at string) body {
	entry := body{"client_id": newID(), "type": kind, "amount": amount * tzs, "account_id": account, "occurred_at": at, "source": "sms"}
	if kind == "expense" {
		entry["category_id"] = o.food
	}
	return entry
}

const lunch = "M-Pesa: QX12AB34CD confirmed. You paid TZS 8,000 to MAMA NEEMA on 27/12/2026 at 13:05. Fee TZS 100. Balance TZS 41,900."

func TestOneMessageIsOneEntry(t *testing.T) {
	o, _ := newOwner(t)
	if got := o.paste(t, lunch+"\n\n"+strings.ToLower(lunch)+"\n\nYour OTP is 482913"); got != [4]int{1, 1, 0, 1} {
		t.Fatalf("paste: %v", got)
	}
	if balance, _ := o.balance(t, o.mpesa); balance != 50_000*tzs {
		t.Error("a pasted message changed a balance")
	}
	list := o.list(t)
	if len(list) != 1 || list[0].Kind != "new" || list[0].Ready || list[0].AccountID != o.mpesa || list[0].Reading.Fee != 100*tzs {
		t.Fatalf("list: %+v", list)
	}
	entry := o.entry("expense", 8_000, o.mpesa, "2026-12-27T13:05:00+03:00")
	entry["fee"], entry["reference"], entry["payee"], entry["message_ids"] = 100*tzs, "QX12AB34CD", "Mama Neema", []string{list[0].ID}
	saved := o.Must(t, 201, "POST", "/transactions", entry).Data["id"].(string)
	o.Must(t, 200, "POST", "/transactions", entry) // sent twice
	if balance, difference := o.balance(t, o.mpesa); balance != 41_900*tzs || difference == nil || *difference != 0 {
		t.Errorf("balance %d, check %v", balance, difference)
	}
	if got := o.paste(t, lunch); got != [4]int{0, 1, 0, 0} || len(o.list(t)) != 0 {
		t.Errorf("again: %v", got)
	}
	again := o.entry("expense", 1, o.mpesa, "2026-12-27T13:05:00+03:00")
	again["message_ids"] = []string{list[0].ID}
	o.Must(t, 409, "POST", "/transactions", again)

	// The category of this payee is remembered, so the next message is ready.
	o.paste(t, "M-Pesa: QX99ZZ34CD confirmed. You paid TZS 5,000 to MAMA NEEMA on 28/12/2026 at 9:05.")
	if list = o.list(t); len(list) != 1 || !list[0].Ready || list[0].CategoryID != o.food {
		t.Errorf("next: %+v", list)
	}
	// Another wording with the same reference is already recorded.
	if got := o.paste(t, "M-Pesa reminder: you paid TZS 8,000 to MAMA NEEMA on 27/12/2026. Ref: QX12AB34CD"); got != [4]int{0, 0, 1, 0} {
		t.Errorf("same reference: %v", got)
	}
	// A cancelled entry lets go of its message, which can then be pasted again.
	o.Must(t, 200, "POST", "/transactions/"+saved+"/void", body{"client_id": newID()})
	if got := o.paste(t, lunch); got != [4]int{1, 0, 0, 0} {
		t.Errorf("after cancelling: %v", got)
	}
}

func TestAsksBeforeASecondEntry(t *testing.T) {
	o, _ := newOwner(t)
	typed := o.entry("expense", 8_000, o.mpesa, "2026-12-26T20:00:00+03:00")
	saved := o.Must(t, 201, "POST", "/transactions", typed).Data["id"].(string)
	o.paste(t, lunch)
	list := o.list(t)
	if len(list) != 1 || list[0].Kind != "same" || list[0].Ready || list[0].Transaction.ID != saved {
		t.Fatalf("list: %+v", list)
	}
	o.Must(t, 200, "POST", "/capture/messages/"+list[0].ID+"/link", body{"transaction_id": saved})
	if len(o.list(t)) != 0 {
		t.Error("a linked message still waits")
	}
	o.Must(t, 409, "POST", "/capture/messages/"+list[0].ID+"/ignore", nil)
}

const (
	left    = "CRDB: you have transferred TZS 100,000 to M-Pesa on 27/12/2026 at 10:00. Fee TZS 500. Ref FT1234567"
	arrived = "M-Pesa: MP7777777A you have received TZS 100,000 from CRDB on 27/12/2026 at 10:01. Balance TZS 150,000."
)

func TestTwoMessagesAreOneTransfer(t *testing.T) {
	o, _ := newOwner(t)
	o.paste(t, left+"\n\n"+arrived)
	list := o.list(t)
	if len(list) != 1 || list[0].Other == nil || !list[0].Ready || list[0].AccountID != o.crdb || list[0].ToAccountID != o.mpesa {
		t.Fatalf("pair: %+v", list)
	}
	entry := o.entry("transfer", 100_000, o.crdb, "2026-12-27T10:00:00+03:00")
	entry["fee"], entry["to_account_id"], entry["message_ids"] = 500*tzs, o.mpesa, []string{list[0].ID, list[0].Other.ID}
	o.Must(t, 201, "POST", "/transactions", entry)
	bank, _ := o.balance(t, o.crdb)
	phone, difference := o.balance(t, o.mpesa)
	if bank+phone != 1_049_500*tzs || difference == nil || *difference != 0 || len(o.list(t)) != 0 {
		t.Errorf("bank %d, phone %d, check %v", bank, phone, difference)
	}
}

func TestTheSecondHalfCorrectsTheFirst(t *testing.T) {
	o, _ := newOwner(t)
	o.paste(t, left)
	list := o.list(t)
	first := o.entry("expense", 100_000, o.crdb, "2026-12-27T10:00:00+03:00")
	first["fee"], first["message_ids"] = 500*tzs, []string{list[0].ID}
	saved := o.Must(t, 201, "POST", "/transactions", first).Data["id"].(string)

	o.paste(t, arrived)
	list = o.list(t)
	if len(list) != 1 || list[0].Kind != "transfer" || list[0].Ready || list[0].Transaction.ID != saved || list[0].AccountID != o.crdb || list[0].ToAccountID != o.mpesa {
		t.Fatalf("half: %+v", list)
	}
	entry := o.entry("transfer", 100_000, o.crdb, "2026-12-27T10:00:00+03:00")
	entry["fee"], entry["to_account_id"], entry["message_ids"] = 500*tzs, o.mpesa, []string{list[0].ID}
	o.Must(t, 200, "PUT", "/transactions/"+saved, entry)
	bank, _ := o.balance(t, o.crdb)
	phone, _ := o.balance(t, o.mpesa)
	if bank != 899_500*tzs || phone != 150_000*tzs || len(o.list(t)) != 0 {
		t.Errorf("bank %d, phone %d", bank, phone)
	}
	if got := o.paste(t, left+"\n\n"+arrived); got != [4]int{0, 2, 0, 0} {
		t.Errorf("both messages stay with the corrected entry: %v", got)
	}
}

func TestUnclearIgnoredAndOthers(t *testing.T) {
	o, server := newOwner(t)
	o.paste(t, "<script>alert(1)</script> Habari")
	list := o.list(t)
	if len(list) != 1 || list[0].Kind != "unclear" || !strings.HasPrefix(list[0].Body, "<script>") {
		t.Fatalf("list: %+v", list)
	}
	other := account(t, server)
	other.Must(t, 404, "POST", "/capture/messages/"+list[0].ID+"/ignore", nil)
	stolen := other.entry("expense", 1, other.crdb, "2026-12-27T10:00:00+03:00")
	stolen["message_ids"] = []string{list[0].ID}
	other.Must(t, 404, "POST", "/transactions", stolen)
	if len(other.list(t)) != 0 {
		t.Error("another person sees the message")
	}
	o.Must(t, 204, "POST", "/capture/messages/"+list[0].ID+"/ignore", nil)
	if got := o.paste(t, "<script>alert(1)</script> Habari"); got != [4]int{1, 0, 0, 0} {
		t.Errorf("an ignored message comes back when it is pasted again: %v", got)
	}
	o.Must(t, 422, "POST", "/capture/sms", body{"text": "  "})
	o.Must(t, 422, "POST", "/capture/sms", body{"text": strings.Repeat("a\n\n", 201)})
	server.Client().Must(t, 401, "GET", "/capture/messages", nil)
}

func TestOneMessageNamesBothAccounts(t *testing.T) {
	o, _ := newOwner(t)
	cash := o.make(t, "/accounts", body{"name": "Cash", "kind": "cash", "provider": "cash", "opening_balance": 0})
	o.Must(t, 200, "PATCH", "/accounts/"+o.mpesa, body{"number_end": "5678"})
	o.Must(t, 422, "PATCH", "/accounts/"+o.mpesa, body{"number_end": "0712345678"})
	o.paste(t, "CRDB: TZS 20,000 transferred to 255712345678 on 27/12/2026 at 10:00. Fee TZS 500. Ref FT1234567")
	list := o.list(t)
	if len(list) != 1 || !list[0].Ready || list[0].AccountID != o.crdb || list[0].ToAccountID != o.mpesa {
		t.Fatalf("by number: %+v", list)
	}
	// By its provider alone it may be somebody else's account, so it asks.
	o.Must(t, 204, "POST", "/capture/messages/"+list[0].ID+"/ignore", nil)
	o.paste(t, left)
	if list = o.list(t); len(list) != 1 || list[0].Kind != "new" || list[0].Ready || list[0].ToAccountID != o.mpesa {
		t.Fatalf("by provider: %+v", list)
	}
	o.Must(t, 204, "POST", "/capture/messages/"+list[0].ID+"/ignore", nil)
	o.paste(t, "M-Pesa: umetoa Tsh 5,000 tarehe 27/12/2026 saa 11:00. Ada Tsh 300")
	if list = o.list(t); len(list) != 1 || !list[0].Ready || list[0].AccountID != o.mpesa || list[0].ToAccountID != cash {
		t.Fatalf("cash: %+v", list)
	}
}

func TestTheFeeComesWithTheSecondMessage(t *testing.T) {
	o, _ := newOwner(t)
	o.paste(t, arrived)
	list := o.list(t)
	entry := o.entry("transfer", 100_000, o.crdb, "2026-12-27T10:01:00+03:00")
	entry["to_account_id"], entry["to_reference"], entry["message_ids"] = o.mpesa, "MP7777777A", []string{list[0].ID}
	saved := o.Must(t, 201, "POST", "/transactions", entry).Data["id"].(string)
	o.paste(t, left)
	if list = o.list(t); len(list) != 1 || list[0].Kind != "transfer" || list[0].Transaction.ID != saved || list[0].AccountID != o.crdb || list[0].ToAccountID != o.mpesa {
		t.Fatalf("second: %+v", list)
	}
}
