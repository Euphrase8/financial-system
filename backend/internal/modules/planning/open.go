package planning

import (
	"context"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/calendar"
)

// firstPlan and lastPlan are around every plan that a person can make.
var (
	firstPlan = time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)
	lastPlan  = time.Date(2200, 1, 1, 0, 0, 0, 0, time.UTC)
)

// Open lists every month that is not paid, received or skipped yet, due up to a day and
// in order of that day. Late months of any age are in it.
func (s *Service) Open(ctx context.Context, tx *gorm.DB, until time.Time) ([]ItemResponse, error) {
	tx = tx.WithContext(ctx)
	today, _, _, err := s.today(ctx, tx)
	if err != nil {
		return nil, err
	}
	items, err := listItems(tx)
	if err != nil {
		return nil, err
	}
	events, err := s.Events(ctx, tx, firstPlan, until)
	if err != nil {
		return nil, err
	}
	byID := make(map[string]item, len(items))
	for _, one := range items {
		byID[one.ID] = one
	}
	list := make([]ItemResponse, len(events))
	for i, event := range events {
		found := byID[event.ItemID]
		view := toResponse(found)
		view.Month = &MonthState{
			Period: calendar.Month(event.On).Format(monthFormat), DueOn: event.On.Format(time.DateOnly), Status: statusOn(event.On, today), Expected: found.Amount,
		}
		list[i] = view
	}
	return list, nil
}
