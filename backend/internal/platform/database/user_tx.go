package database

import (
	"context"
	"database/sql"
	"fmt"

	"gorm.io/gorm"
)

// AsUser makes the rest of the transaction run as finance_app for one user, so
// row-level security hides every other person's rows.
func AsUser(tx *gorm.DB, userID string) error {
	if err := tx.Exec("SET LOCAL ROLE finance_app").Error; err != nil {
		return fmt.Errorf("set role: %w", err)
	}
	// One person has thousands of rows, never millions, so joining by hash is always quick. A nested
	// loop, chosen when the statistics are old, reads them all again for every row.
	if err := tx.Exec(`SELECT set_config('app.user_id', ?, true), set_config('statement_timeout', '10s', true),
		set_config('enable_nestloop', 'off', true)`, userID).Error; err != nil {
		return fmt.Errorf("set user: %w", err)
	}
	return nil
}

// InUserTx runs fn in one transaction for one user. Reads see a single moment, so
// their figures agree. Writes wait for the user's other writes, so two devices
// cannot spend the same money.
func InUserTx(ctx context.Context, db *gorm.DB, userID string, write bool, fn func(tx *gorm.DB) error) error {
	options := &sql.TxOptions{ReadOnly: true, Isolation: sql.LevelRepeatableRead}
	if write {
		options = &sql.TxOptions{Isolation: sql.LevelReadCommitted}
	}
	return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := AsUser(tx, userID); err != nil {
			return err
		}
		if write {
			if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?::text, 0))", userID).Error; err != nil {
				return fmt.Errorf("lock user: %w", err)
			}
		}
		return fn(tx)
	}, options)
}
