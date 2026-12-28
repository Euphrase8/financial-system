package ledger

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"
)

// DayFlow is what one day did. Transfers count in neither income nor spending; their fees are spending.
type DayFlow struct {
	On     string
	Income int64
	Spent  int64 // fees included
	Change int64 // of all accounts together
}

// Flow is the money at the start of a period, and the days of the period on which something happened.
type Flow struct {
	Opening int64
	Started *time.Time // the first entry of the person, opening balances included
	Days    map[string]DayFlow
}

// Flow reads the days from first to last, both included, as the person's own days.
func (s *Service) Flow(ctx context.Context, tx *gorm.DB, first, last time.Time, location *time.Location) (Flow, error) {
	flow, tx := Flow{Days: map[string]DayFlow{}}, tx.WithContext(ctx)
	from, until := startOf(first, location), startOf(last.AddDate(0, 0, 1), location)
	var before struct {
		Opening int64
		Started *time.Time
	}
	err := tx.Raw(`SELECT (SELECT coalesce(sum(l.amount), 0)::bigint FROM transaction_lines l JOIN transactions t ON t.user_id = l.user_id AND t.id = l.transaction_id
			WHERE l.account_id IS NOT NULL AND t.occurred_at < ?) AS opening,
		(SELECT min(occurred_at) FROM transactions WHERE voided_at IS NULL AND type <> 'reversal') AS started`, from).Scan(&before).Error
	if err != nil {
		return flow, fmt.Errorf("money before period: %w", err)
	}
	flow.Opening, flow.Started = before.Opening, before.Started
	var days []DayFlow
	err = tx.Raw(`
		SELECT to_char(t.occurred_at AT TIME ZONE ?, 'YYYY-MM-DD') AS "on", coalesce(sum(l.amount) FILTER (WHERE l.account_id IS NOT NULL), 0)::bigint AS change,
			coalesce(-sum(l.amount) FILTER (WHERE c.direction = 'in' AND t.voided_at IS NULL AND t.type <> 'reversal'), 0)::bigint AS income,
			coalesce(sum(l.amount) FILTER (WHERE c.direction = 'out' AND t.voided_at IS NULL AND t.type <> 'reversal'), 0)::bigint AS spent
		FROM transactions t JOIN transaction_lines l ON l.user_id = t.user_id AND l.transaction_id = t.id LEFT JOIN categories c ON c.id = l.category_id
		WHERE t.occurred_at >= ? AND t.occurred_at < ? GROUP BY 1`, location.String(), from, until).Scan(&days).Error
	if err != nil {
		return flow, fmt.Errorf("sum days: %w", err)
	}
	for _, day := range days {
		flow.Days[day.On] = day
	}
	return flow, nil
}
