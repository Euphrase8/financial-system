package ledger

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/response"
)

// Side is the kind of place whose money a statement follows.
type Side string

const (
	AccountSide    Side = "account_id"
	InvestmentSide Side = "investment_id"
	DebtSide       Side = "debt_id"
)

// MaxMovements is the longest statement.
const MaxMovements = 50_000

// Movement is one entry and what it did to the place that the statement follows.
type Movement struct {
	TransactionResponse
	PlaceID string // empty when all accounts are followed together
	Moved   int64
}

// Movements lists what changed one place, or every place of a side when id is empty, between
// two days, both included and oldest first. Opening is the money before the first day.
// Accounts without an ID count as one: a transfer between them moves only its fee.
func (s *Service) Movements(ctx context.Context, tx *gorm.DB, side Side, id string, first, last time.Time, location *time.Location) (opening int64, list []Movement, err error) {
	if side != AccountSide && side != InvestmentSide && side != DebtSide {
		return 0, nil, fmt.Errorf("ledger: unknown side %q", side)
	}
	tx = tx.WithContext(ctx)
	place, column := "", "l."+string(side)
	if id != "" || side != AccountSide {
		place = column + "::text"
	} else {
		place = "''"
	}
	from := ` FROM transactions t JOIN transaction_lines l ON l.user_id = t.user_id AND l.transaction_id = t.id
		WHERE ` + column + ` IS NOT NULL AND ? IN ('', ` + column + `::text) AND t.voided_at IS NULL AND t.type <> 'reversal'`
	begin, end := startOf(first, location), startOf(last.AddDate(0, 0, 1), location)
	if err = tx.Raw("SELECT coalesce(sum(l.amount), 0)::bigint"+from+" AND t.occurred_at < ?", id, begin).Scan(&opening).Error; err != nil {
		return 0, nil, fmt.Errorf("opening of statement: %w", err)
	}
	var rows []struct {
		Entry   transaction `gorm:"embedded"`
		PlaceID string
		Moved   int64
	}
	err = tx.Raw("SELECT "+transactionColumns+", "+place+" AS place_id, sum(l.amount)::bigint AS moved"+from+
		" AND t.occurred_at >= ? AND t.occurred_at < ? GROUP BY t.id, 13 HAVING sum(l.amount) <> 0 ORDER BY t.occurred_at, t.created_at, t.id LIMIT ?",
		id, begin, end, MaxMovements+1).Scan(&rows).Error
	if err != nil {
		return 0, nil, fmt.Errorf("list movements: %w", err)
	}
	if len(rows) > MaxMovements {
		return 0, nil, response.Invalid(map[string]string{"from": "Choose a shorter period"})
	}
	list = make([]Movement, 0, len(rows))
	const chunk = 5_000 // keeps each query below the limit of parameters
	for start := 0; start < len(rows); start += chunk {
		part := rows[start:min(start+chunk, len(rows))]
		found := make([]transaction, len(part))
		for i, row := range part {
			found[i] = row.Entry
		}
		shown, err := views(tx, found, "")
		if err != nil {
			return 0, nil, err
		}
		for i, row := range part {
			list = append(list, Movement{TransactionResponse: shown[i], PlaceID: row.PlaceID, Moved: row.Moved})
		}
	}
	return opening, list, nil
}
