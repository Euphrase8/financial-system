//go:build integration

package planning_test

import (
	"crypto/rand"
	"fmt"
	"strings"
	"testing"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/apptest"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/planning"
	"financial-system/backend/internal/platform/database"
)

type body = map[string]any

const tzs = 100 // minor units in one shilling

var dar = time.FixedZone("EAT", 3*60*60)

func newID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}

type planner struct {
	*apptest.Client
	account    string
	categories map[string]string
}

func newPlanner(t *testing.T, server *apptest.Server) planner {
	t.Helper()
	p := planner{server.User(t), newID(), map[string]string{}}
	var list []struct{ ID, Name, Direction string }
	p.Must(t, 200, "GET", "/categories", nil).Into(t, &list)
	for _, category := range list {
		p.categories[category.Direction+" "+category.Name] = category.ID
	}
	p.Must(t, 201, "POST", "/accounts", body{
		"client_id": p.account, "name": "CRDB", "kind": "bank", "provider": "crdb", "opening_balance": 5_000_000 * tzs, "opening_on": "2026-01-01",
	})
	return p
}

func with(base body, extra body) body {
	for key, value := range extra {
		base[key] = value
	}
	return base
}

func (p planner) rent(extra body) body {
	return with(body{
		"client_id": newID(), "kind": "bill", "title": "Rent", "amount": 400_000 * tzs, "schedule": "monthly", "due_day": 31,
		"starts_on": "2026-01-01", "category_id": p.categories["out Rent"], "account_id": p.account,
	}, extra)
}

func (p planner) salary(extra body) body {
	return p.rent(with(body{"kind": "salary", "title": "Salary", "amount": 2_000_000 * tzs, "due_day": 25, "category_id": p.categories["in Salary"]}, extra))
}

func (p planner) plan(t *testing.T, item body) string {
	t.Helper()
	return p.Must(t, 201, "POST", "/plan/items", item).Data["id"].(string)
}

func (p planner) entry(kind, category string, amount int64, extra body) body {
	return with(body{
		"client_id": newID(), "type": kind, "amount": amount, "account_id": p.account, "category_id": p.categories[category],
		"occurred_at": time.Now().UTC().Format(time.RFC3339),
	}, extra)
}

type view struct {
	ID     string
	Title  string
	Amount int64
	Month  struct {
		DueOn         string `json:"due_on"`
		Status        string
		Expected      int64
		Actual        *int64
		Difference    *int64
		TransactionID *string `json:"transaction_id"`
	}
}

func (p planner) month(t *testing.T, month string) map[string]view {
	t.Helper()
	var list []view
	p.Must(t, 200, "GET", "/plan/items?month="+month, nil).Into(t, &list)
	found := map[string]view{}
	for _, one := range list {
		found[one.Title] = one
	}
	return found
}

func TestShortMonthAndStatuses(t *testing.T) {
	p := newPlanner(t, apptest.Start(t))
	item := p.rent(nil)
	p.plan(t, item)
	p.Must(t, 200, "POST", "/plan/items", item) // the same client_id plans it once
	if got := p.month(t, "2097-02")["Rent"].Month; got.DueOn != "2097-02-28" {
		t.Errorf("February: %+v", got)
	}
	if got := p.month(t, "2026-01")["Rent"].Month; got.Status != "late" {
		t.Errorf("January 2026: %+v", got)
	}
	if got := p.month(t, "2099-01")["Rent"].Month; got.Status != "upcoming" {
		t.Errorf("2099: %+v", got)
	}
	if got := p.month(t, "2025-12"); len(got) != 0 {
		t.Errorf("before it starts: %+v", got)
	}
	today := time.Now().In(dar)
	p.plan(t, p.rent(body{"title": "Today", "due_day": nil, "starts_on": "", "schedule": "once", "due_on": today.Format(time.DateOnly)}))
	if got := p.month(t, today.Format("2006-01"))["Today"].Month; got.Status != "due_today" {
		t.Errorf("today: %+v", got)
	}
}

func TestPayingSettlesAndVoidingOpens(t *testing.T) {
	p := newPlanner(t, apptest.Start(t))
	id := p.plan(t, p.rent(nil))
	link := body{"plan_item_id": id, "period": "2097-02"}
	pay := p.entry("expense", "out Rent", 400_000*tzs, link)
	entry := p.Must(t, 201, "POST", "/transactions", pay).Data["id"].(string)
	p.Must(t, 200, "POST", "/transactions", pay) // a repeat after a lost answer is not a second payment
	if got := p.month(t, "2097-02")["Rent"].Month; got.Status != "done" || *got.TransactionID != entry {
		t.Fatalf("paid: %+v", got)
	}
	if got := p.month(t, "2097-03")["Rent"].Month; got.Status != "upcoming" {
		t.Errorf("another month: %+v", got)
	}
	twice := p.Must(t, 409, "POST", "/transactions", p.entry("expense", "out Rent", 400_000*tzs, link))
	if !strings.Contains(twice.Message(), "already paid for February 2097") {
		t.Errorf("message: %s", twice.Message())
	}
	p.Must(t, 409, "POST", "/plan/items/"+id+"/skip", body{"period": "2097-02"})
	p.Must(t, 409, "DELETE", "/plan/items/"+id+"/skip", body{"period": "2097-02"})
	p.Must(t, 200, "POST", "/transactions/"+entry+"/void", body{"client_id": newID()})
	if got := p.month(t, "2097-02")["Rent"].Month; got.Status != "upcoming" || got.Actual != nil {
		t.Errorf("after voiding: %+v", got)
	}
	// The refused second payment left nothing behind.
	var list []struct{ Balance int64 }
	p.Must(t, 200, "GET", "/accounts", nil).Into(t, &list)
	if list[0].Balance != 5_000_000*tzs {
		t.Errorf("balance %d", list[0].Balance)
	}
}

func TestRealAmountAndLaterChanges(t *testing.T) {
	p := newPlanner(t, apptest.Start(t))
	id := p.plan(t, p.salary(nil))
	entry := p.Must(t, 201, "POST", "/transactions", p.entry("income", "in Salary", 1_900_000*tzs, body{"plan_item_id": id, "period": "2026-11"})).Data["id"].(string)
	check := func(step string, expected, actual int64) {
		t.Helper()
		got := p.month(t, "2026-11")["Salary"].Month
		if got.Status != "done" || got.Expected != expected || *got.Actual != actual || *got.Difference != actual-expected || got.DueOn != "2026-11-25" {
			t.Errorf("%s: %+v", step, got)
		}
	}
	check("received", 2_000_000*tzs, 1_900_000*tzs)

	p.Must(t, 200, "PATCH", "/plan/items/"+id, body{"amount": 2_200_000 * tzs, "due_day": 28})
	check("after a raise", 2_000_000*tzs, 1_900_000*tzs)
	if got := p.month(t, "2097-01")["Salary"].Month; got.Expected != 2_200_000*tzs || got.DueOn != "2097-01-28" {
		t.Errorf("open month: %+v", got)
	}

	corrected := p.Must(t, 200, "PUT", "/transactions/"+entry, p.entry("income", "in Salary", 1_950_000*tzs, nil)).Data["id"].(string)
	check("after a correction", 2_000_000*tzs, 1_950_000*tzs)
	p.Must(t, 200, "PATCH", "/plan/items/"+id, body{"archived": true})
	check("after archiving", 2_000_000*tzs, 1_950_000*tzs)
	if got := p.month(t, "2097-01"); len(got) != 0 {
		t.Errorf("archived items are not due: %+v", got)
	}
	// Corrected into an expense, it is no salary any more.
	p.Must(t, 200, "PUT", "/transactions/"+corrected, p.entry("expense", "out Food", 100*tzs, nil))
	if got := p.month(t, "2026-11"); len(got) != 0 {
		t.Errorf("no longer settled: %+v", got)
	}
}

func TestSkip(t *testing.T) {
	p := newPlanner(t, apptest.Start(t))
	id := p.plan(t, p.rent(nil))
	path, period := "/plan/items/"+id+"/skip", body{"period": "2097-01"}
	for range 2 {
		month := p.Must(t, 200, "POST", path, period).Data["month"].(map[string]any)
		if month["status"] != "skipped" {
			t.Fatalf("got %v", month)
		}
	}
	p.Must(t, 409, "POST", "/transactions", p.entry("expense", "out Rent", tzs, body{"plan_item_id": id, "period": "2097-01"}))
	for range 2 {
		month := p.Must(t, 200, "DELETE", path, period).Data["month"].(map[string]any)
		if month["status"] != "upcoming" {
			t.Fatalf("got %v", month)
		}
	}
	p.Must(t, 422, "POST", path, body{"period": "2025-01"})
	p.Must(t, 422, "POST", path, body{"period": "soon"})
}

func TestRefusedPlans(t *testing.T) {
	p := newPlanner(t, apptest.Start(t))
	p.Must(t, 422, "POST", "/plan/items", p.rent(body{"category_id": p.categories["in Salary"]}))
	p.Must(t, 404, "POST", "/plan/items", p.rent(body{"account_id": newID()}))
	p.Must(t, 422, "GET", "/plan/items?month=2026", nil)
	id := p.plan(t, p.rent(nil))
	p.Must(t, 422, "POST", "/transactions", p.entry("income", "in Salary", tzs, body{"plan_item_id": id, "period": "2097-01"}))
	p.Must(t, 422, "POST", "/transactions", p.entry("expense", "out Rent", tzs, body{"plan_item_id": id}))
	p.Must(t, 422, "POST", "/transactions", p.entry("expense", "out Rent", tzs, body{"plan_item_id": id, "period": "2025-01"}))
	p.Must(t, 422, "PATCH", "/plan/items/"+id, body{"due_on": "2097-01-01"})

	once := p.plan(t, p.rent(body{"title": "School", "due_day": nil, "starts_on": "", "schedule": "once", "due_on": "2097-01-10"}))
	p.Must(t, 200, "PATCH", "/plan/items/"+once, body{"due_on": "2097-02-10"})
	p.Must(t, 200, "POST", "/plan/items/"+once+"/skip", body{"period": "2097-02"})
	p.Must(t, 409, "PATCH", "/plan/items/"+once, body{"due_on": "2097-03-10"})
}

func TestDailyUse(t *testing.T) {
	p := newPlanner(t, apptest.Start(t))
	p.Must(t, 200, "PATCH", "/me", body{"daily_limit": 15_000 * tzs})
	now := time.Now().In(dar)
	yesterday := time.Date(now.Year(), now.Month(), now.Day()-1, 23, 30, 0, 0, dar)
	spend := func(category string, amount int64, at time.Time, extra body) {
		t.Helper()
		entry := p.entry("expense", category, amount*tzs, with(body{"occurred_at": at.Format(time.RFC3339)}, extra))
		p.Must(t, 201, "POST", "/transactions", entry)
	}
	spend("out Food", 3_000, yesterday, nil)
	spend("out Food", 4_000, now, body{"fee": 500 * tzs})
	spend("out Rent", 90_000, now, nil) // not a daily category
	airtime := p.plan(t, p.rent(body{"title": "Bundle", "category_id": p.categories["out Airtime and data"]}))
	spend("out Airtime and data", 30_000, now, body{"plan_item_id": airtime, "period": "2097-01"}) // settled a bill

	var daily planning.DailyResponse
	p.Must(t, 200, "GET", "/plan/daily", nil).Into(t, &daily)
	if daily.SpentToday != 4_000*tzs || *daily.LeftToday != 11_000*tzs {
		t.Errorf("today: %+v", daily)
	}
	last := daily.Days[len(daily.Days)-2]
	if last.On != yesterday.Format(time.DateOnly) || last.Spent != 3_000*tzs {
		t.Errorf("23:30 belongs to its own day: %+v", last)
	}
	if daily.RecordDays != 1 || *daily.Average != 3_000*tzs || daily.Prediction != 15_000*tzs {
		t.Errorf("average: %+v", daily)
	}
}

func TestEvents(t *testing.T) {
	server := apptest.Start(t)
	p := newPlanner(t, server)
	rent := p.plan(t, p.rent(nil))
	p.plan(t, p.salary(nil))
	p.plan(t, p.salary(body{"kind": "income", "title": "Side work", "confirmed": false, "schedule": "once", "due_day": nil, "starts_on": "", "due_on": "2097-01-15"}))
	p.Must(t, 201, "POST", "/transactions", p.entry("expense", "out Rent", tzs, body{"plan_item_id": rent, "period": "2097-01"}))

	var userID string
	server.DB.Raw("SELECT id FROM users WHERE email = ?", p.Email).Scan(&userID)
	service := planning.NewService(server.DB, ledger.NewService(server.DB))
	var got []string
	err := database.InUserTx(t.Context(), server.DB, userID, false, func(tx *gorm.DB) error {
		events, err := service.Events(t.Context(), tx, time.Date(2096, 12, 31, 0, 0, 0, 0, time.UTC), time.Date(2097, 2, 28, 0, 0, 0, 0, time.UTC))
		for _, event := range events {
			got = append(got, fmt.Sprintf("%s %s %d %v", event.On.Format(time.DateOnly), event.Title, event.Amount/tzs, event.Confirmed))
		}
		return err
	})
	want := "2097-01-15 Side work 2000000 false, 2097-01-25 Salary 2000000 true, 2097-02-25 Salary 2000000 true, 2097-02-28 Rent -400000 true"
	if err != nil || strings.Join(got, ", ") != want {
		t.Errorf("got %s, %v", strings.Join(got, ", "), err)
	}
}

func TestPlansArePrivate(t *testing.T) {
	server := apptest.Start(t)
	a, b := newPlanner(t, server), newPlanner(t, server)
	item := a.rent(nil)
	id := a.plan(t, item)
	b.Must(t, 404, "PATCH", "/plan/items/"+id, body{"title": "Mine"})
	b.Must(t, 404, "POST", "/plan/items/"+id+"/skip", body{"period": "2097-01"})
	b.Must(t, 404, "DELETE", "/plan/items/"+id+"/skip", body{"period": "2097-01"})
	b.Must(t, 404, "POST", "/transactions", b.entry("expense", "out Rent", tzs, body{"plan_item_id": id, "period": "2097-01"}))
	b.Must(t, 404, "POST", "/plan/items", b.rent(body{"client_id": id}))
	if got := b.month(t, "2097-01"); len(got) != 0 {
		t.Errorf("visible to someone else: %+v", got)
	}
	server.Client().Must(t, 401, "GET", "/plan/daily", nil)
	export := a.Must(t, 200, "GET", "/me/export", nil)
	if !strings.Contains(string(export.Body), id) {
		t.Error("the export leaves out the plan")
	}
}
