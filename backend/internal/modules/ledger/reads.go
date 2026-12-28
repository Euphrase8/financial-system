package ledger

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/once"
)

// What other modules may ask, inside their own transaction.

// CheckTargets refuses an account or category that an entry of this kind could not use.
func (s *Service) CheckTargets(ctx context.Context, tx *gorm.DB, kind Kind, accountID, categoryID string) error {
	return checkTargets(tx.WithContext(ctx), Entry{Kind: kind, AccountID: accountID, CategoryID: categoryID})
}

// Amounts maps transactions to their amounts, without fees.
func (s *Service) Amounts(ctx context.Context, tx *gorm.DB, ids []string) (map[string]int64, error) {
	amounts := make(map[string]int64, len(ids))
	if len(ids) == 0 {
		return amounts, nil
	}
	var rows []transaction
	if err := tx.WithContext(ctx).Raw("SELECT id, amount FROM transactions WHERE id IN ?", ids).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("load amounts: %w", err)
	}
	for _, row := range rows {
		amounts[row.ID] = row.Amount
	}
	return amounts, nil
}

// DailySpending sums expenses in daily categories by the person's own day, from the first
// day to the last. Entries in except are left out.
func (s *Service) DailySpending(ctx context.Context, tx *gorm.DB, first, last time.Time, location *time.Location, except []string) (map[string]int64, error) {
	query := `SELECT to_char(t.occurred_at AT TIME ZONE ?, 'YYYY-MM-DD') AS "on", sum(l.amount)::bigint AS change
		FROM transactions t JOIN transaction_lines l ON l.user_id = t.user_id AND l.transaction_id = t.id JOIN categories c ON c.id = l.category_id
		WHERE t.type = 'expense' AND t.voided_at IS NULL AND c.is_daily AND t.occurred_at >= ? AND t.occurred_at < ?`
	args := []any{location.String(), startOf(first, location), startOf(last.AddDate(0, 0, 1), location)}
	if len(except) > 0 {
		query, args = query+" AND t.id NOT IN ?", append(args, except)
	}
	var rows []DayTotal
	if err := tx.WithContext(ctx).Raw(query+" GROUP BY 1", args...).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("daily spending: %w", err)
	}
	days := make(map[string]int64, len(rows))
	for _, row := range rows {
		days[row.On] = row.Change
	}
	return days, nil
}

// FirstRecordedAt is the moment of the earliest entry that the person recorded, or nil.
func (s *Service) FirstRecordedAt(ctx context.Context, tx *gorm.DB) (*time.Time, error) {
	var row struct{ First *time.Time }
	err := tx.WithContext(ctx).Raw(`SELECT min(occurred_at) AS first FROM transactions
		WHERE voided_at IS NULL AND type NOT IN ('opening', 'reversal')`).Scan(&row).Error
	if err != nil {
		return nil, fmt.Errorf("find first entry: %w", err)
	}
	return row.First, nil
}

// Sum is what went into an investment or debt and what came out of it.
type Sum struct {
	ID  string
	In  int64
	Out int64
}

// InvestmentSums maps every investment with entries to what was paid in and what came back.
func (s *Service) InvestmentSums(ctx context.Context, tx *gorm.DB) (map[string]Sum, error) {
	return targetSums(tx.WithContext(ctx), "investment_id")
}

// DebtSums maps every debt with entries to what others owe more (in) and less (out).
func (s *Service) DebtSums(ctx context.Context, tx *gorm.DB) (map[string]Sum, error) {
	return targetSums(tx.WithContext(ctx), "debt_id")
}

func targetSums(tx *gorm.DB, column string) (map[string]Sum, error) {
	rows, err := once.Load(tx, "sum "+column, func() (rows []Sum, err error) {
		return rows, tx.Raw(`SELECT l.` + column + ` AS id, coalesce(sum(l.amount) FILTER (WHERE l.amount > 0), 0)::bigint AS "in",
			coalesce(-sum(l.amount) FILTER (WHERE l.amount < 0), 0)::bigint AS "out"
		FROM transaction_lines l JOIN transactions t ON t.user_id = l.user_id AND t.id = l.transaction_id
		WHERE l.` + column + ` IS NOT NULL AND t.voided_at IS NULL AND t.type <> 'reversal' GROUP BY 1`).Scan(&rows).Error
	})
	if err != nil {
		return nil, fmt.Errorf("sum %s: %w", column, err)
	}
	sums := make(map[string]Sum, len(rows))
	for _, row := range rows {
		sums[row.ID] = row
	}
	return sums, nil
}

// Views maps transactions to what a person sees of them.
func (s *Service) Views(ctx context.Context, tx *gorm.DB, ids []string) (map[string]TransactionResponse, error) {
	found := make(map[string]TransactionResponse, len(ids))
	if len(ids) == 0 {
		return found, nil
	}
	tx = tx.WithContext(ctx)
	var rows []transaction
	if err := tx.Raw("SELECT "+transactionColumns+" FROM transactions t WHERE t.id IN ?", ids).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("load transactions: %w", err)
	}
	list, err := views(tx, rows, "")
	for _, view := range list {
		found[view.ID] = view
	}
	return found, err
}

// startOf is the moment a calendar day begins where the person lives.
func startOf(day time.Time, location *time.Location) time.Time {
	return time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, location)
}
