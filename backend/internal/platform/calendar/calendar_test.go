package calendar

import (
	"testing"
	"time"
)

func on(text string) time.Time {
	day, err := time.Parse(time.DateOnly, text)
	if err != nil {
		panic(err)
	}
	return day
}

func TestShortMonths(t *testing.T) {
	got := Occurrences(31, on("2027-01-01"), on("2027-01-31"), on("2027-04-30"))
	want := []string{"2027-02-28", "2027-03-31", "2027-04-30"}
	if len(got) != len(want) {
		t.Fatalf("got %v", got)
	}
	for i, day := range want {
		if !got[i].Equal(on(day)) {
			t.Errorf("got %s, want %s", got[i], day)
		}
	}
}

func TestTodayFollowsTheTimeZone(t *testing.T) {
	dar := time.FixedZone("EAT", 3*60*60)
	late := time.Date(2026, 12, 28, 20, 30, 0, 0, time.UTC) // 23:30 in Dar es Salaam
	if got := Today(late, dar); !got.Equal(on("2026-12-28")) {
		t.Errorf("got %s", got)
	}
	if got := Today(late.Add(time.Hour), dar); !got.Equal(on("2026-12-29")) {
		t.Errorf("got %s", got)
	}
	if got := Month(on("2026-12-28")); !got.Equal(on("2026-12-01")) {
		t.Errorf("got %s", got)
	}
}
