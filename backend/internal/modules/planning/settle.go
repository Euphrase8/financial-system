package planning

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/calendar"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

func settledMessage(i item, row settlement) string {
	word := "already received"
	if i.Kind == kindBill {
		word = "already paid"
	}
	if row.Status == statusSkipped {
		word = "skipped"
	}
	return fmt.Sprintf("%s is %s for %s", i.Title, word, row.Period.Format("January 2006"))
}

// openMonth finds the item and refuses a month in which it is not due or already finished.
func openMonth(tx *gorm.DB, id string, month time.Time) (item, time.Time, settlement, error) {
	found, err := findItem(tx, id)
	if err != nil {
		return found, time.Time{}, settlement{}, err
	}
	row, err := findSettlement(tx, id, month)
	if err != nil || row.Status != "" {
		return found, time.Time{}, row, err
	}
	due, isDue := found.dueIn(month)
	if !isDue {
		return found, due, row, response.Invalid(map[string]string{"period": found.Title + " is not due in " + month.Format("January 2006")})
	}
	return found, due, row, nil
}

// settle finishes a month with the entry that paid or received it.
func (s *Service) settle(ctx context.Context, tx *gorm.DB, userID string, posted ledger.Posted) error {
	entry := posted.Entry
	if entry.PlanItemID == "" {
		return nil
	}
	tx = tx.WithContext(ctx)
	month, _ := request.Month(entry.Period) // the ledger checked it
	found, due, row, err := openMonth(tx, entry.PlanItemID, month)
	if err != nil {
		return err
	}
	if row.Status != "" {
		return response.Conflict(settledMessage(found, row))
	}
	if entry.Kind != entryKind(found.Kind) {
		return response.Invalid(map[string]string{"type": found.Title + " is planned in the other direction"})
	}
	return insertSettlement(tx, userID, settlement{
		PlanItemID: found.ID, Period: month, Status: statusDone, TransactionID: &posted.ID, Amount: found.Amount, DueOn: due,
	})
}

// reopen makes the month open again when its entry is cancelled.
func (s *Service) reopen(ctx context.Context, tx *gorm.DB, _, transactionID, _ string) error {
	if err := tx.WithContext(ctx).Exec("DELETE FROM plan_settlements WHERE transaction_id = ?", transactionID).Error; err != nil {
		return fmt.Errorf("reopen month: %w", err)
	}
	return nil
}

// keepLink lets a corrected entry settle the same month with the same plan, unless the
// correction made it something else.
func (s *Service) keepLink(ctx context.Context, tx *gorm.DB, userID, originalID string, corrected ledger.Entry) (ledger.CorrectedFunc, error) {
	tx = tx.WithContext(ctx)
	row, err := settlementOf(tx, originalID)
	if err != nil || row.Status == "" || corrected.PlanItemID != "" {
		return nil, err
	}
	found, err := findItem(tx, row.PlanItemID)
	if err != nil || corrected.Kind != entryKind(found.Kind) {
		return nil, err
	}
	return func(newID string) error {
		row.TransactionID = &newID
		return insertSettlement(tx, userID, row)
	}, nil
}

// Skip finishes a month without money. Skipping twice changes nothing.
func (s *Service) Skip(ctx context.Context, userID, id string, req PeriodRequest) (view ItemResponse, err error) {
	return s.changeMonth(ctx, userID, id, req, func(tx *gorm.DB, month time.Time) error {
		found, due, row, err := openMonth(tx, id, month)
		if err != nil || row.Status == statusSkipped {
			return err
		}
		if row.Status == statusDone {
			return response.Conflict(settledMessage(found, row))
		}
		return insertSettlement(tx, userID, settlement{PlanItemID: id, Period: month, Status: statusSkipped, Amount: found.Amount, DueOn: due})
	})
}

// Unskip opens a skipped month again.
func (s *Service) Unskip(ctx context.Context, userID, id string, req PeriodRequest) (view ItemResponse, err error) {
	return s.changeMonth(ctx, userID, id, req, func(tx *gorm.DB, month time.Time) error {
		row, err := findSettlement(tx, id, month)
		if err != nil {
			return err
		}
		if row.Status == statusDone {
			return response.Conflict("Cancel the entry in Activity to open this month again")
		}
		if err := tx.Exec("DELETE FROM plan_settlements WHERE plan_item_id = ? AND period = ?", id, month).Error; err != nil {
			return fmt.Errorf("restore month: %w", err)
		}
		return nil
	})
}

func (s *Service) changeMonth(ctx context.Context, userID, id string, req PeriodRequest, change func(tx *gorm.DB, month time.Time) error) (view ItemResponse, err error) {
	month, err := req.month()
	if err != nil {
		return view, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		found, err := findItem(tx, id)
		if err != nil {
			return err
		}
		if err := change(tx, month); err != nil {
			return err
		}
		view = toResponse(found)
		list, err := s.inMonth(ctx, tx, []item{found}, month)
		if len(list) == 1 {
			view = list[0]
		}
		return err
	})
	return view, err
}

// Event is planned money that has not moved yet. Plus comes in, minus goes out.
type Event struct {
	ItemID    string
	Kind      string
	Title     string
	On        time.Time
	Amount    int64
	Confirmed bool
}

// Events lists unsettled items due after one day, up to and including another, by day.
func (s *Service) Events(ctx context.Context, tx *gorm.DB, after, until time.Time) ([]Event, error) {
	tx = tx.WithContext(ctx)
	items, err := listItems(tx)
	if err != nil {
		return nil, err
	}
	rows, err := settlements(tx, calendar.Month(after), calendar.Month(until))
	if err != nil {
		return nil, err
	}
	type month struct{ item, period string }
	finished := make(map[month]bool, len(rows))
	for _, row := range rows {
		finished[month{row.PlanItemID, row.Period.Format(monthFormat)}] = true
	}
	events := []Event{}
	for _, one := range items {
		if one.ArchivedAt != nil {
			continue
		}
		amount := one.Amount
		if one.Kind == kindBill {
			amount = -amount
		}
		for _, on := range one.dueDays(after, until) {
			if !finished[month{one.ID, on.Format(monthFormat)}] {
				events = append(events, Event{ItemID: one.ID, Kind: one.Kind, Title: one.Title, On: on, Amount: amount, Confirmed: one.Confirmed})
			}
		}
	}
	sortEvents(events)
	return events, nil
}
