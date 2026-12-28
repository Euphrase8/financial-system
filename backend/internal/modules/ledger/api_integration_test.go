//go:build integration

package ledger_test

import (
	"encoding/json"
	"math/rand/v2"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"financial-system/backend/internal/apptest"
)

func (w wallet) list(t *testing.T, query string) page {
	t.Helper()
	var found page
	if err := json.Unmarshal(w.Must(t, 200, "GET", "/transactions?"+query, nil).Body, &found); err != nil {
		t.Fatal(err)
	}
	return found
}

func TestTransferWithFeeLosesOnlyTheFee(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	crdb, mpesa := w.account(t, "CRDB", 500_000*tzs), w.account(t, "M-Pesa", 0)
	saved := w.Must(t, 201, "POST", "/transactions", move(crdb, mpesa, 100_000*tzs, 500*tzs))
	if change := saved.Data["change"].(float64); change != -500*tzs {
		t.Errorf("change = %v, want -500", change)
	}
	balances := w.balances(t, "")
	if balances[crdb] != 399_500*tzs || balances[mpesa] != 100_000*tzs {
		t.Fatalf("balances = %v", balances)
	}
	view := w.list(t, "type=transfer").Data[0]
	if view.Account.ID != crdb || view.ToAccount == nil || view.ToAccount.ID != mpesa || view.Category != nil {
		t.Fatalf("the transfer reads wrongly: %+v", view)
	}
	w.Must(t, 422, "POST", "/transactions", move(crdb, crdb, 1000, 0))
}

func TestSameClientIDIsSavedOnce(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	account := w.account(t, "CRDB", 100_000*tzs)
	entry := w.spend(account, 5_000*tzs, nil)
	statuses := make([]int, 6)
	var wait sync.WaitGroup
	for i := range statuses {
		// Each device has its own copy of the cookies.
		device := *w.Client
		device.Cookies = map[string]string{"session": w.Cookies["session"]}
		wait.Go(func() { statuses[i] = device.Do("POST", "/transactions", entry).Status })
	}
	wait.Wait()
	created := 0
	for _, status := range statuses {
		if status == 201 {
			created++
		} else if status != 200 {
			t.Errorf("status %d, want 200 or 201", status)
		}
	}
	if created != 1 {
		t.Errorf("%d answers said created, want 1", created)
	}
	w.wantBalance(t, account, 95_000*tzs)
}

func TestReferenceIsUsedOncePerAccount(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	mpesa, crdb := w.account(t, "M-Pesa", 100_000*tzs), w.account(t, "CRDB", 100_000*tzs)
	first := w.post(t, w.spend(mpesa, 1_000*tzs, body{"reference": "QX12", "payee": "Mama Lishe"}))
	refused := w.Must(t, 409, "POST", "/transactions", w.spend(mpesa, 2_000*tzs, body{"reference": "QX12"}))
	if message := refused.Field("reference"); !strings.Contains(message, "Mama Lishe") || !strings.Contains(message, "M-Pesa") {
		t.Errorf("the message must name the first entry: %q", message)
	}
	w.post(t, w.spend(crdb, 2_000*tzs, body{"reference": "QX12"}))
	w.wantBalance(t, mpesa, 99_000*tzs)
	w.Must(t, 200, "POST", "/transactions/"+first+"/void", body{"client_id": newID()})
	w.post(t, w.spend(mpesa, 2_000*tzs, body{"reference": "QX12"}))
}

func TestCorrectionFixesPastBalancesAndKeepsHistory(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	account := w.account(t, "CRDB", 100_000*tzs)
	wrong := w.post(t, w.spend(account, 5_000*tzs, body{"occurred_at": daysAgo(10), "reference": "R1"}))
	right := w.spend(account, 50_000*tzs, body{"occurred_at": daysAgo(10), "reference": "R1"})
	fixed := w.Must(t, 200, "PUT", "/transactions/"+wrong, right).Data["id"]
	if again := w.Must(t, 200, "PUT", "/transactions/"+wrong, right).Data["id"]; again != fixed {
		t.Fatal("sending the correction again must return the same entry")
	}
	w.wantBalance(t, account, 50_000*tzs)
	if past := w.balances(t, daysAgo(5))[account]; past != 50_000*tzs {
		t.Errorf("balance 5 days ago = %d", past)
	}
	if before := w.balances(t, daysAgo(15))[account]; before != 100_000*tzs {
		t.Errorf("balance 15 days ago = %d", before)
	}
	if shown := w.list(t, "type=expense"); shown.Total != 1 || shown.Data[0].Amount != 50_000*tzs {
		t.Errorf("only the right entry should show: %+v", shown)
	}
	history := w.list(t, "corrections=true")
	seen := map[string]bool{}
	for _, entry := range history.Data {
		seen[entry.Type] = true
		if entry.ID == wrong && entry.VoidedAt == nil {
			t.Error("the wrong entry must be marked")
		}
	}
	if history.Total != 4 || !seen["reversal"] {
		t.Errorf("history must hold opening, wrong, reversal and right: %+v", history)
	}
}

func TestVoidHappensOnce(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	account := w.account(t, "CRDB", 100_000*tzs)
	id, request := w.post(t, w.spend(account, 5_000*tzs, nil)), body{"client_id": newID()}
	w.Must(t, 200, "POST", "/transactions/"+id+"/void", request)
	w.Must(t, 200, "POST", "/transactions/"+id+"/void", request)
	w.Must(t, 409, "POST", "/transactions/"+id+"/void", body{"client_id": newID()})
	w.Must(t, 409, "PUT", "/transactions/"+id, w.spend(account, 1, nil))
	w.wantBalance(t, account, 100_000*tzs)
	for _, entry := range w.list(t, "corrections=true&type=reversal").Data {
		w.Must(t, 409, "POST", "/transactions/"+entry.ID+"/void", body{"client_id": newID()})
	}
}

func TestCashInHand(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	crdb, cash := w.account(t, "CRDB", 200_000*tzs), w.account(t, "Cash", 0)
	w.post(t, move(crdb, cash, 50_000*tzs, 0))
	w.post(t, w.spend(cash, 20_000*tzs, nil))
	w.wantBalance(t, cash, 30_000*tzs)
}

func TestCheckShowsAndClosesTheGap(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	account := w.account(t, "M-Pesa", 50_000*tzs)
	path := "/accounts/" + account + "/checks"
	w.Must(t, 404, "POST", path+"/adjust", body{"client_id": newID()})
	check := body{"client_id": newID(), "actual": 47_000 * tzs}
	if difference := w.Must(t, 201, "POST", path, check).Data["difference"].(float64); difference != -3_000*tzs {
		t.Fatalf("difference = %v", difference)
	}
	w.Must(t, 200, "POST", path, check)

	unexplained := w.Must(t, 201, "POST", path+"/adjust", body{"client_id": newID()})
	if name := unexplained.Data["category"].(body)["name"]; name != "Unexplained" || unexplained.Data["amount"].(float64) != 3_000*tzs {
		t.Fatalf("adjustment = %v", unexplained.Data)
	}
	w.wantBalance(t, account, 47_000*tzs)
	w.Must(t, 409, "POST", path+"/adjust", body{"client_id": newID()})

	// The forgotten entry turns up: it takes the place of the unexplained amount.
	w.Must(t, 200, "POST", "/transactions/"+unexplained.Data["id"].(string)+"/void", body{"client_id": newID()})
	w.post(t, w.spend(account, 3_000*tzs, body{"occurred_at": daysAgo(1)}))
	var accounts []struct {
		LastCheck struct{ Difference int64 } `json:"last_check"`
	}
	w.Must(t, 200, "GET", "/accounts", nil).Into(t, &accounts)
	if accounts[0].LastCheck.Difference != 0 {
		t.Fatalf("difference = %d, want 0", accounts[0].LastCheck.Difference)
	}
}

func TestRandomEntriesAlwaysAddUp(t *testing.T) {
	server := apptest.Start(t)
	w := newWallet(t, server)
	accounts := []string{w.account(t, "A", 900_000*tzs), w.account(t, "B", 0), w.account(t, "C", 12_345)}
	want := map[string]int64{accounts[0]: 900_000 * tzs, accounts[2]: 12_345}
	random := rand.New(rand.NewPCG(1, 2))
	type saved struct {
		id     string
		effect map[string]int64
	}
	var open []saved
	for range 200 {
		from, to := random.IntN(3), random.IntN(2)
		if to >= from {
			to++
		}
		amount, fee, day := random.Int64N(5_000_000)+1, random.Int64N(90_000), daysAgo(random.IntN(25))
		var next saved
		switch random.IntN(4) {
		case 0:
			entry := w.spend(accounts[from], amount, body{"type": "income", "category_id": w.categories["in Salary"], "occurred_at": day})
			next = saved{w.post(t, entry), map[string]int64{accounts[from]: amount}}
		case 1:
			next = saved{w.post(t, w.spend(accounts[from], amount, body{"fee": fee, "occurred_at": day})), map[string]int64{accounts[from]: -amount - fee}}
		case 2:
			entry := move(accounts[from], accounts[to], amount, fee)
			entry["occurred_at"] = day
			next = saved{w.post(t, entry), map[string]int64{accounts[from]: -amount - fee, accounts[to]: amount}}
		default:
			if len(open) == 0 {
				continue
			}
			last := open[len(open)-1]
			open = open[:len(open)-1]
			w.Must(t, 200, "POST", "/transactions/"+last.id+"/void", body{"client_id": newID()})
			for account, change := range last.effect {
				want[account] -= change
			}
			continue
		}
		open = append(open, next)
		for account, change := range next.effect {
			want[account] += change
		}
	}

	var sum int64
	server.DB.Raw("SELECT coalesce(sum(l.amount), 0)::bigint FROM transaction_lines l JOIN users u ON u.id = l.user_id WHERE u.email = ?", w.Email).Scan(&sum)
	if sum != 0 {
		t.Errorf("all lines add up to %d, want 0", sum)
	}
	for _, account := range accounts {
		w.wantBalance(t, account, want[account])
		for _, corrections := range []string{"false", "true"} {
			var running int64
			var rows []row
			for number := 1; ; number++ {
				part := w.list(t, "limit=100&account_id="+account+"&corrections="+corrections+"&page="+strconv.Itoa(number))
				rows = append(rows, part.Data...)
				if int64(len(rows)) >= part.Total || len(part.Data) == 0 {
					break
				}
			}
			for i := len(rows) - 1; i >= 0; i-- {
				if running += rows[i].Change; *rows[i].Balance != running {
					t.Fatalf("row %d says %d, the statement adds up to %d", i, *rows[i].Balance, running)
				}
			}
			if running != want[account] {
				t.Errorf("statement ends at %d, balance is %d", running, want[account])
			}
		}
	}
}

func TestListFiltersAndDayTotals(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	crdb, cash := w.account(t, "CRDB", 500_000*tzs), w.account(t, "Cash", 0)
	w.post(t, w.spend(crdb, 15_000*tzs, body{"payee": "Duka 100%", "note": "sugar", "occurred_at": daysAgo(3)}))
	w.post(t, w.spend(crdb, 7_000*tzs, body{"payee": "Bolt", "category_id": w.categories["out Transport"], "occurred_at": daysAgo(3)}))
	w.post(t, move(crdb, cash, 50_000*tzs, 1_000*tzs))
	for query, want := range map[string]int64{
		"q=" + url.QueryEscape("100%"): 1, "q=_": 0, "q=15%2C000": 1, "q=sugar": 1, "q=transport": 1, "q=nothing": 0,
		"type=transfer": 1, "account_id=" + cash: 1, "account_id=" + crdb: 4, "category_id=" + w.categories["out Food"]: 1,
		"from=" + time.Now().AddDate(0, 0, -5).Format(time.DateOnly) + "&type=expense": 2, "to=2001-01-01": 0,
	} {
		if got := w.list(t, query); got.Total != want || int64(len(got.Data)) != want {
			t.Errorf("%s found %d rows, want %d", query, got.Total, want)
		}
	}
	// A page may end inside a day; the total is still that of the whole day.
	if days := w.list(t, "type=expense&limit=1").Days; len(days) != 1 || days[0].Change != -22_000*tzs {
		t.Errorf("days = %+v", days)
	}
	for _, query := range []string{"type=gift", "from=yesterday", "page=0"} {
		w.Must(t, 422, "GET", "/transactions?"+query, nil)
	}
}

func TestAccountAndCategoryRules(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	account, empty := w.account(t, "CRDB", 10_000*tzs), w.account(t, "NMB", 0)
	if len(w.categories) != 24 {
		t.Errorf("%d starting categories, want 24", len(w.categories))
	}
	w.Must(t, 409, "POST", "/accounts", body{"client_id": newID(), "name": "crdb", "kind": "bank", "provider": "crdb"})
	w.Must(t, 409, "PATCH", "/accounts/"+account, body{"archived": true})
	w.Must(t, 200, "PATCH", "/accounts/"+empty, body{"archived": true})
	w.Must(t, 422, "POST", "/transactions", w.spend(empty, 100, nil))
	w.Must(t, 200, "PATCH", "/accounts/"+empty, body{"archived": false, "name": "NMB savings"})
	w.post(t, w.spend(empty, 100, nil)) // below zero is allowed
	w.wantBalance(t, empty, -100)

	w.Must(t, 409, "PATCH", "/categories/"+w.categories["out Fees"], body{"name": "Costs"})
	w.Must(t, 409, "PATCH", "/categories/"+w.categories["in Unexplained"], body{"archived": true})
	w.Must(t, 422, "POST", "/transactions", w.spend(account, 100, body{"category_id": w.categories["in Salary"]}))
	category := body{"client_id": newID(), "name": "Books", "direction": "out", "is_daily": true}
	w.Must(t, 201, "POST", "/categories", category)
	w.Must(t, 200, "POST", "/categories", category)
	w.Must(t, 200, "PATCH", "/categories/"+category["client_id"].(string), body{"archived": true})
	w.Must(t, 422, "POST", "/transactions", w.spend(account, 100, body{"category_id": category["client_id"]}))
	for name, bad := range map[string]body{
		"zero": {"amount": 0}, "negative fee": {"fee": -1}, "future": {"occurred_at": daysAgo(-3)}, "no id": {"client_id": "x"},
		"kind that needs another module": {"type": "lend"}, "opening": {"type": "opening"}, "source": {"source": "system"},
	} {
		if reply := w.Do("POST", "/transactions", w.spend(account, 100, bad)); reply.Status != 422 {
			t.Errorf("%s: status %d, want 422", name, reply.Status)
		}
	}
}

func TestOpeningBalanceCanBeCorrected(t *testing.T) {
	w := newWallet(t, apptest.Start(t))
	account := w.account(t, "CRDB", 10_000*tzs)
	opening := w.list(t, "type=opening").Data[0].ID
	fix := body{"client_id": newID(), "type": "opening", "amount": 12_000 * tzs, "account_id": account, "occurred_at": daysAgo(30)}
	w.Must(t, 422, "PUT", "/transactions/"+opening, w.spend(account, 100, nil))
	w.Must(t, 200, "PUT", "/transactions/"+opening, fix)
	w.wantBalance(t, account, 12_000*tzs)
}

func TestOtherPeopleSeeNothing(t *testing.T) {
	server := apptest.Start(t)
	asha, juma := newWallet(t, server), newWallet(t, server)
	account := asha.account(t, "CRDB", 10_000*tzs)
	own := juma.account(t, "CRDB", 10_000*tzs)
	entry := asha.post(t, asha.spend(account, 1_000*tzs, nil))
	id := body{"client_id": newID()}
	for _, try := range []struct {
		method, path string
		body         any
	}{
		{"GET", "/transactions/" + entry, nil},
		{"PUT", "/transactions/" + entry, juma.spend(own, 100, nil)},
		{"POST", "/transactions/" + entry + "/void", id},
		{"PATCH", "/accounts/" + account, body{"name": "Mine"}},
		{"POST", "/accounts/" + account + "/checks", body{"client_id": newID(), "actual": 1}},
		{"POST", "/accounts/" + account + "/checks/adjust", id},
		{"PATCH", "/categories/" + asha.categories["out Food"], body{"name": "Mine"}},
		{"GET", "/transactions?account_id=" + account, nil},
		{"POST", "/transactions", juma.spend(account, 100, nil)},
		{"POST", "/transactions", juma.spend(own, 100, body{"category_id": asha.categories["out Food"]})},
		{"POST", "/transactions", move(own, account, 100, 0)},
	} {
		if reply := juma.Do(try.method, try.path, try.body); reply.Status != 404 {
			t.Errorf("%s %s: status %d, want 404: %s", try.method, try.path, reply.Status, reply.Body)
		}
	}
	if total := juma.list(t, "").Total; total != 1 {
		t.Errorf("another person sees %d entries, want only their own opening", total)
	}
	asha.wantBalance(t, account, 9_000*tzs)
}
