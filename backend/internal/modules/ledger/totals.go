package ledger

import (
	"context"
	"fmt"
	"slices"
	"time"

	"gorm.io/gorm"
)

// CategoryTotal is what one category received (spending) or gave (income) in a period.
type CategoryTotal struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Amount int64  `json:"amount"`
}

// PeriodTotals is income and spending between two days. Transfers are neither; their fees are spending.
type PeriodTotals struct {
	Income   int64           `json:"income"`
	Spent    int64           `json:"spent"` // fees included
	Fees     int64           `json:"fees"`
	FeesID   string          `json:"fees_id"`
	Sources  []CategoryTotal `json:"sources"`
	Spending []CategoryTotal `json:"spending"` // largest first, without fees
}

// Totals sums a period of the person's own days, both included. Cancelled entries are left out.
func (s *Service) Totals(ctx context.Context, tx *gorm.DB, first, last time.Time, location *time.Location) (PeriodTotals, error) {
	totals := PeriodTotals{Sources: []CategoryTotal{}, Spending: []CategoryTotal{}}
	var rows []struct {
		CategoryTotal
		Direction string
		IsFee     bool
	}
	err := tx.WithContext(ctx).Raw(`
		SELECT c.id, c.name, c.direction, c.system_key IS NOT DISTINCT FROM 'fees' AS is_fee, coalesce(p.amount, 0)::bigint AS amount
		FROM categories c LEFT JOIN (
			SELECT l.category_id, sum(l.amount) AS amount FROM transactions t JOIN transaction_lines l ON l.user_id = t.user_id AND l.transaction_id = t.id
			WHERE l.category_id IS NOT NULL AND t.voided_at IS NULL AND t.type <> 'reversal' AND t.occurred_at >= ? AND t.occurred_at < ?
			GROUP BY l.category_id
		) p ON p.category_id = c.id
		WHERE p.amount <> 0 OR c.system_key = 'fees' ORDER BY c.name, c.id`,
		startOf(first, location), startOf(last.AddDate(0, 0, 1), location)).Scan(&rows).Error
	if err != nil {
		return totals, fmt.Errorf("sum period: %w", err)
	}
	for _, row := range rows {
		switch {
		case row.IsFee:
			totals.Fees, totals.FeesID = row.Amount, row.ID
			totals.Spent += row.Amount
		case row.Direction == "in":
			row.Amount = -row.Amount
			totals.Income += row.Amount
			totals.Sources = append(totals.Sources, row.CategoryTotal)
		default:
			totals.Spent += row.Amount
			totals.Spending = append(totals.Spending, row.CategoryTotal)
		}
	}
	largest := func(a, b CategoryTotal) int { return int(max(-1, min(1, b.Amount-a.Amount))) }
	slices.SortStableFunc(totals.Sources, largest)
	slices.SortStableFunc(totals.Spending, largest)
	return totals, nil
}
