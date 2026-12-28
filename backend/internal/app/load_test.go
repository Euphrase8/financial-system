//go:build load

package app_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"sync"
	"testing"
	"time"

	"financial-system/backend/internal/apptest"
)

const (
	people  = 200
	entries = 150 // of each person, more than a busy month
	rounds  = 10
	think   = time.Second // between two pages, quicker than people are
	limit   = 300 * time.Millisecond
)

// TestTwoHundredPeople uses real connections and the same pool as in production:
// go test -tags "integration load" -run TwoHundred -v ./internal/app
func TestTwoHundredPeople(t *testing.T) {
	server := apptest.Start(t)
	pool, err := server.API.DB()
	if err != nil {
		t.Fatal(err)
	}
	pool.SetMaxOpenConns(20)
	pool.SetMaxIdleConns(20)

	type person struct {
		client            *apptest.Client
		account, category string
	}
	crowd := make([]person, people)
	each := func(work func(i int)) {
		var group sync.WaitGroup
		slots := make(chan struct{}, 8)
		for i := range crowd {
			group.Go(func() {
				slots <- struct{}{}
				defer func() { <-slots }()
				work(i)
			})
		}
		group.Wait()
	}
	each(func(i int) {
		one := person{client: server.User(t), account: newID()}
		one.client.Must(t, 201, "POST", "/accounts", body{"client_id": one.account, "name": "M-Pesa", "kind": "mobile", "provider": "mpesa", "opening_balance": 100000000000, "opening_on": "2026-01-01"})
		var list []struct{ ID, Direction string }
		one.client.Must(t, 200, "GET", "/categories", nil).Into(t, &list)
		for _, category := range list {
			if category.Direction == "out" {
				one.category = category.ID
			}
		}
		crowd[i] = one
	})
	expense := func(one person, at time.Time) body {
		return body{"client_id": newID(), "type": "expense", "amount": 100000, "fee": 0, "account_id": one.account, "category_id": one.category, "occurred_at": at.Format(time.RFC3339), "source": "manual"}
	}
	each(func(i int) {
		for n := range entries {
			crowd[i].client.Must(t, 201, "POST", "/transactions", expense(crowd[i], time.Now().Add(-time.Duration(n)*7*time.Hour)))
		}
	})
	server.DB.Exec("ANALYZE")

	web := httptest.NewServer(server.Handler)
	defer web.Close()
	browser := &http.Client{Transport: &http.Transport{MaxIdleConnsPerHost: people}, Timeout: 20 * time.Second}
	var lock sync.Mutex
	times := map[string][]time.Duration{}
	send := func(one person, method, path string, payload any) {
		var content bytes.Buffer
		if payload != nil {
			_ = json.NewEncoder(&content).Encode(payload)
		}
		request, _ := http.NewRequestWithContext(t.Context(), method, web.URL+"/api/v1"+path, &content)
		request.Header = one.client.Header.Clone()
		for name, value := range one.client.Cookies {
			request.AddCookie(&http.Cookie{Name: name, Value: value})
		}
		start := time.Now()
		answer, err := browser.Do(request)
		if err != nil {
			t.Error(err)
			return
		}
		_, _ = io.Copy(io.Discard, answer.Body)
		_ = answer.Body.Close()
		took := time.Since(start)
		if answer.StatusCode >= 300 {
			t.Errorf("%s %s: %d", method, path, answer.StatusCode)
		}
		lock.Lock()
		times[method+" "+path] = append(times[method+" "+path], took)
		lock.Unlock()
	}
	var group sync.WaitGroup
	begin := time.Now()
	for i, one := range crowd {
		group.Go(func() {
			time.Sleep(time.Duration(i) * think / people)
			for range rounds {
				send(one, "GET", "/dashboard", nil)
				time.Sleep(think)
				send(one, "GET", "/transactions?limit=20", nil)
				time.Sleep(think)
				send(one, "POST", "/transactions", expense(one, time.Now()))
				send(one, "GET", "/accounts", nil)
				time.Sleep(think)
			}
		})
	}
	group.Wait()

	report := func(name string, list []time.Duration) time.Duration {
		slices.Sort(list)
		at := list[len(list)*95/100]
		fmt.Printf("%-32s %5d answers, half in %v, 95 of 100 in %v, slowest %v\n", name, len(list), list[len(list)/2].Round(time.Millisecond), at.Round(time.Millisecond), list[len(list)-1].Round(time.Millisecond))
		return at
	}
	var all []time.Duration
	for name, list := range times {
		all = append(all, list...)
		report(name, list)
	}
	if at := report(fmt.Sprintf("everything, %.0f a second", float64(len(all))/time.Since(begin).Seconds()), all); at > limit {
		t.Errorf("95 of 100 answers took %v, want under %v", at, limit)
	}
}
