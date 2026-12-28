package wealth

import (
	"context"
	"time"

	"gorm.io/gorm"
)

// Reserve is one movement of set-aside money. Plus sets aside, minus uses or releases it.
type Reserve struct {
	OccurredAt time.Time
	Pot        string // the goal or investment
	Account    string
	Note       string
	Amount     int64
}

// Reserved lists what was set aside and released between two moments, oldest first, and
// what was set aside before. An empty id means every goal and investment.
func (s *Service) Reserved(ctx context.Context, tx *gorm.DB, id string, begin, end time.Time) (opening int64, list []Reserve, err error) {
	tx = tx.WithContext(ctx)
	before, err := rows[struct{ Amount int64 }](tx,
		"SELECT coalesce(sum(amount), 0)::bigint AS amount FROM allocations WHERE ? IN ('', coalesce(goal_id, investment_id)::text) AND occurred_at < ?", id, begin)
	if err != nil {
		return 0, nil, err
	}
	list, err = rows[Reserve](tx, `SELECT l.occurred_at, coalesce(g.name, i.title) AS pot, a.name AS account, l.note, l.amount
		FROM allocations l JOIN accounts a ON a.id = l.account_id LEFT JOIN goals g ON g.id = l.goal_id LEFT JOIN investments i ON i.id = l.investment_id
		WHERE ? IN ('', coalesce(l.goal_id, l.investment_id)::text) AND l.occurred_at >= ? AND l.occurred_at < ? ORDER BY l.occurred_at, l.id`, id, begin, end)
	return before[0].Amount, list, err
}

// DebtList lists every debt inside the transaction of another module.
func (s *Service) DebtList(ctx context.Context, tx *gorm.DB) ([]DebtResponse, error) {
	return s.debtViews(ctx, tx.WithContext(ctx), "")
}

// HasInvestment tells another module whether an investment belongs to the person.
func (s *Service) HasInvestment(ctx context.Context, tx *gorm.DB, id string) (bool, error) {
	found, err := rows[struct{ ID string }](tx.WithContext(ctx), "SELECT id FROM investments WHERE id = ?", id)
	return len(found) == 1, err
}
