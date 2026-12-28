//go:build integration

package forecast_test

import (
	"crypto/rand"
	"fmt"
	"strings"
	"testing"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/apptest"
	"financial-system/backend/internal/platform/database"
)

type body = map[string]any

const tzs = 100 // minor units in one shilling

func newID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}

// clock is noon in Dar es Salaam on a day that a test can move.
type clock struct{ day string }

func (c *clock) now() time.Time {
	day, _ := time.Parse(time.DateOnly, c.day)
	return day.Add(9 * time.Hour)
}

func (c *clock) text() string { return c.now().Format(time.RFC3339) }

type person struct {
	*apptest.Client
	clock      *clock
	crdb       string
	categories map[string]string
}

// newPerson has the plan of the worked example: 1,700,000 free on 28 December 2026.
func newPerson(t *testing.T) (person, *apptest.Server) {
	t.Helper()
	at := &clock{day: "2026-12-28"}
	server := apptest.StartAt(t, at.now)
	p := person{Client: server.User(t), clock: at, crdb: newID(), categories: map[string]string{}}
	p.Must(t, 200, "PATCH", "/me", body{"daily_limit": 15_000 * tzs, "emergency_minimum": 500_000 * tzs})
	p.Must(t, 201, "POST", "/accounts", body{"client_id": p.crdb, "name": "CRDB", "kind": "bank", "provider": "crdb", "opening_balance": 1_700_000 * tzs})
	var categories []struct{ ID, Name string }
	p.Must(t, 200, "GET", "/categories", nil).Into(t, &categories)
	for _, one := range categories {
		p.categories[one.Name] = one.ID
	}
	akiba := p.make(t, "/goals", body{"name": "Akiba"})
	land := p.make(t, "/investments", body{"title": "Land", "kind": "land"})
	p.Must(t, 200, "PUT", "/distribution-rules", body{"applies_to": "salary", "steps": []body{
		{"goal_id": akiba, "mode": "fixed", "value": 200_000 * tzs}, {"investment_id": land, "mode": "fixed", "value": 300_000 * tzs},
	}})
	return p, server
}

func (p person) make(t *testing.T, path string, item body) string {
	t.Helper()
	item["client_id"] = newID()
	return p.Must(t, 201, "POST", path, item).Data["id"].(string)
}

func (p person) plan(t *testing.T, kind, title string, amount int64, day int, starts string) string {
	t.Helper()
	category := "Rent"
	if kind != "bill" {
		category = "Salary"
	}
	return p.make(t, "/plan/items", body{
		"kind": kind, "title": title, "amount": amount * tzs, "schedule": "monthly", "due_day": day, "starts_on": starts, "category_id": p.categories[category],
	})
}

func (p person) example(t *testing.T) (rent, salary string) {
	t.Helper()
	rent = p.plan(t, "bill", "Rent", 400_000, 1, "2026-12-28")
	p.plan(t, "bill", "Electricity and internet", 120_000, 5, "2026-12-28")
	p.plan(t, "bill", "Family", 150_000, 10, "2026-12-28")
	return rent, p.plan(t, "salary", "Salary", 2_000_000, 25, "2026-12-28")
}

type answer struct {
	Verdict       string
	Target        struct{ With, Without int64 }
	Lowest        point
	LowestWithout point   `json:"lowest_without"`
	MaxNow        int64   `json:"max_now"`
	FirstSafeOn   *string `json:"first_safe_on"`
	Free          int64
	LateIncome    []struct{ Title string } `json:"late_income"`
	LateBills     []struct{ Title string } `json:"late_bills"`
	Possible      []struct{ Title string } `json:"possible_income"`
	Accounts      []struct{ Enough bool }
	Series        []struct{ On string }
}

type point struct {
	On   string
	Free int64
}

func phone() body {
	return body{"title": "Phone", "amount": 800_000 * tzs, "fee": 0, "buy_on": "", "target_on": "2027-01-31"}
}

func (p person) check(t *testing.T, purchase body) (got answer) {
	t.Helper()
	p.Must(t, 200, "POST", "/forecast/check", purchase).Into(t, &got)
	return got
}

func TestWorkedExampleThroughTheAPI(t *testing.T) {
	p, _ := newPerson(t)
	p.example(t)
	got := p.check(t, phone())
	if got.Verdict != "not_yet" || got.Target.With != 1_220_000*tzs || got.Target.Without != 2_020_000*tzs {
		t.Errorf("31 January: %+v", got)
	}
	if got.Lowest != (point{"2027-01-24", -175_000 * tzs}) || got.LowestWithout != (point{"2027-01-24", 625_000 * tzs}) || got.MaxNow != 125_000*tzs {
		t.Errorf("lowest and most: %+v", got)
	}
	if got.FirstSafeOn == nil || *got.FirstSafeOn != "2027-02-25" {
		t.Errorf("first safe day: %v", got.FirstSafeOn)
	}
	if len(got.Accounts) != 1 || !got.Accounts[0].Enough || len(got.Series) != 91 {
		t.Errorf("accounts and series: %+v, %d", got.Accounts, len(got.Series))
	}
	outlook := p.Must(t, 200, "GET", "/forecast?days=60", nil).Data
	next := outlook["next_income"].(map[string]any)
	if int64(outlook["max_now"].(float64)) != got.MaxNow || len(outlook["series"].([]any)) != 61 || next["on"] != "2027-01-25" {
		t.Errorf("outlook: %v %v", outlook["max_now"], next)
	}
}

func TestLateSalaryAndPossibleIncome(t *testing.T) {
	p, _ := newPerson(t)
	_, salary := p.example(t)
	p.clock.day = "2027-01-26"
	before := p.check(t, body{"title": "Shoes", "amount": 10_000 * tzs})
	if len(before.LateIncome) != 1 || before.LateIncome[0].Title != "Salary" || len(before.LateBills) != 3 {
		t.Fatalf("late: %+v", before)
	}
	p.Must(t, 201, "POST", "/transactions", body{
		"client_id": newID(), "type": "income", "amount": 2_000_000 * tzs, "account_id": p.crdb, "category_id": p.categories["Salary"],
		"occurred_at": p.clock.text(), "plan_item_id": salary, "period": "2027-01",
	})
	after := p.check(t, body{"title": "Shoes", "amount": 10_000 * tzs})
	if len(after.LateIncome) != 0 || after.Target.With-before.Target.With != 2_000_000*tzs || after.MaxNow <= before.MaxNow {
		t.Errorf("recorded late: %+v, before %+v", after, before)
	}
	p.make(t, "/plan/items", body{
		"kind": "income", "title": "Logo work", "amount": 5_000_000 * tzs, "schedule": "once", "due_on": "2027-02-01", "confirmed": false, "category_id": p.categories["Salary"],
	})
	possible := p.check(t, body{"title": "Shoes", "amount": 10_000 * tzs, "target_on": "2027-02-02"})
	if possible.MaxNow != after.MaxNow || len(possible.Possible) != 1 {
		t.Errorf("unconfirmed income changed the answer: %+v", possible)
	}
}

func TestABillPaidTodayCountsOnce(t *testing.T) {
	p, _ := newPerson(t)
	rent, _ := p.example(t)
	p.clock.day = "2027-01-01"
	before := p.check(t, phone())
	if len(before.LateBills) != 1 || before.Free != 1_700_000*tzs {
		t.Fatalf("due today: %+v", before)
	}
	p.Must(t, 201, "POST", "/transactions", body{
		"client_id": newID(), "type": "expense", "amount": 400_000 * tzs, "account_id": p.crdb, "category_id": p.categories["Rent"],
		"occurred_at": p.clock.text(), "plan_item_id": rent, "period": "2027-01",
	})
	after := p.check(t, phone())
	if len(after.LateBills) != 0 || after.Free != 1_300_000*tzs || after.Target != before.Target || after.Lowest != before.Lowest || after.MaxNow != before.MaxNow {
		t.Errorf("paid: %+v, before %+v", after, before)
	}
}

func TestOwedMoneyThatIsLate(t *testing.T) {
	p, _ := newPerson(t)
	before := p.check(t, phone())
	p.make(t, "/debts", body{"person": "Neema", "direction": "borrowed", "due_on": "2026-12-20", "amount": 50_000 * tzs, "account_id": p.crdb, "occurred_at": p.clock.text()})
	after := p.check(t, phone())
	if len(after.LateBills) != 1 || after.Target.With != before.Target.With || after.MaxNow != before.MaxNow {
		t.Errorf("borrowed and already due: %+v, before %+v", after, before)
	}
}

func TestPredictionAgainstWhatHappened(t *testing.T) {
	p, _ := newPerson(t)
	p.example(t)
	if first := p.Must(t, 200, "GET", "/forecast", nil).Data; first["last_month"] != nil {
		t.Errorf("no month before: %v", first["last_month"])
	}
	spend := func(amount int64) {
		p.Must(t, 201, "POST", "/transactions", body{
			"client_id": newID(), "type": "expense", "amount": amount * tzs, "account_id": p.crdb, "category_id": p.categories["Food"], "occurred_at": p.clock.text(),
		})
	}
	p.clock.day = "2026-12-30"
	spend(60_000)
	p.Must(t, 200, "GET", "/forecast", nil) // the first prediction stays
	p.clock.day = "2027-01-02"
	spend(5_000)
	last := p.Must(t, 200, "GET", "/forecast", nil).Data["last_month"].(map[string]any)
	if last["month"] != "2026-12" || last["predicted"] != float64(1_655_000*tzs) || last["actual"] != float64(1_640_000*tzs) {
		t.Errorf("last month: %v", last)
	}
}

func TestSavedQuestions(t *testing.T) {
	p, server := newPerson(t)
	p.example(t)
	question := phone()
	question["client_id"] = newID()
	saved := p.Must(t, 201, "POST", "/forecast/checks", question).Data
	p.Must(t, 200, "POST", "/forecast/checks", question)
	if saved["safe_from"] != "2027-02-25" || saved["verdict_today"] != "not_yet" || saved["first_safe_on"] != "2027-02-25" {
		t.Errorf("saved: %v", saved)
	}
	other := server.User(t)
	path := "/forecast/checks/" + saved["id"].(string)
	other.Must(t, 404, "DELETE", path, nil)
	other.Must(t, 404, "POST", "/forecast/checks", question)
	var list []any
	other.Must(t, 200, "GET", "/forecast/checks", nil).Into(t, &list)
	if len(list) != 0 {
		t.Error("someone else's question is on the list")
	}
	if export := string(p.Must(t, 200, "GET", "/me/export", nil).Body); !strings.Contains(export, saved["id"].(string)) {
		t.Error("the export leaves out the question")
	}
	p.Must(t, 204, "DELETE", path, nil)
	p.Must(t, 404, "DELETE", path, nil)
}

func TestRefusedQuestions(t *testing.T) {
	p, server := newPerson(t)
	for field, purchase := range map[string]body{
		"title":     {"title": " ", "amount": 1},
		"amount":    {"title": "Phone", "amount": 0},
		"fee":       {"title": "Phone", "amount": 1, "fee": -1},
		"buy_on":    {"title": "Phone", "amount": 1, "buy_on": "2026-12-27"},
		"target_on": {"title": "Phone", "amount": 1, "buy_on": "2027-01-10", "target_on": "2027-01-09"},
	} {
		if got := p.Must(t, 422, "POST", "/forecast/check", purchase); got.Field(field) == "" {
			t.Errorf("%s: %s", field, got.Body)
		}
	}
	p.Must(t, 422, "POST", "/forecast/check", body{"title": "Phone", "amount": 1, "target_on": "2027-12-29"})
	p.Must(t, 422, "GET", "/forecast?days=366", nil)
	server.Client().Must(t, 401, "GET", "/forecast", nil)
}

func TestAYearOfEntriesAnswersFast(t *testing.T) {
	p, server := newPerson(t)
	p.example(t)
	fill := `WITH person AS (SELECT ?::uuid AS id),
		made AS (INSERT INTO transactions (user_id, type, occurred_at, amount, fee, source, client_id)
			SELECT person.id, 'expense', timestamptz '2025-12-28 09:00Z' + n * interval '2 hours', 100, 0, 'manual', gen_random_uuid()
			FROM person, generate_series(1, 4300) n RETURNING id, user_id)
		INSERT INTO transaction_lines (user_id, transaction_id, account_id, category_id, amount)
			SELECT user_id, id, ?::uuid, NULL::uuid, -100 FROM made UNION ALL SELECT user_id, id, NULL, ?::uuid, 100 FROM made`
	var userID string
	server.DB.Raw("SELECT id FROM users WHERE email = ?", p.Email).Scan(&userID)
	err := database.InUserTx(t.Context(), server.DB, userID, true, func(tx *gorm.DB) error {
		return tx.Exec(fill, userID, p.crdb, p.categories["Food"]).Error
	})
	if err != nil {
		t.Fatal(err)
	}
	best := time.Hour
	for range 5 {
		start := time.Now()
		p.check(t, phone())
		best = min(best, time.Since(start))
	}
	t.Logf("answered in %s", best)
	if best > 200*time.Millisecond && !apptest.Race {
		t.Errorf("took %s", best)
	}
}
