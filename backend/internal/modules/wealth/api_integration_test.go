//go:build integration

package wealth_test

import (
	"crypto/rand"
	"fmt"
	"strings"
	"sync"
	"testing"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/apptest"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/planning"
	"financial-system/backend/internal/modules/wealth"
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

func now() string { return time.Now().UTC().Format(time.RFC3339) }

type owner struct {
	*apptest.Client
	crdb, mpesa, salary, food string
}

func newOwner(t *testing.T, server *apptest.Server, opening int64) owner {
	t.Helper()
	o := owner{Client: server.User(t), crdb: newID(), mpesa: newID()}
	for id, name := range map[string]string{o.crdb: "CRDB", o.mpesa: "M-Pesa"} {
		o.Must(t, 201, "POST", "/accounts", body{"client_id": id, "name": name, "kind": "bank", "provider": "other", "opening_balance": opening * tzs})
	}
	var categories []struct{ ID, Name string }
	o.Must(t, 200, "GET", "/categories", nil).Into(t, &categories)
	for _, one := range categories {
		switch one.Name {
		case "Salary":
			o.salary = one.ID
		case "Food":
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

func (o owner) goal(t *testing.T, name string) string {
	t.Helper()
	return o.make(t, "/goals", body{"name": name, "target": 1_000_000 * tzs})
}

func (o owner) land(t *testing.T) string {
	t.Helper()
	return o.make(t, "/investments", body{"title": "Land in Kigamboni", "kind": "land", "target": 5_000_000 * tzs})
}

func (o owner) move(account string, amount int64) body {
	return body{"client_id": newID(), "account_id": account, "amount": amount * tzs}
}

func (o owner) pay(account string, amount int64) body {
	return body{"client_id": newID(), "account_id": account, "amount": amount * tzs, "occurred_at": now()}
}

func (o owner) income(t *testing.T, amount int64, shares ...body) string {
	t.Helper()
	return o.Must(t, 201, "POST", "/transactions", o.incomeBody(amount, shares...)).Data["id"].(string)
}

func (o owner) incomeBody(amount int64, shares ...body) body {
	entry := body{"client_id": newID(), "type": "income", "amount": amount * tzs, "account_id": o.crdb, "category_id": o.salary, "occurred_at": now()}
	if shares != nil {
		entry["distribution"] = shares
	}
	return entry
}

type balances struct{ Balance, SetAside, Free int64 }

// account answers in whole shillings.
func (o owner) account(t *testing.T, id string) balances {
	t.Helper()
	var list []struct {
		ID       string
		Balance  int64
		SetAside int64 `json:"set_aside"`
		Free     int64
	}
	o.Must(t, 200, "GET", "/accounts", nil).Into(t, &list)
	for _, one := range list {
		if one.ID == id {
			return balances{one.Balance / tzs, one.SetAside / tzs, one.Free / tzs}
		}
	}
	t.Fatal("account not found")
	return balances{}
}

func (o owner) want(t *testing.T, step, account string, want balances) {
	t.Helper()
	if got := o.account(t, account); got != want {
		t.Errorf("%s: got %+v, want %+v", step, got, want)
	}
}

// number reads one amount of a record in whole shillings.
func number(data map[string]any, field string) int64 { return int64(data[field].(float64)) / tzs }

func TestSalaryIsDistributedAndTakenBack(t *testing.T) {
	o := newOwner(t, apptest.Start(t), 0)
	akiba, land := o.goal(t, "Emergency"), o.land(t)
	rule := body{"applies_to": "salary", "steps": []body{
		{"goal_id": akiba, "mode": "fixed", "value": 200_000 * tzs}, {"investment_id": land, "mode": "percent", "value": 1500},
	}}
	o.Must(t, 200, "PUT", "/distribution-rules", rule)
	o.Must(t, 200, "PUT", "/distribution-rules", rule)
	var shares []struct {
		GoalID       string `json:"goal_id"`
		InvestmentID string `json:"investment_id"`
		Name         string
		Amount       int64
	}
	o.Must(t, 200, "POST", "/distribution-rules/preview", body{"applies_to": "salary", "amount": 2_000_000 * tzs}).Into(t, &shares)
	if len(shares) != 2 || shares[0].Name != "Emergency" || shares[0].Amount != 200_000*tzs || shares[1].Amount != 300_000*tzs {
		t.Fatalf("preview: %+v", shares)
	}
	entry := o.income(t, 2_000_000, body{"goal_id": akiba, "amount": shares[0].Amount}, body{"investment_id": land, "amount": shares[1].Amount})
	o.want(t, "received", o.crdb, balances{2_000_000, 500_000, 1_500_000})

	// Any akiba can be followed back to its income.
	goal := o.Must(t, 200, "GET", "/goals/"+akiba, nil).Data
	source := goal["moves"].([]any)[0].(map[string]any)["transaction"].(map[string]any)
	if number(goal, "held") != 200_000 || source["id"] != entry || source["type"] != "income" {
		t.Errorf("history: %v", goal)
	}
	o.Must(t, 200, "POST", "/transactions/"+entry+"/void", body{"client_id": newID()})
	o.want(t, "voided", o.crdb, balances{0, 0, 0})
	if left := o.Must(t, 200, "GET", "/goals/"+akiba, nil).Data; number(left, "held") != 0 || len(left["moves"].([]any)) != 2 {
		t.Errorf("after voiding: %v", left)
	}
}

func TestCorrectingADistributedIncome(t *testing.T) {
	o := newOwner(t, apptest.Start(t), 0)
	akiba, land := o.goal(t, "Emergency"), o.land(t)
	shares := []body{{"goal_id": akiba, "amount": 200_000 * tzs}, {"investment_id": land, "amount": 300_000 * tzs}}
	entry := o.income(t, 2_000_000, shares...)
	correct := func(id string, change body) string {
		t.Helper()
		return o.Must(t, 200, "PUT", "/transactions/"+id, change).Data["id"].(string)
	}
	entry = correct(entry, o.incomeBody(1_900_000))
	o.want(t, "kept", o.crdb, balances{1_900_000, 500_000, 1_400_000})
	entry = correct(entry, o.incomeBody(250_000))
	o.want(t, "smaller than the shares", o.crdb, balances{250_000, 250_000, 0})
	entry = correct(entry, o.incomeBody(2_000_000))
	o.want(t, "nothing was said", o.crdb, balances{2_000_000, 250_000, 1_750_000})
	none := o.incomeBody(2_000_000)
	none["distribution"] = []body{}
	entry = correct(entry, none)
	o.want(t, "switched off", o.crdb, balances{2_000_000, 0, 2_000_000})
	entry = correct(entry, o.incomeBody(2_000_000, shares...))
	o.want(t, "switched on", o.crdb, balances{2_000_000, 500_000, 1_500_000})

	// What was used cannot be taken back, but the income can still be corrected.
	o.Must(t, 200, "POST", "/investments/"+land+"/payments", o.pay(o.crdb, 300_000))
	refused := o.Must(t, 409, "POST", "/transactions/"+entry+"/void", body{"client_id": newID()})
	if !strings.Contains(refused.Message(), "already used") {
		t.Errorf("message: %s", refused.Message())
	}
	o.want(t, "refused", o.crdb, balances{1_700_000, 200_000, 1_500_000})
	correct(entry, o.incomeBody(2_100_000))
	o.want(t, "corrected after use", o.crdb, balances{1_800_000, 200_000, 1_600_000})
}

func TestSettingAside(t *testing.T) {
	o := newOwner(t, apptest.Start(t), 100_000)
	akiba := o.goal(t, "Emergency")
	path := "/goals/" + akiba + "/moves"
	aside := o.move(o.crdb, 60_000)
	o.Must(t, 200, "POST", path, aside)
	o.Must(t, 200, "POST", path, aside) // the same client_id moves it once
	o.want(t, "set aside", o.crdb, balances{100_000, 60_000, 40_000})
	if refused := o.Must(t, 422, "POST", path, o.move(o.crdb, 40_001)); !strings.Contains(refused.Field("amount"), "Only 40,000 is free in CRDB") {
		t.Errorf("message: %s", refused.Field("amount"))
	}
	o.Must(t, 422, "POST", path, o.move(o.mpesa, -1)) // nothing is set aside there
	o.Must(t, 409, "PATCH", "/goals/"+akiba, body{"archived": true})
	o.Must(t, 200, "POST", path, o.move(o.crdb, -60_000))
	o.want(t, "released", o.crdb, balances{100_000, 0, 100_000})
	o.Must(t, 200, "PATCH", "/goals/"+akiba, body{"archived": true})
	o.Must(t, 409, "POST", path, o.move(o.crdb, 1))
	o.Must(t, 404, "POST", path, o.move(newID(), 1))
}

func TestTwoDevicesCannotSetAsideTheSameMoney(t *testing.T) {
	o := newOwner(t, apptest.Start(t), 100_000)
	path := "/goals/" + o.goal(t, "Emergency") + "/moves"
	var wait sync.WaitGroup
	statuses := make([]int, 6)
	for i := range statuses {
		wait.Go(func() { statuses[i] = o.Do("POST", path, o.move(o.crdb, 70_000)).Status })
	}
	wait.Wait()
	accepted := 0
	for _, status := range statuses {
		if status == 200 {
			accepted++
		} else if status != 422 {
			t.Errorf("status %d", status)
		}
	}
	if accepted != 1 {
		t.Errorf("%d were accepted", accepted)
	}
	o.want(t, "together", o.crdb, balances{100_000, 70_000, 30_000})
}

func TestInvestmentPayments(t *testing.T) {
	o := newOwner(t, apptest.Start(t), 1_000_000)
	land := o.land(t)
	path := "/investments/" + land
	o.Must(t, 200, "POST", path+"/moves", o.move(o.crdb, 300_000))
	o.want(t, "set aside", o.crdb, balances{1_000_000, 300_000, 700_000})
	first := o.pay(o.crdb, 500_000)
	first["fee"] = 1_000 * tzs
	o.Must(t, 200, "POST", path+"/payments", first)
	o.Must(t, 200, "POST", path+"/payments", first)
	o.want(t, "300,000 was set aside, 200,000 was free", o.crdb, balances{499_000, 0, 499_000})
	o.Must(t, 200, "POST", path+"/payments", o.pay(o.mpesa, 250_000))
	o.Must(t, 200, "POST", path+"/payments", body{"client_id": newID(), "amount": 2_000_000 * tzs, "before": true, "occurred_at": "2025-03-01T09:00:00Z"})

	var list []struct {
		ID      string
		Account *struct{ Name string }
		Payee   string
	}
	o.Must(t, 200, "GET", "/transactions?investment_id="+land, nil).Into(t, &list)
	if len(list) != 3 || list[0].Account.Name != "M-Pesa" || list[1].Account.Name != "CRDB" || list[2].Account != nil || list[0].Payee != "Land in Kigamboni" {
		t.Errorf("payments: %+v", list)
	}
	view := o.Must(t, 200, "POST", path+"/returns", o.pay(o.mpesa, 50_000)).Data
	if number(view, "paid_in") != 2_750_000 || number(view, "money_back") != 50_000 || number(view, "value") != 2_700_000 || number(view, "left") != 2_250_000 || view["valued_on"] != nil {
		t.Errorf("sums: %v", view)
	}
	o.Must(t, 200, "POST", path+"/valuations", body{"valued_on": "2026-06-01", "value": 1})
	o.Must(t, 200, "POST", path+"/valuations", body{"valued_on": "2026-06-01", "value": 3_500_000 * tzs})
	view = o.Must(t, 200, "POST", path+"/valuations", body{"valued_on": "2026-01-01", "value": 3_000_000 * tzs}).Data
	if number(view, "value") != 3_500_000 || view["valued_on"] != "2026-06-01" || len(view["valuations"].([]any)) != 2 {
		t.Errorf("value: %v", view)
	}
	// Cancelling the payment from CRDB sets the 300,000 aside again.
	o.Must(t, 200, "POST", "/transactions/"+list[1].ID+"/void", body{"client_id": newID()})
	o.want(t, "cancelled", o.crdb, balances{1_000_000, 300_000, 700_000})

	o.Must(t, 422, "POST", path+"/payments", body{"client_id": newID(), "amount": tzs, "before": true, "account_id": o.crdb, "occurred_at": now()})
	withFee := o.pay(o.crdb, 1)
	withFee["fee"] = 1
	o.Must(t, 422, "POST", path+"/returns", withFee)
	o.Must(t, 422, "POST", path+"/valuations", body{"valued_on": "2099-01-01", "value": 1})
}

func TestDebts(t *testing.T) {
	o := newOwner(t, apptest.Start(t), 500_000)
	lend := body{"client_id": newID(), "person": "Juma", "direction": "lent", "due_on": "2027-02-01", "amount": 100_000 * tzs, "account_id": o.crdb, "occurred_at": now()}
	id := o.Must(t, 201, "POST", "/debts", lend).Data["id"].(string)
	o.Must(t, 200, "POST", "/debts", lend)
	o.want(t, "lent", o.crdb, balances{400_000, 0, 400_000})
	view := o.Must(t, 200, "POST", "/debts/"+id+"/repayments", o.pay(o.mpesa, 40_000)).Data
	if number(view, "outstanding") != 60_000 || number(view, "repaid") != 40_000 {
		t.Errorf("after 40,000: %v", view)
	}
	if over := o.Must(t, 422, "POST", "/debts/"+id+"/repayments", o.pay(o.mpesa, 60_001)); over.Field("amount") != "Only 60,000 is left to repay" {
		t.Errorf("message: %s", over.Field("amount"))
	}
	for _, kind := range []string{"income", "expense"} {
		var list []any
		o.Must(t, 200, "GET", "/transactions?type="+kind, nil).Into(t, &list)
		if len(list) != 0 {
			t.Errorf("a debt counts as %s: %v", kind, list)
		}
	}
	o.Must(t, 409, "PATCH", "/debts/"+id, body{"archived": true})
	var entries []struct{ ID, Payee string }
	o.Must(t, 200, "GET", "/transactions?debt_id="+id, nil).Into(t, &entries)
	if len(entries) != 2 || entries[0].Payee != "Juma" {
		t.Fatalf("entries: %+v", entries)
	}
	o.Must(t, 409, "POST", "/transactions/"+entries[1].ID+"/void", body{"client_id": newID()})

	// A debt from before the system changes no account.
	old := o.Must(t, 201, "POST", "/debts", body{"client_id": newID(), "person": "Bank", "direction": "borrowed", "before": true, "amount": 70_000 * tzs, "occurred_at": "2025-01-01T09:00:00Z"}).Data
	o.want(t, "from before", o.crdb, balances{400_000, 0, 400_000})
	path := "/debts/" + old["id"].(string)
	back := o.pay(o.crdb, 70_000)
	back["fee"] = 500 * tzs
	if done := o.Must(t, 200, "POST", path+"/repayments", back).Data; number(done, "outstanding") != 0 {
		t.Errorf("repaid: %v", done)
	}
	o.want(t, "repaid with a fee", o.crdb, balances{329_500, 0, 329_500})
	o.Must(t, 200, "PATCH", path, body{"archived": true, "due_on": ""})
	o.Must(t, 422, "POST", "/debts", body{"client_id": newID(), "person": "X", "direction": "gift", "amount": 1, "account_id": o.crdb, "occurred_at": now()})
}

func TestRefusedDistributions(t *testing.T) {
	o := newOwner(t, apptest.Start(t), 0)
	akiba := o.goal(t, "Emergency")
	share := func(amount int64) body { return body{"goal_id": akiba, "amount": amount * tzs} }
	o.Must(t, 422, "POST", "/transactions", o.incomeBody(100, share(101)))
	o.Must(t, 422, "POST", "/transactions", o.incomeBody(100, share(10), share(10)))
	o.Must(t, 404, "POST", "/transactions", o.incomeBody(100, body{"goal_id": newID(), "amount": 1}))
	expense := o.incomeBody(100, share(1))
	expense["type"], expense["category_id"] = "expense", o.food
	o.Must(t, 422, "POST", "/transactions", expense)
	o.want(t, "nothing was saved", o.crdb, balances{0, 0, 0})
	for name, steps := range map[string][]body{
		"more than 100 percent": {{"goal_id": akiba, "mode": "percent", "value": 10_001}},
		"no amount":             {{"goal_id": akiba, "mode": "fixed", "value": 0}},
		"no target":             {{"mode": "fixed", "value": 1}},
		"twice":                 {{"goal_id": akiba, "mode": "fixed", "value": 1}, {"goal_id": akiba, "mode": "fixed", "value": 1}},
	} {
		if got := o.Do("PUT", "/distribution-rules", body{"applies_to": "salary", "steps": steps}).Status; got != 422 {
			t.Errorf("%s: %d", name, got)
		}
	}
}

func TestFinishDayAndEvents(t *testing.T) {
	server := apptest.Start(t)
	o := newOwner(t, server, 1_000_000)
	akiba := o.goal(t, "Emergency")
	if goal := o.Must(t, 200, "GET", "/goals/"+akiba, nil).Data; goal["finish_on"] != nil {
		t.Errorf("without a rule: %v", goal["finish_on"])
	}
	o.Must(t, 200, "PUT", "/distribution-rules", body{"applies_to": "salary", "steps": []body{{"goal_id": akiba, "mode": "percent", "value": 2000}}})
	o.Must(t, 201, "POST", "/plan/items", body{
		"client_id": newID(), "kind": "salary", "title": "Salary", "amount": 2_000_000 * tzs, "schedule": "monthly", "due_day": 25, "starts_on": "2097-01-01", "category_id": o.salary,
	})
	o.Must(t, 201, "POST", "/debts", body{"client_id": newID(), "person": "Neema", "direction": "borrowed", "due_on": "2097-01-10", "amount": 30_000 * tzs, "account_id": o.crdb, "occurred_at": now()})
	o.Must(t, 201, "POST", "/debts", body{"client_id": newID(), "person": "Juma", "direction": "lent", "due_on": "2097-01-10", "amount": 30_000 * tzs, "account_id": o.crdb, "occurred_at": now()})

	money := ledger.NewService(server.DB)
	service := wealth.NewService(server.DB, money, planning.NewService(server.DB, money))
	var userID string
	server.DB.Raw("SELECT id FROM users WHERE email = ?", o.Email).Scan(&userID)
	var got []string
	err := database.InUserTx(t.Context(), server.DB, userID, false, func(tx *gorm.DB) error {
		events, err := service.Events(t.Context(), tx, time.Date(2096, 12, 31, 0, 0, 0, 0, time.UTC), time.Date(2097, 2, 28, 0, 0, 0, 0, time.UTC))
		for _, event := range events {
			got = append(got, fmt.Sprintf("%s %s %d", event.On.Format(time.DateOnly), event.Title, event.Amount/tzs))
		}
		return err
	})
	if want := "2097-01-10 Neema -30000, 2097-01-25 Emergency -400000, 2097-02-25 Emergency -400000"; err != nil || strings.Join(got, ", ") != want {
		t.Errorf("events: %v, %v", got, err)
	}

	// 400,000 from each salary reaches 1,000,000 with the third one.
	first := time.Now().AddDate(0, 0, 40)
	first = time.Date(first.Year(), first.Month(), 1, 0, 0, 0, 0, time.UTC)
	o.Must(t, 201, "POST", "/plan/items", body{
		"client_id": newID(), "kind": "salary", "title": "Job", "amount": 2_000_000 * tzs, "schedule": "monthly", "due_day": 25, "starts_on": first.Format(time.DateOnly), "category_id": o.salary,
	})
	if goal := o.Must(t, 200, "GET", "/goals/"+akiba, nil).Data; goal["finish_on"] != first.AddDate(0, 2, 24).Format(time.DateOnly) {
		t.Errorf("finish: %v", goal["finish_on"])
	}
}

func TestWealthIsPrivate(t *testing.T) {
	server := apptest.Start(t)
	a, b := newOwner(t, server, 100_000), newOwner(t, server, 100_000)
	goal, land := a.goal(t, "Emergency"), a.land(t)
	debt := a.Must(t, 201, "POST", "/debts", body{"client_id": newID(), "person": "Juma", "direction": "lent", "amount": tzs, "account_id": a.crdb, "occurred_at": now()}).Data["id"].(string)
	b.Must(t, 404, "GET", "/goals/"+goal, nil)
	b.Must(t, 404, "PATCH", "/goals/"+goal, body{"name": "Mine"})
	b.Must(t, 404, "POST", "/goals/"+goal+"/moves", b.move(b.crdb, 1))
	b.Must(t, 404, "GET", "/investments/"+land, nil)
	b.Must(t, 404, "PATCH", "/investments/"+land, body{"title": "Mine"})
	for _, path := range []string{"/payments", "/returns"} {
		b.Must(t, 404, "POST", "/investments/"+land+path, b.pay(b.crdb, 1))
	}
	b.Must(t, 404, "POST", "/investments/"+land+"/moves", b.move(b.crdb, 1))
	b.Must(t, 404, "POST", "/investments/"+land+"/valuations", body{"valued_on": "2026-01-01", "value": 1})
	b.Must(t, 404, "PATCH", "/debts/"+debt, body{"person": "Mine"})
	b.Must(t, 404, "POST", "/debts/"+debt+"/repayments", b.pay(b.crdb, 1))
	b.Must(t, 404, "POST", "/transactions", b.incomeBody(10, body{"goal_id": goal, "amount": 1}))
	b.Must(t, 404, "PUT", "/distribution-rules", body{"applies_to": "salary", "steps": []body{{"investment_id": land, "mode": "fixed", "value": 1}}})
	a.Must(t, 404, "POST", "/goals/"+goal+"/moves", a.move(b.crdb, 1))
	for _, path := range []string{"/goals", "/investments", "/debts", "/transactions?investment_id=" + land + "&limit=1"} {
		var list []any
		b.Must(t, 200, "GET", path, nil).Into(t, &list)
		if len(list) != 0 {
			t.Errorf("%s shows records of someone else", path)
		}
	}
	server.Client().Must(t, 401, "GET", "/goals", nil)
	if export := string(a.Must(t, 200, "GET", "/me/export", nil).Body); !strings.Contains(export, goal) || !strings.Contains(export, land) || !strings.Contains(export, debt) {
		t.Error("the export leaves out wealth")
	}
}
