//go:build integration

package statements_test

import (
	"bytes"
	"crypto/rand"
	"fmt"
	"strings"
	"testing"
	"time"

	"financial-system/backend/internal/apptest"
)

type body = map[string]any

const (
	tzs    = 100
	period = "from=2026-12-01&to=2026-12-31"
)

func newID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}

type report struct {
	Title, Owner string
	Summary      []struct {
		Label  string
		Amount int64
	}
	Columns  []struct{ Key, Kind string }
	Rows     [][]any
	Totals   []any
	RowCount int `json:"row_count"`
}

func (r report) fact(label string) int64 {
	for _, one := range r.Summary {
		if one.Label == label {
			return one.Amount
		}
	}
	return -1
}

func (r report) total(key string) int64 {
	for i, column := range r.Columns {
		if column.Key == key {
			value, _ := r.Totals[i].(float64)
			return int64(value)
		}
	}
	return -1
}

type owner struct {
	*apptest.Client
	crdb, cash, food, land, goal, debt string
}

func (o owner) make(t *testing.T, path string, item body) string {
	t.Helper()
	item["client_id"] = newID()
	return o.Must(t, 201, "POST", path, item).Data["id"].(string)
}

func (o owner) read(t *testing.T, path string) (r report) {
	t.Helper()
	o.Must(t, 200, "GET", "/statements/"+path+"&"+period, nil).Into(t, &r)
	return r
}

func at(day string) string { return "2026-12-" + day + "T10:00:00+03:00" }

// newOwner has one of everything, a correction, a cancelled entry and a backdated one.
func newOwner(t *testing.T) (owner, *apptest.Server) {
	t.Helper()
	server := apptest.StartAt(t, func() time.Time { return time.Date(2026, 12, 28, 9, 0, 0, 0, time.UTC) })
	o := owner{Client: server.User(t)}
	o.crdb = o.make(t, "/accounts", body{"name": "CRDB", "kind": "bank", "provider": "crdb", "opening_balance": 1_000_000 * tzs, "opening_on": "2026-11-01"})
	o.cash = o.make(t, "/accounts", body{"name": "Cash", "kind": "cash", "provider": "cash", "opening_balance": 50_000 * tzs, "opening_on": "2026-12-05"})
	var categories []struct{ ID, Name string }
	o.Must(t, 200, "GET", "/categories", nil).Into(t, &categories)
	salary := ""
	for _, one := range categories {
		switch one.Name {
		case "Food":
			o.food = one.ID
		case "Salary":
			salary = one.ID
		}
	}
	spend := func(amount int64, on string) body {
		return body{"type": "expense", "amount": amount * tzs, "account_id": o.crdb, "category_id": o.food, "payee": "Mama Neema", "occurred_at": on}
	}
	wrong := o.make(t, "/transactions", spend(99_000, at("10")))
	fixed := spend(9_000, at("10"))
	fixed["client_id"] = newID()
	o.Must(t, 200, "PUT", "/transactions/"+wrong, fixed)
	o.Must(t, 200, "POST", "/transactions/"+o.make(t, "/transactions", spend(70_000, at("11")))+"/void", body{"client_id": newID()})
	o.make(t, "/transactions", spend(11_000, "2026-11-20T10:00:00+03:00")) // backdated, before the period
	o.make(t, "/transactions", body{"type": "income", "amount": 300_000 * tzs, "account_id": o.crdb, "category_id": salary, "occurred_at": at("24"), "reference": "PAY1"})
	o.make(t, "/transactions", body{"type": "transfer", "amount": 40_000 * tzs, "fee": 700 * tzs, "account_id": o.crdb, "to_account_id": o.cash, "occurred_at": at("12")})
	o.goal = o.make(t, "/goals", body{"name": "Emergency", "target": 900_000 * tzs})
	o.Must(t, 200, "POST", "/goals/"+o.goal+"/moves", body{"client_id": newID(), "account_id": o.crdb, "amount": 60_000 * tzs})
	o.Must(t, 200, "POST", "/goals/"+o.goal+"/moves", body{"client_id": newID(), "account_id": o.crdb, "amount": -10_000 * tzs})
	o.land = o.make(t, "/investments", body{"title": "Land", "kind": "land"})
	o.Must(t, 200, "POST", "/investments/"+o.land+"/payments", body{"client_id": newID(), "amount": 100_000 * tzs, "fee": 300 * tzs, "account_id": o.crdb, "occurred_at": at("13")})
	o.debt = o.make(t, "/debts", body{"person": "Juma", "direction": "lent", "amount": 20_000 * tzs, "account_id": o.crdb, "occurred_at": at("14")})
	return o, server
}

func TestEveryStatementAddsUp(t *testing.T) {
	o, _ := newOwner(t)
	balances := map[string]int64{}
	var accounts []struct {
		ID      string
		Balance int64
	}
	o.Must(t, 200, "GET", "/accounts", nil).Into(t, &accounts)
	for _, one := range accounts {
		balances[one.ID] = one.Balance
	}
	all := balances[o.crdb] + balances[o.cash]
	for _, one := range []struct {
		path, opening, closing string
		before, after          int64
		rows                   int
	}{
		{"account?id=" + o.crdb, "Opening balance", "Closing balance", 989_000 * tzs, balances[o.crdb], 5},
		{"account?id=" + o.cash, "Opening balance", "Closing balance", 0, balances[o.cash], 2},
		{"all?", "Opening balance", "Closing balance", 989_000 * tzs, all, 6},
		{"month?", "Opening balance", "Closing balance", 989_000 * tzs, all, 6},
		{"investment?id=" + o.land, "In it before", "In it at the end", 0, 100_000 * tzs, 1},
		{"akiba?id=" + o.goal, "Held before", "Held at the end", 0, 50_000 * tzs, 2},
		{"debts?id=" + o.debt, "Owed to you before", "Owed to you at the end", 0, 20_000 * tzs, 1},
	} {
		r := o.read(t, one.path)
		opening, closing := r.fact(one.opening), r.fact(one.closing)
		if opening != one.before || closing != one.after || len(r.Rows) != one.rows || r.RowCount != one.rows {
			t.Errorf("%s: %d to %d in %d rows, want %d to %d in %d", one.path, opening, closing, len(r.Rows), one.before, one.after, one.rows)
		}
		if opening+r.total("in")-r.total("out") != closing {
			t.Errorf("%s does not add up: %+v", one.path, r.Totals)
		}
	}
	// Between own accounts only the fee leaves.
	if r := o.read(t, "fees?"); r.fact("All fees") != 1_000*tzs || r.total("fee") != 1_000*tzs || len(r.Rows) != 2 {
		t.Errorf("fees: %+v", r)
	}
	if r := o.read(t, "month?"); r.fact("Set aside in this period") != 50_000*tzs || r.fact("Free at the end") != all-50_000*tzs {
		t.Errorf("month: %+v", r.Summary)
	}
}

func TestFilesComeWithTheirNames(t *testing.T) {
	o, server := newOwner(t)
	for format, start := range map[string]string{"pdf": "%PDF-", "xlsx": "PK", "csv": "\ufeffCRDB"} {
		reply := o.Must(t, 200, "GET", "/statements/account/export?format="+format+"&id="+o.crdb+"&"+period, nil)
		if !bytes.HasPrefix(reply.Body, []byte(start)) {
			t.Errorf("%s starts with %q", format, reply.Body[:8])
		}
		if name := reply.Header.Get("Content-Disposition"); !strings.Contains(name, "CRDB 2026-12-01 to 2026-12-31."+format) || reply.Header.Get("Cache-Control") != "no-store" {
			t.Errorf("%s headers: %v", format, reply.Header)
		}
	}
	var events int64
	server.DB.Raw("SELECT count(*) FROM audit_events e JOIN users u ON u.id = e.user_id WHERE u.email = ? AND e.action = 'statement.export'", o.Email).Scan(&events)
	if events != 3 {
		t.Errorf("%d exports recorded", events)
	}
}

func TestStatementsRefuse(t *testing.T) {
	o, server := newOwner(t)
	other := server.User(t)
	for path, status := range map[string]int{
		"/statements/other?" + period:                   404,
		"/statements/account?" + period:                 422,
		"/statements/all?from=2026-12-31&to=2026-12-01": 422,
		"/statements/all?from=2020-01-01&to=2026-12-01": 422,
		"/statements/all?from=x&to=2026-12-01":          422,
		"/statements/all/export?format=exe&" + period:   422,
		"/statements/investment?id=not-an-id&" + period: 422,
	} {
		o.Must(t, status, "GET", path, nil)
	}
	for kind, id := range map[string]string{"account": o.crdb, "investment": o.land, "akiba": o.goal, "debts": o.debt} {
		other.Must(t, 404, "GET", "/statements/"+kind+"?id="+id+"&"+period, nil)
		other.Must(t, 404, "GET", "/statements/"+kind+"/export?format=csv&id="+id+"&"+period, nil)
	}
	if r := (owner{Client: other}).read(t, "all?"); len(r.Rows) != 0 {
		t.Errorf("a new person sees %d rows", len(r.Rows))
	}
	server.Client().Must(t, 401, "GET", "/statements/all?"+period, nil)
}
