package dashboard

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/platform/calendar"
	"financial-system/backend/internal/platform/database"
)

const spendingMonths = 6

// MonthSpending holds one amount for every day of the month that has passed.
type MonthSpending struct {
	Period string  `json:"period"`
	Spent  int64   `json:"spent"` // fees included
	Days   []int64 `json:"days"`
}

// Spending gives this month and up to five before it, newest first, from the first entry on.
func (s *Service) Spending(ctx context.Context, userID string) (months []MonthSpending, err error) {
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		settings, err := identity.LoadSettings(ctx, tx)
		if err != nil {
			return err
		}
		location, err := settings.Location()
		if err != nil {
			return fmt.Errorf("load time zone: %w", err)
		}
		today := calendar.Today(s.now(), location)
		this := calendar.Month(today)
		flow, err := s.ledger.Flow(ctx, tx, this.AddDate(0, 1-spendingMonths, 0), today, location)
		if err != nil {
			return err
		}
		started := this.Format("2006-01")
		if flow.Started != nil {
			started = min(started, flow.Started.In(location).Format("2006-01"))
		}
		for back := range spendingMonths {
			first := this.AddDate(0, -back, 0)
			month := MonthSpending{Period: first.Format("2006-01"), Days: []int64{}}
			if month.Period < started {
				break
			}
			for day := first; day.Month() == first.Month() && !day.After(today); day = day.AddDate(0, 0, 1) {
				spent := flow.Days[day.Format(time.DateOnly)].Spent
				month.Days = append(month.Days, spent)
				month.Spent += spent
			}
			months = append(months, month)
		}
		return nil
	})
	return months, err
}
