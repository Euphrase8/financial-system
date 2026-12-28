package ledger

import (
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/platform/response"
)

// Every query runs inside database.InUserTx, so row-level security limits it to
// one person. A record of someone else is simply not there.

// one reads a single row. id returns a value that every real row has.
func one[T any](tx *gorm.DB, id func(T) string, query string, args ...any) (row T, err error) {
	if err := tx.Raw(query, args...).Scan(&row).Error; err != nil {
		return row, fmt.Errorf("load record: %w", err)
	}
	if id(row) == "" {
		return row, response.ErrNotFound
	}
	return row, nil
}

func findAccount(tx *gorm.DB, id string) (Account, error) {
	return one(tx, func(a Account) string { return a.ID },
		"SELECT id, name, kind, provider, position, archived_at, created_at FROM accounts WHERE id = ?", id)
}

func findCategory(tx *gorm.DB, id string) (Category, error) {
	return one(tx, func(c Category) string { return c.ID },
		"SELECT id, name, direction, is_daily, system_key, archived_at FROM categories WHERE id = ?", id)
}

func findTransaction(tx *gorm.DB, id string) (transaction, error) {
	return one(tx, func(t transaction) string { return t.ID },
		"SELECT "+transactionColumns+" FROM transactions t WHERE t.id = ?", id)
}

// findByClientID returns an empty transaction when nothing was stored with this ID.
func findByClientID(tx *gorm.DB, clientID string) (transaction, error) {
	var found transaction
	if err := tx.Raw("SELECT "+transactionColumns+" FROM transactions t WHERE t.client_id = ?", clientID).Scan(&found).Error; err != nil {
		return found, fmt.Errorf("find client id: %w", err)
	}
	return found, nil
}

func findSystemCategories(tx *gorm.DB) (systemCategories, error) {
	var rows []Category
	if err := tx.Raw("SELECT id, direction, system_key FROM categories WHERE system_key IS NOT NULL").Scan(&rows).Error; err != nil {
		return systemCategories{}, fmt.Errorf("load system categories: %w", err)
	}
	var found systemCategories
	for _, row := range rows {
		switch {
		case *row.SystemKey == "fees":
			found.fees = row.ID
		case row.Direction == "in":
			found.unexplainedIn = row.ID
		default:
			found.unexplainedOut = row.ID
		}
	}
	if found.fees == "" || found.unexplainedIn == "" || found.unexplainedOut == "" {
		return systemCategories{}, fmt.Errorf("ledger: system categories are missing")
	}
	return found, nil
}

func userLocation(tx *gorm.DB) (*time.Location, error) {
	settings, err := identity.LoadSettings(tx.Statement.Context, tx)
	if err != nil {
		return nil, err
	}
	return settings.Location()
}

// balanceAt is the balance of one account at a moment.
func balanceAt(tx *gorm.DB, accountID string, at time.Time) (int64, error) {
	var balance int64
	err := tx.Raw(`SELECT coalesce(sum(l.amount), 0)::bigint FROM transaction_lines l JOIN transactions t ON t.user_id = l.user_id AND t.id = l.transaction_id
		WHERE l.account_id = ? AND t.occurred_at <= ?`, accountID, at).Scan(&balance).Error
	if err != nil {
		return 0, fmt.Errorf("sum balance: %w", err)
	}
	return balance, nil
}
