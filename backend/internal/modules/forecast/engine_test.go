package forecast

import (
	"errors"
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

// The worked example from the plan, in whole shillings.
func example() Input {
	in := Input{Today: on("2026-12-28"), Free: 1_700_000, DailyUse: 15_000, Emergency: 500_000}
	until := in.Today.AddDate(0, 0, SearchDays+CheckDays)
	add := func(title string, day int, amount int64) {
		for _, due := range Occurrences(day, in.Today, in.Today, until) {
			in.Events = append(in.Events, Event{On: due, Title: title, Amount: amount})
		}
	}
	add("Rent", 1, -400_000)
	add("Electricity and internet", 5, -120_000)
	add("Family", 10, -150_000)
	add("Salary", 25, 2_000_000)
	add("Akiba", 25, -200_000)
	add("Land", 25, -300_000)
	return in
}

func TestWorkedExample(t *testing.T) {
	got, err := Check(example(), Purchase{Amount: 800_000, BuyOn: on("2026-12-28"), TargetOn: on("2027-01-31")})
	if err != nil {
		t.Fatal(err)
	}
	if got.TargetWithout != 2_020_000 || got.TargetWith != 1_220_000 {
		t.Errorf("31 January: got %d and %d", got.TargetWithout, got.TargetWith)
	}
	if got.Lowest.Free != -175_000 || !got.Lowest.On.Equal(on("2027-01-24")) {
		t.Errorf("lowest: got %d on %s", got.Lowest.Free, got.Lowest.On)
	}
	if got.MaxOnBuyDay != 125_000 || got.Verdict != NotYet {
		t.Errorf("got max %d, verdict %s", got.MaxOnBuyDay, got.Verdict)
	}
	if got.FirstSafeOn == nil || !got.FirstSafeOn.Equal(on("2027-02-25")) {
		t.Errorf("first safe day: got %v", got.FirstSafeOn)
	}
}

func TestVerdicts(t *testing.T) {
	for _, test := range []struct {
		amount int64
		want   Verdict
	}{{125_000, Safe}, {125_001, Tight}, {625_000, Tight}, {625_001, NotYet}} {
		got, err := Check(example(), Purchase{Amount: test.amount, BuyOn: on("2026-12-28"), TargetOn: on("2026-12-28")})
		if err != nil || got.Verdict != test.want {
			t.Errorf("%d: got %s, %v; want %s", test.amount, got.Verdict, err, test.want)
		}
	}
}

func TestFeeCountsAndNoSafeDay(t *testing.T) {
	in := Input{Today: on("2026-12-28"), Free: 100, Emergency: 10}
	got, err := Check(in, Purchase{Amount: 85, Fee: 10, BuyOn: in.Today, TargetOn: in.Today})
	if err != nil || got.TargetWith != 5 || got.Verdict != Tight || got.MaxOnBuyDay != 80 || got.FirstSafeOn != nil {
		t.Errorf("got %+v, %v", got, err)
	}
}

func TestRejectsBadInput(t *testing.T) {
	in := example()
	for name, p := range map[string]Purchase{
		"zero amount":       {Amount: 0, BuyOn: in.Today, TargetOn: in.Today},
		"past day":          {Amount: 1, BuyOn: on("2026-12-27"), TargetOn: in.Today},
		"target before buy": {Amount: 1, BuyOn: on("2027-01-10"), TargetOn: on("2027-01-09")},
		"too far":           {Amount: 1, BuyOn: in.Today, TargetOn: on("2028-12-28")},
	} {
		if _, err := Check(in, p); !errors.Is(err, ErrInput) {
			t.Errorf("%s: got %v", name, err)
		}
	}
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
