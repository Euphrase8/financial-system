//go:build integration

package dashboard_test

import (
	"crypto/rand"
	"fmt"
	"sync/atomic"
	"testing"
	"time"

	"gorm.io/gorm"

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

type home struct {
	FreeToSpend int64 `json:"free_to_spend"`
	Total       int64
	SetAside    int64   `json:"set_aside"`
	LeftToday   *int64  `json:"left_today"`
	NextStep    *string `json:"next_step"`
	Warnings    []struct {
		Kind, ID, Title, On string
		Amount              int64
	}
	Payday *struct{ Days int }
	Bills  []struct {
		Title string
		Month struct{ Status, Period string }
	}
	Accounts []struct{ Balance int64 }
	Month    struct {
		Income, Spent, Fees int64
		Spending            []struct {
			Name   string
			Amount int64
		}
	}
	Goals       []struct{ Held int64 }
	Investments []struct{ Title string }
}

// noon is 28 December 2026 in Dar es Salaam.
func noon() time.Time { return time.Date(2026, 12, 28, 9, 0, 0, 0, time.UTC) }

func look(t *testing.T, client *apptest.Client) (view home) {
	t.Helper()
	client.Must(t, 200, "GET", "/dashboard", nil).Into(t, &view)
	return view
}

func step(view home) string {
	if view.NextStep == nil {
		return ""
	}
	return *view.NextStep
}

func (v home) warned() (kinds []string) {
	for _, one := range v.Warnings {
		kinds = append(kinds, one.Kind)
	}
	return kinds
}

type owner struct {
	*apptest.Client
	crdb, cash string
	categories map[string]string
}

func (o owner) make(t *testing.T, path string, item body) string {
	t.Helper()
	item["client_id"] = newID()
	return o.Must(t, 201, "POST", path, item).Data["id"].(string)
}

func (o owner) entry(t *testing.T, kind string, amount int64, category, on string) {
	t.Helper()
	o.make(t, "/transactions", body{"type": kind, "amount": amount * tzs, "account_id": o.crdb, "category_id": o.categories[category], "occurred_at": on + "T10:00:00+03:00"})
}

func newOwner(t *testing.T) (owner, *apptest.Server) {
	t.Helper()
	server := apptest.StartAt(t, noon)
	o := owner{Client: server.User(t), categories: map[string]string{}}
	o.crdb = o.make(t, "/accounts", body{"name": "CRDB", "kind": "bank", "provider": "crdb", "opening_balance": 2_000_000 * tzs, "opening_on": "2026-12-01"})
	o.cash = o.make(t, "/accounts", body{"name": "Cash", "kind": "cash", "provider": "cash", "opening_balance": 50_000 * tzs, "opening_on": "2026-12-01"})
	var categories []struct{ ID, Name string }
	o.Must(t, 200, "GET", "/categories", nil).Into(t, &categories)
	for _, one := range categories {
		o.categories[one.Name] = one.ID
	}
	return o, server
}

func TestHomeAgreesWithEveryModule(t *testing.T) {
	o, _ := newOwner(t)
	o.Must(t, 200, "PATCH", "/me", body{"daily_limit": 15_000 * tzs, "emergency_minimum": 100_000 * tzs})
	o.make(t, "/plan/items", body{"kind": "salary", "title": "Salary", "amount": 2_000_000 * tzs, "schedule": "monthly", "due_day": 25, "starts_on": "2027-01-01", "category_id": o.categories["Salary"]})
	o.make(t, "/plan/items", body{"kind": "bill", "title": "Rent", "amount": 300_000 * tzs, "schedule": "monthly", "due_day": 1, "starts_on": "2027-01-01", "category_id": o.categories["Rent"]})
	o.make(t, "/plan/items", body{"kind": "bill", "title": "Internet", "amount": 70_000 * tzs, "schedule": "monthly", "due_day": 20, "starts_on": "2026-12-01", "category_id": o.categories["Rent"]})
	goal := o.make(t, "/goals", body{"name": "Akiba"})
	o.Must(t, 200, "POST", "/goals/"+goal+"/moves", body{"client_id": newID(), "account_id": o.crdb, "amount": 200_000 * tzs})
	o.make(t, "/investments", body{"title": "Land", "kind": "land"})
	o.entry(t, "expense", 10_000, "Food", "2026-12-28")
	o.entry(t, "expense", 40_000, "Rent", "2026-12-10")
	o.entry(t, "income", 5_000, "Salary", "2026-12-11")
	o.make(t, "/transactions", body{"type": "transfer", "amount": 20_000 * tzs, "fee": 500 * tzs, "account_id": o.crdb, "to_account_id": o.cash, "occurred_at": "2026-12-12T10:00:00+03:00"})

	view := look(t, o.Client)
	forecast := o.Must(t, 200, "GET", "/forecast", nil).Data
	var sum int64
	for _, account := range view.Accounts {
		sum += account.Balance
	}
	if view.Total != sum || sum != 2_004_500*tzs || view.FreeToSpend != int64(forecast["max_now"].(float64)) || view.FreeToSpend <= 0 {
		t.Errorf("total %d, accounts %d, free %d, forecast %v", view.Total, sum, view.FreeToSpend, forecast["max_now"])
	}
	if view.SetAside != 200_000*tzs || view.LeftToday == nil || *view.LeftToday != 5_000*tzs || view.Payday == nil || view.Payday.Days != 28 {
		t.Errorf("today: %+v", view)
	}
	if month := view.Month; month.Income != 5_000*tzs || month.Spent != 50_500*tzs || month.Fees != 500*tzs || len(month.Spending) != 2 || month.Spending[0].Name != "Rent" {
		t.Errorf("month: %+v", month)
	}
	if len(view.Bills) != 3 || view.Bills[0].Title != "Internet" || view.Bills[0].Month.Status != "late" || view.Bills[1].Month.Period != "2027-01" {
		t.Errorf("bills: %+v", view.Bills)
	}
	if kinds := view.warned(); len(kinds) != 1 || kinds[0] != "late_bill" {
		t.Errorf("warnings: %v", view.Warnings)
	}
	if len(view.Goals) != 1 || view.Goals[0].Held != 200_000*tzs || len(view.Investments) != 1 || step(view) != "" {
		t.Errorf("akiba: %+v %+v %s", view.Goals, view.Investments, step(view))
	}
}

func TestWarnings(t *testing.T) {
	o, _ := newOwner(t)
	goal := o.make(t, "/goals", body{"name": "Akiba"})
	o.Must(t, 200, "POST", "/goals/"+goal+"/moves", body{"client_id": newID(), "account_id": o.crdb, "amount": 1_900_000 * tzs})
	o.make(t, "/plan/items", body{"kind": "salary", "title": "Salary", "amount": 2_000_000 * tzs, "schedule": "monthly", "due_day": 25, "starts_on": "2026-12-01", "category_id": o.categories["Salary"]})
	o.entry(t, "expense", 300_000, "Food", "2026-12-20")
	o.make(t, "/transactions", body{"type": "expense", "amount": 60_000 * tzs, "account_id": o.cash, "category_id": o.categories["Food"], "occurred_at": "2026-12-20T10:00:00+03:00"})
	o.Must(t, 201, "POST", "/accounts/"+o.crdb+"/checks", body{"client_id": newID(), "actual": 1_650_000 * tzs})
	found := map[string]int64{}
	for _, one := range look(t, o.Client).Warnings {
		found[one.Kind] = one.Amount
	}
	want := map[string]int64{"below_zero": -10_000 * tzs, "akiba_spent": 200_000 * tzs, "late_income": 2_000_000 * tzs, "unexplained": -50_000 * tzs}
	for kind, amount := range want {
		if found[kind] != amount {
			t.Errorf("%s: %d, want %d in %v", kind, found[kind], amount, found)
		}
	}
	if _, short := found["short_ahead"]; !short {
		t.Error("a plan below zero is not warned about")
	}
}

func TestNewPersonSeesTheNextStep(t *testing.T) {
	o, server := newOwner(t)
	client := server.User(t)
	if got := step(look(t, client)); got != "account" {
		t.Errorf("empty: %s", got)
	}
	if got := step(look(t, o.Client)); got != "salary" {
		t.Errorf("accounts: %s", got)
	}
	o.make(t, "/plan/items", body{"kind": "salary", "title": "Salary", "amount": 100 * tzs, "schedule": "monthly", "due_day": 25, "starts_on": "2027-01-01", "category_id": o.categories["Salary"]})
	if got := step(look(t, o.Client)); got != "daily_limit" {
		t.Errorf("salary: %s", got)
	}
	o.Must(t, 200, "PATCH", "/me", body{"daily_limit": 100 * tzs})
	if got := step(look(t, o.Client)); got != "entry" {
		t.Errorf("limit: %s", got)
	}
	o.entry(t, "expense", 10, "Food", "2026-12-28")
	if got := step(look(t, o.Client)); got != "bill" {
		t.Errorf("entry: %s", got)
	}
	server.Client().Must(t, 401, "GET", "/dashboard", nil)
}

func TestHomeNeedsFewQueries(t *testing.T) {
	o, server := newOwner(t)
	var count atomic.Int32
	counted := func(*gorm.DB) { count.Add(1) }
	for name, err := range map[string]error{
		"query": server.API.Callback().Query().After("gorm:query").Register("test:query", counted),
		"raw":   server.API.Callback().Raw().After("gorm:raw").Register("test:raw", counted),
		"row":   server.API.Callback().Row().After("gorm:row").Register("test:row", counted),
	} {
		if err != nil {
			t.Fatal(name, err)
		}
	}
	measure := func() int32 {
		count.Store(0)
		look(t, o.Client)
		return count.Load()
	}
	before := measure()
	for range 12 {
		o.entry(t, "expense", 100, "Food", "2026-12-28")
		o.make(t, "/goals", body{"name": "Goal " + newID()[:8]})
	}
	after := measure()
	t.Logf("%d queries, then %d", before, after)
	if after > 20 || after != before {
		t.Errorf("%d queries, then %d", before, after)
	}
}

func TestAnalyticsAgreeWithTheEntries(t *testing.T) {
	o, server := newOwner(t)
	o.entry(t, "expense", 10_000, "Food", "2026-12-28")
	o.entry(t, "expense", 40_000, "Rent", "2026-12-05")
	o.entry(t, "income", 5_000, "Salary", "2026-12-21")
	o.make(t, "/transactions", body{"type": "transfer", "amount": 20_000 * tzs, "fee": 500 * tzs, "account_id": o.crdb, "to_account_id": o.cash, "occurred_at": "2026-12-28T23:30:00+03:00"})
	wrong := o.make(t, "/transactions", body{"type": "expense", "amount": 999 * tzs, "account_id": o.cash, "category_id": o.categories["Food"], "occurred_at": "2026-12-20T10:00:00+03:00"})
	o.Must(t, 200, "POST", "/transactions/"+wrong+"/void", body{"client_id": newID()})
	type answer struct {
		From, To string
		Balances []struct {
			On      string
			Balance int64
		}
		Spans []struct {
			From, To      string
			Income, Spent int64
		}
		Income, Spent int64
		Before        *struct{ Income, Spent int64 }
	}
	for period, want := range map[string]struct {
		from         string
		spans, lines int
	}{"4w": {"2026-12-01", 4, 28}, "13w": {"2026-09-29", 13, 28}, "12m": {"2026-01-01", 12, 4}} {
		var got answer
		o.Must(t, 200, "GET", "/dashboard/analytics?period="+period, nil).Into(t, &got)
		var income, spent int64
		for _, span := range got.Spans {
			income, spent = income+span.Income, spent+span.Spent
		}
		if got.From != want.from || got.To != "2026-12-28" || len(got.Spans) != want.spans || len(got.Balances) != want.lines || got.Spans[len(got.Spans)-1].To != got.To {
			t.Errorf("%s: %+v", period, got)
		}
		if income != 5_000*tzs || spent != 50_500*tzs || got.Income != income || got.Spent != spent || got.Before != nil {
			t.Errorf("%s: columns %d and %d, totals %d and %d, before %v", period, income, spent, got.Income, got.Spent, got.Before)
		}
		if last := got.Balances[len(got.Balances)-1]; last.Balance != look(t, o.Client).Total || last.On != "2026-12-28" {
			t.Errorf("%s ends at %+v", period, last)
		}
	}
	// With older records there is something to compare with.
	old := owner{Client: server.User(t)}
	old.crdb = old.make(t, "/accounts", body{"name": "CRDB", "kind": "bank", "provider": "crdb", "opening_balance": 100 * tzs, "opening_on": "2026-11-03"})
	var categories []struct{ ID, Name string }
	old.Must(t, 200, "GET", "/categories", nil).Into(t, &categories)
	old.make(t, "/transactions", body{"type": "expense", "amount": 30 * tzs, "account_id": old.crdb, "category_id": categories[0].ID, "occurred_at": "2026-11-30T23:59:00+03:00"})
	var got answer
	old.Must(t, 200, "GET", "/dashboard/analytics", nil).Into(t, &got)
	if got.Before == nil || got.Before.Income+got.Before.Spent == 0 || got.Income+got.Spent != 0 {
		t.Errorf("before: %+v", got)
	}
	o.Must(t, 422, "GET", "/dashboard/analytics?period=ever", nil)
	server.Client().Must(t, 401, "GET", "/dashboard/analytics", nil)
}

func TestSpendingByDay(t *testing.T) {
	o, server := newOwner(t)
	o.entry(t, "expense", 10_000, "Food", "2026-12-28")
	o.entry(t, "expense", 40_000, "Rent", "2026-12-05")
	o.entry(t, "income", 5_000, "Salary", "2026-12-05")
	o.make(t, "/transactions", body{"type": "transfer", "amount": 20_000 * tzs, "fee": 500 * tzs, "account_id": o.crdb, "to_account_id": o.cash, "occurred_at": "2026-12-28T23:30:00+03:00"})
	type month struct {
		Period string
		Spent  int64
		Days   []int64
	}
	read := func(client *apptest.Client) (months []month) {
		client.Must(t, 200, "GET", "/dashboard/spending", nil).Into(t, &months)
		return months
	}
	got := read(o.Client)
	if len(got) != 1 || got[0].Period != "2026-12" || len(got[0].Days) != 28 || got[0].Spent != 50_500*tzs || got[0].Days[4] != 40_000*tzs || got[0].Days[27] != 10_500*tzs {
		t.Errorf("one month: %+v", got)
	}
	// An older entry opens the months between, and whole months have all their days.
	o.make(t, "/transactions", body{"type": "expense", "amount": 30 * tzs, "account_id": o.cash, "category_id": o.categories["Food"], "occurred_at": "2026-10-31T23:59:00+03:00"})
	got = read(o.Client)
	if len(got) != 3 || got[2].Period != "2026-10" || len(got[2].Days) != 31 || got[2].Days[30] != 30*tzs || len(got[1].Days) != 30 || got[1].Spent != 0 {
		t.Errorf("three months: %+v", got)
	}
	if empty := read(server.User(t)); len(empty) != 1 || empty[0].Spent != 0 {
		t.Errorf("a new person: %+v", empty)
	}
	server.Client().Must(t, 401, "GET", "/dashboard/spending", nil)
}
