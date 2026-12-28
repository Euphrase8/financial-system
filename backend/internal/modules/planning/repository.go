package planning

import (
	"fmt"
	"time"

	"gorm.io/gorm"

	load "financial-system/backend/internal/platform/once"
	"financial-system/backend/internal/platform/response"
)

// Every query runs inside database.InUserTx, so row-level security limits it to one person.

const itemColumns = "id, kind, title, amount, schedule, due_day, due_on, starts_on, ends_on, confirmed, account_id, category_id, archived_at"

func findItem(tx *gorm.DB, id string) (item, error) {
	var found item
	if err := tx.Raw("SELECT "+itemColumns+" FROM plan_items WHERE id = ?", id).Scan(&found).Error; err != nil {
		return found, fmt.Errorf("load plan item: %w", err)
	}
	if found.ID == "" {
		return found, response.ErrNotFound
	}
	return found, nil
}

func listItems(tx *gorm.DB) ([]item, error) {
	items, err := load.Load(tx, "plan items", func() (items []item, err error) {
		return items, tx.Raw("SELECT " + itemColumns + " FROM plan_items ORDER BY title, created_at, id").Scan(&items).Error
	})
	if err != nil {
		return nil, fmt.Errorf("list plan items: %w", err)
	}
	return items, nil
}

func insertItem(tx *gorm.DB, userID string, i item) (created bool, err error) {
	result := tx.Exec(`INSERT INTO plan_items (id, user_id, kind, title, amount, schedule, due_day, due_on, starts_on, ends_on, confirmed, account_id, category_id)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
		i.ID, userID, i.Kind, i.Title, i.Amount, i.Schedule, i.DueDay, i.DueOn, i.StartsOn, i.EndsOn, i.Confirmed, i.AccountID, i.CategoryID)
	if result.Error != nil {
		return false, fmt.Errorf("insert plan item: %w", result.Error)
	}
	return result.RowsAffected == 1, nil
}

const settlementColumns = "plan_item_id, period, status, transaction_id, amount, due_on"

// settlements lists finished months between two months, both included.
func settlements(tx *gorm.DB, first, last time.Time) ([]settlement, error) {
	rows, err := load.Load(tx, fmt.Sprint("settlements ", first, last), func() (rows []settlement, err error) {
		return rows, tx.Raw("SELECT "+settlementColumns+" FROM plan_settlements WHERE period BETWEEN ? AND ?", first, last).Scan(&rows).Error
	})
	if err != nil {
		return nil, fmt.Errorf("list settlements: %w", err)
	}
	return rows, nil
}

// findSettlement returns an empty one when the month is open.
func findSettlement(tx *gorm.DB, itemID string, month time.Time) (settlement, error) {
	var found settlement
	err := tx.Raw("SELECT "+settlementColumns+" FROM plan_settlements WHERE plan_item_id = ? AND period = ?", itemID, month).Scan(&found).Error
	if err != nil {
		return found, fmt.Errorf("find settlement: %w", err)
	}
	return found, nil
}

func settlementOf(tx *gorm.DB, transactionID string) (settlement, error) {
	var found settlement
	err := tx.Raw("SELECT "+settlementColumns+" FROM plan_settlements WHERE transaction_id = ?", transactionID).Scan(&found).Error
	if err != nil {
		return found, fmt.Errorf("find settlement: %w", err)
	}
	return found, nil
}

func insertSettlement(tx *gorm.DB, userID string, s settlement) error {
	err := tx.Exec("INSERT INTO plan_settlements (user_id, plan_item_id, period, status, transaction_id, amount, due_on) VALUES (?, ?, ?, ?, ?, ?, ?)",
		userID, s.PlanItemID, s.Period, s.Status, s.TransactionID, s.Amount, s.DueOn).Error
	if err != nil {
		return fmt.Errorf("insert settlement: %w", err)
	}
	return nil
}

// billEntries are the entries that paid a bill, which daily use leaves out.
func billEntries(tx *gorm.DB) ([]string, error) {
	var ids []string
	err := tx.Raw(`SELECT s.transaction_id FROM plan_settlements s JOIN plan_items i ON i.id = s.plan_item_id
		WHERE i.kind = 'bill' AND s.transaction_id IS NOT NULL`).Scan(&ids).Error
	if err != nil {
		return nil, fmt.Errorf("list paid bills: %w", err)
	}
	return ids, nil
}
