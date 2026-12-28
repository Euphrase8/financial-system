package planning

import (
	"context"
	"fmt"
	"slices"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/calendar"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/response"
)

type Service struct {
	db     *gorm.DB
	ledger *ledger.Service
	now    func() time.Time
}

// NewService also makes entries settle the plan. Call it before the server starts.
func NewService(db *gorm.DB, money *ledger.Service) *Service {
	s := &Service{db: db, ledger: money, now: time.Now}
	money.OnPosted(s.settle)
	money.OnVoided(s.reopen)
	money.OnCorrecting(s.keepLink)
	return s
}

// UseClock replaces the time in tests.
func (s *Service) UseClock(now func() time.Time) { s.now = now }

func (s *Service) read(ctx context.Context, userID string, fn func(tx *gorm.DB) error) error {
	return database.InUserTx(ctx, s.db, userID, false, fn)
}

func (s *Service) write(ctx context.Context, userID string, fn func(tx *gorm.DB) error) error {
	return database.InUserTx(ctx, s.db, userID, true, fn)
}

// today is the person's own day, with their settings.
func (s *Service) today(ctx context.Context, tx *gorm.DB) (time.Time, *time.Location, identity.Settings, error) {
	settings, err := identity.LoadSettings(ctx, tx)
	if err != nil {
		return time.Time{}, nil, settings, err
	}
	location, err := settings.Location()
	if err != nil {
		return time.Time{}, nil, settings, fmt.Errorf("load time zone: %w", err)
	}
	return calendar.Today(s.now(), location), location, settings, nil
}

// entryKind is what settles an item.
func entryKind(kind string) ledger.Kind {
	if kind == kindBill {
		return ledger.Expense
	}
	return ledger.Income
}

func text(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}

// List returns every item, or with a month those due or settled in it, by due day.
func (s *Service) List(ctx context.Context, userID string, month *time.Time) (list []ItemResponse, err error) {
	list = []ItemResponse{}
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		items, err := listItems(tx)
		if err != nil {
			return err
		}
		if month == nil {
			for _, one := range items {
				list = append(list, toResponse(one))
			}
			return nil
		}
		list, err = s.inMonth(ctx, tx, items, *month)
		return err
	})
	return list, err
}

func (s *Service) inMonth(ctx context.Context, tx *gorm.DB, items []item, month time.Time) ([]ItemResponse, error) {
	today, _, _, err := s.today(ctx, tx)
	if err != nil {
		return nil, err
	}
	rows, err := settlements(tx, month, month)
	if err != nil {
		return nil, err
	}
	settled, ids := map[string]settlement{}, []string{}
	for _, row := range rows {
		settled[row.PlanItemID] = row
		if row.TransactionID != nil {
			ids = append(ids, *row.TransactionID)
		}
	}
	amounts, err := s.ledger.Amounts(ctx, tx, ids)
	if err != nil {
		return nil, err
	}
	list := []ItemResponse{}
	for _, one := range items {
		state := MonthState{Period: month.Format(monthFormat)}
		if row, found := settled[one.ID]; found {
			state.DueOn, state.Status, state.Expected, state.TransactionID = row.DueOn.Format(time.DateOnly), row.Status, row.Amount, row.TransactionID
			if row.TransactionID != nil {
				actual := amounts[*row.TransactionID]
				difference := actual - row.Amount
				state.Actual, state.Difference = &actual, &difference
			}
		} else {
			due, isDue := one.dueIn(month)
			if !isDue || one.ArchivedAt != nil {
				continue
			}
			state.DueOn, state.Status, state.Expected = due.Format(time.DateOnly), statusOn(due, today), one.Amount
		}
		view := toResponse(one)
		view.Month = &state
		list = append(list, view)
	}
	slices.SortStableFunc(list, func(a, b ItemResponse) int {
		if a.Month.DueOn < b.Month.DueOn {
			return -1
		} else if a.Month.DueOn > b.Month.DueOn {
			return 1
		}
		return 0
	})
	return list, nil
}

// Create uses the device's client_id as the ID, so sending it twice plans it once.
func (s *Service) Create(ctx context.Context, userID string, req CreateItemRequest) (view ItemResponse, created bool, err error) {
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		today, _, _, err := s.today(ctx, tx)
		if err != nil {
			return err
		}
		made, err := req.item(today)
		if err != nil {
			return err
		}
		if err := s.ledger.CheckTargets(ctx, tx, entryKind(made.Kind), text(made.AccountID), text(made.CategoryID)); err != nil {
			return err
		}
		if created, err = insertItem(tx, userID, made); err != nil {
			return err
		}
		stored, err := findItem(tx, made.ID)
		view = toResponse(stored)
		return err
	})
	return view, created, err
}

func (s *Service) Update(ctx context.Context, userID, id string, req UpdateItemRequest) (view ItemResponse, err error) {
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		found, err := findItem(tx, id)
		if err != nil {
			return err
		}
		changes, err := req.changes(found, s.now())
		if err != nil {
			return err
		}
		if err := s.ledger.CheckTargets(ctx, tx, entryKind(found.Kind), text(req.AccountID), text(req.CategoryID)); err != nil {
			return err
		}
		if req.DueOn != nil && *req.DueOn != text(dayText(found.DueOn)) {
			// Its only month is over; a new date would make it due a second time.
			row, err := findSettlement(tx, id, calendar.Month(*found.DueOn))
			if err != nil {
				return err
			}
			if row.Status != "" {
				return response.Conflict(settledMessage(found, row))
			}
		}
		if len(changes) > 0 {
			if err := tx.Table("plan_items").Where("id = ?", id).Updates(changes).Error; err != nil {
				return fmt.Errorf("update plan item: %w", err)
			}
		}
		found, err = findItem(tx, id)
		view = toResponse(found)
		return err
	})
	return view, err
}

// Export gives the person all their planning rows.
func (s *Service) Export(ctx context.Context, tx *gorm.DB) (any, error) {
	file := map[string][]map[string]any{}
	for name, query := range map[string]string{
		"items":       "SELECT " + itemColumns + " FROM plan_items ORDER BY created_at, id",
		"settlements": "SELECT " + settlementColumns + " FROM plan_settlements ORDER BY period, plan_item_id",
	} {
		rows := []map[string]any{}
		if err := tx.WithContext(ctx).Raw(query).Scan(&rows).Error; err != nil {
			return nil, fmt.Errorf("export %s: %w", name, err)
		}
		file[name] = rows
	}
	return file, nil
}
