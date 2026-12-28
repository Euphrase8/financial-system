package planning

import (
	"testing"
	"time"

	"financial-system/backend/internal/platform/request"
)

func on(text string) time.Time {
	day, ok := request.Day(text)
	if !ok {
		panic(text)
	}
	return day
}

func ptr[T any](value T) *T { return &value }

func TestDueIn(t *testing.T) {
	rent := item{Schedule: monthly, DueDay: ptr(31), StartsOn: on("2026-12-31"), EndsOn: ptr(on("2027-04-15"))}
	phone := item{Schedule: once, DueOn: ptr(on("2027-01-20"))}
	for _, test := range []struct {
		item  item
		month string
		want  string
	}{
		{rent, "2026-11-01", ""}, {rent, "2026-12-01", "2026-12-31"}, {rent, "2027-02-01", "2027-02-28"},
		{rent, "2028-02-01", ""}, {rent, "2027-04-01", ""},
		{phone, "2027-01-01", "2027-01-20"}, {phone, "2027-02-01", ""},
	} {
		due, isDue := test.item.dueIn(on(test.month))
		if isDue != (test.want != "") || isDue && !due.Equal(on(test.want)) {
			t.Errorf("%s: got %s %v, want %q", test.month, due.Format(time.DateOnly), isDue, test.want)
		}
	}
	if days := rent.dueDays(on("2026-12-31"), on("2028-01-01")); len(days) != 3 || !days[2].Equal(on("2027-03-31")) {
		t.Errorf("due days: %v", days)
	}
	if days := phone.dueDays(on("2027-01-20"), on("2028-01-01")); len(days) != 0 {
		t.Errorf("the day itself is not after it: %v", days)
	}
}

func TestDailySummary(t *testing.T) {
	today := on("2026-12-28")
	spent := map[string]int64{"2026-12-28": 700, "2026-12-27": 100, "2026-12-25": 201, "2026-11-01": 6000}

	fresh := summarize(today, 1000, 0, spent)
	if fresh.Average != nil || fresh.Prediction != 1000 || *fresh.LeftToday != 300 {
		t.Errorf("first day: %+v", fresh)
	}
	if len(fresh.Days) != 14 || fresh.Days[0].On != "2026-12-15" || fresh.Days[13] != (DaySpent{"2026-12-28", 700}) {
		t.Errorf("days: %+v", fresh.Days)
	}
	// The average leaves out today, and days without spending count.
	if early := summarize(today, 1000, 3, spent); *early.Average != 100 || early.Prediction != 1000 {
		t.Errorf("three days: %d, %d", *early.Average, early.Prediction)
	}
	if almost := summarize(today, 1000, 59, spent); almost.Prediction != 1000 {
		t.Errorf("59 days: %d", almost.Prediction)
	}
	if enough := summarize(today, 1000, 90, spent); *enough.Average != 105 || enough.Prediction != 105 {
		t.Errorf("60 days: %d, %d", *enough.Average, enough.Prediction)
	}
	if none := summarize(today, 0, 0, spent); none.LeftToday != nil {
		t.Error("without a limit nothing is left of it")
	}
	if over := summarize(today, 500, 0, spent); *over.LeftToday != -200 {
		t.Errorf("over the limit: %d", *over.LeftToday)
	}
}

func TestCreateRules(t *testing.T) {
	id, today := "b1f70000-0000-4000-8000-000000000000", on("2026-12-28")
	good := CreateItemRequest{ClientID: id, Kind: "bill", Title: " Rent ", Amount: 1, Schedule: monthly, DueDay: ptr(31), CategoryID: id}
	if made, err := good.item(today); err != nil || made.Title != "Rent" || !made.StartsOn.Equal(today) || !made.Confirmed {
		t.Fatalf("got %+v, %v", made, err)
	}
	for name, change := range map[string]func(r *CreateItemRequest){
		"no amount":             func(r *CreateItemRequest) { r.Amount = 0 },
		"day 32":                func(r *CreateItemRequest) { r.DueDay = ptr(32) },
		"no day":                func(r *CreateItemRequest) { r.DueDay = nil },
		"monthly with date":     func(r *CreateItemRequest) { r.DueOn = "2027-01-01" },
		"ends before start":     func(r *CreateItemRequest) { r.EndsOn = "2026-12-01" },
		"once without date":     func(r *CreateItemRequest) { r.Schedule, r.DueDay = once, nil },
		"once with month day":   func(r *CreateItemRequest) { r.Schedule, r.DueOn = once, "2027-01-01" },
		"bill not confirmed":    func(r *CreateItemRequest) { r.Confirmed = ptr(false) },
		"kind nobody knows":     func(r *CreateItemRequest) { r.Kind = "loan" },
		"category is not an ID": func(r *CreateItemRequest) { r.CategoryID = "" },
	} {
		wrong := good
		change(&wrong)
		if _, err := wrong.item(today); err == nil {
			t.Errorf("%s was allowed", name)
		}
	}
}
