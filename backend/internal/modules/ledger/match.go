package ledger

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/response"
)

// ReferenceUse is one entry that carries a reference.
type ReferenceUse struct{ AccountID, TransactionID string }

// References finds which entries carry these references.
func (s *Service) References(ctx context.Context, tx *gorm.DB, references []string) (map[string][]ReferenceUse, error) {
	found := map[string][]ReferenceUse{}
	if len(references) == 0 {
		return found, nil
	}
	var rows []struct {
		Reference string
		ReferenceUse
	}
	err := tx.WithContext(ctx).Raw(`SELECT r.reference, r.account_id, r.transaction_id FROM transaction_references r
		WHERE r.reference = ANY(string_to_array(?, chr(31)))`, strings.Join(references, "\x1f")).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("find references: %w", err)
	}
	for _, row := range rows {
		found[row.Reference] = append(found[row.Reference], row.ReferenceUse)
	}
	return found, nil
}

// Habit remembers which category a payee had last.
type Habit struct {
	Payee, Direction string
}

// Habits gives the last active category of every payee, by lower-case name and direction.
func (s *Service) Habits(ctx context.Context, tx *gorm.DB) (map[Habit]string, error) {
	var rows []struct{ Payee, Direction, CategoryID string }
	err := tx.WithContext(ctx).Raw(`SELECT DISTINCT ON (lower(t.payee), c.direction) lower(t.payee) AS payee, c.direction, c.id AS category_id
		FROM transactions t JOIN transaction_lines l ON l.user_id = t.user_id AND l.transaction_id = t.id JOIN categories c ON c.id = l.category_id
		WHERE t.payee <> '' AND t.type IN ('income', 'expense') AND t.voided_at IS NULL AND c.archived_at IS NULL AND c.system_key IS DISTINCT FROM 'fees'
		ORDER BY lower(t.payee), c.direction, t.occurred_at DESC, t.created_at DESC`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("list habits: %w", err)
	}
	habits := make(map[Habit]string, len(rows))
	for _, row := range rows {
		habits[Habit{row.Payee, row.Direction}] = row.CategoryID
	}
	return habits, nil
}

// SeenBalance stores a balance that a message or a statement told. The same id is stored once.
func (s *Service) SeenBalance(ctx context.Context, tx *gorm.DB, userID, id, accountID string, actual int64, at time.Time, source string) error {
	err := tx.WithContext(ctx).Exec(`INSERT INTO account_checks (id, user_id, account_id, actual, checked_at, source) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
		id, userID, accountID, actual, at, source).Error
	if err != nil {
		return fmt.Errorf("insert seen balance: %w", err)
	}
	return nil
}

// Find gives one entry that still counts, inside the transaction of another module.
func (s *Service) Find(ctx context.Context, tx *gorm.DB, id string) (TransactionResponse, error) {
	view, err := viewOne(tx.WithContext(ctx), id)
	if err != nil {
		return view, err
	}
	if view.VoidedAt != nil || view.Type == typeReversal {
		return view, response.Conflict("This entry is cancelled")
	}
	return view, nil
}

// Write runs work of another module in a write transaction of the user, and lets every
// rule look at the result before it is kept.
func (s *Service) Write(ctx context.Context, userID string, work func(tx *gorm.DB) error) error {
	return s.write(ctx, userID, func(tx *gorm.DB) error {
		if err := work(tx); err != nil {
			return err
		}
		return s.finish(ctx, tx)
	})
}
