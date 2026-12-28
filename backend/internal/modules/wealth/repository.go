package wealth

import (
	"fmt"
	"slices"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/once"
	"financial-system/backend/internal/platform/response"
)

// Every query runs inside database.InUserTx, so row-level security limits it to one person.

const (
	goalColumns       = "id, name, target, target_on, archived_at"
	investmentColumns = "id, title, kind, target, note, archived_at"
	debtColumns       = "id, person, direction, due_on, note, archived_at"
	allocationColumns = "goal_id, investment_id, account_id, amount, occurred_at, transaction_id, note"
)

func rows[T any](tx *gorm.DB, query string, args ...any) ([]T, error) {
	list, err := once.Load(tx, fmt.Sprint(query, args), func() (list []T, err error) {
		return list, tx.Raw(query, args...).Scan(&list).Error
	})
	if err != nil {
		return nil, fmt.Errorf("load wealth: %w", err)
	}
	return slices.Clone(list), nil
}

// first refuses a record that is not there, or belongs to someone else.
func first[T any](tx *gorm.DB, query string, args ...any) (found T, err error) {
	list, err := rows[T](tx, query, args...)
	if err != nil {
		return found, err
	}
	if len(list) == 0 {
		return found, response.ErrNotFound
	}
	return list[0], nil
}

func findGoal(tx *gorm.DB, id string) (goal, error) {
	return first[goal](tx, "SELECT "+goalColumns+" FROM goals WHERE id = ?", id)
}

func findInvestment(tx *gorm.DB, id string) (investment, error) {
	return first[investment](tx, "SELECT "+investmentColumns+" FROM investments WHERE id = ?", id)
}

func findDebt(tx *gorm.DB, id string) (debt, error) {
	return first[debt](tx, "SELECT "+debtColumns+" FROM debts WHERE id = ?", id)
}

func update(tx *gorm.DB, table, id string, changes map[string]any) error {
	if len(changes) == 0 {
		return nil
	}
	if err := tx.Table(table).Where("id = ?", id).Updates(changes).Error; err != nil {
		return fmt.Errorf("update %s: %w", table, err)
	}
	return nil
}

func insertAllocation(tx *gorm.DB, userID string, a allocation) error {
	err := tx.Exec(`INSERT INTO allocations (user_id, account_id, goal_id, investment_id, amount, occurred_at, transaction_id, note, client_id)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		userID, a.AccountID, a.GoalID, a.InvestmentID, a.Amount, a.OccurredAt, a.TransactionID, a.Note, a.ClientID).Error
	if err != nil {
		return fmt.Errorf("insert allocation: %w", err)
	}
	return nil
}

// heldRow is the money that one account holds for one goal or investment.
type heldRow struct {
	Pot
	AccountID string
	Amount    int64
}

func held(tx *gorm.DB) ([]heldRow, error) {
	return rows[heldRow](tx, `SELECT goal_id, investment_id, account_id, sum(amount)::bigint AS amount FROM allocations
		GROUP BY goal_id, investment_id, account_id HAVING sum(amount) <> 0 ORDER BY sum(amount) DESC, account_id`)
}

func heldIn(all []heldRow, key, accountID string) int64 {
	for _, row := range all {
		if row.key() == key && row.AccountID == accountID {
			return row.Amount
		}
	}
	return 0
}

// latestValuations keeps only the newest of each investment.
func latestValuations(tx *gorm.DB) (map[string]valuation, error) {
	list, err := rows[valuation](tx, "SELECT DISTINCT ON (investment_id) investment_id, valued_on, value FROM investment_valuations ORDER BY investment_id, valued_on DESC")
	latest := make(map[string]valuation, len(list))
	for _, one := range list {
		latest[one.InvestmentID] = one
	}
	return latest, err
}

// openSteps leaves out steps whose goal or investment is archived.
func openSteps(tx *gorm.DB, appliesTo string) ([]namedStep, error) {
	return rows[namedStep](tx, `SELECT r.applies_to, r.mode, r.value, r.goal_id, r.investment_id, coalesce(g.name, i.title) AS name
		FROM distribution_rules r LEFT JOIN goals g ON g.id = r.goal_id LEFT JOIN investments i ON i.id = r.investment_id
		WHERE r.applies_to = ? AND coalesce(g.archived_at, i.archived_at) IS NULL ORDER BY r.position`, appliesTo)
}

type namedStep struct {
	Step
	Name string
}

func plain(steps []namedStep) []Step {
	list := make([]Step, len(steps))
	for i, one := range steps {
		list[i] = one.Step
	}
	return list
}

func dayOrNil(day *time.Time) any {
	if day == nil {
		return nil
	}
	return *day
}
