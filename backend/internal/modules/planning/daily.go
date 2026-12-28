package planning

import (
	"context"
	"slices"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/calendar"
	load "financial-system/backend/internal/platform/once"
)

const (
	shownDays   = 14
	averageDays = 60 // of records, before the average replaces the limit in predictions
)

func sortEvents(events []Event) {
	slices.SortStableFunc(events, func(a, b Event) int { return a.On.Compare(b.On) })
}

func (s *Service) Daily(ctx context.Context, userID string) (daily DailyResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		daily, err = s.DailyUse(ctx, tx)
		return err
	})
	return daily, err
}

// DailyUse sums ordinary spending: expenses in daily categories that did not pay a bill.
func (s *Service) DailyUse(ctx context.Context, tx *gorm.DB) (DailyResponse, error) {
	tx = tx.WithContext(ctx)
	return load.Load(tx, "daily use", func() (DailyResponse, error) { return s.dailyUse(ctx, tx) })
}

func (s *Service) dailyUse(ctx context.Context, tx *gorm.DB) (DailyResponse, error) {
	today, location, settings, err := s.today(ctx, tx)
	if err != nil {
		return DailyResponse{}, err
	}
	bills, err := billEntries(tx)
	if err != nil {
		return DailyResponse{}, err
	}
	spent, err := s.ledger.DailySpending(ctx, tx, today.AddDate(0, 0, -averageDays), today, location, bills)
	if err != nil {
		return DailyResponse{}, err
	}
	first, err := s.ledger.FirstRecordedAt(ctx, tx)
	if err != nil {
		return DailyResponse{}, err
	}
	records := 0
	if first != nil {
		records = max(0, int(today.Sub(calendar.Today(*first, location)).Hours()/24))
	}
	return summarize(today, settings.DailyLimit, records, spent), nil
}

// summarize is pure. records is the number of whole days with records before today.
func summarize(today time.Time, limit int64, records int, spent map[string]int64) DailyResponse {
	day := func(ago int) string { return today.AddDate(0, 0, -ago).Format(time.DateOnly) }
	daily := DailyResponse{Limit: limit, SpentToday: spent[day(0)], RecordDays: records, Prediction: limit, Days: make([]DaySpent, 0, shownDays)}
	if limit > 0 {
		left := limit - daily.SpentToday
		daily.LeftToday = &left
	}
	if counted := min(records, averageDays); counted > 0 {
		var sum int64
		for ago := 1; ago <= counted; ago++ {
			sum += spent[day(ago)]
		}
		average := (sum + int64(counted)/2) / int64(counted)
		daily.Average = &average
		if records >= averageDays {
			daily.Prediction = average
		}
	}
	for ago := shownDays - 1; ago >= 0; ago-- {
		daily.Days = append(daily.Days, DaySpent{On: day(ago), Spent: spent[day(ago)]})
	}
	return daily
}
