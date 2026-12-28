package forecast

import (
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/response"
)

// Every query runs inside database.InUserTx, so row-level security limits it to one person.

const checkColumns = "id, title, amount, fee, buy_on, target_on, verdict, balance_on_target, first_safe_on, created_at"

type savedCheck struct {
	ID              string
	Title           string
	Amount          int64
	Fee             int64
	BuyOn           time.Time
	TargetOn        time.Time
	Verdict         Verdict
	BalanceOnTarget int64
	FirstSafeOn     *time.Time
	CreatedAt       time.Time
}

func savedChecks(tx *gorm.DB) ([]savedCheck, error) {
	var rows []savedCheck
	if err := tx.Raw("SELECT " + checkColumns + " FROM purchase_checks ORDER BY created_at DESC, id").Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("list checks: %w", err)
	}
	return rows, nil
}

func insertCheck(tx *gorm.DB, userID, id string, answer CheckResponse, p Purchase) (created bool, err error) {
	result := tx.Exec(`INSERT INTO purchase_checks (id, user_id, title, amount, fee, buy_on, target_on, verdict, balance_on_target, first_safe_on)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
		id, userID, answer.Title, p.Amount, p.Fee, p.BuyOn, p.TargetOn, answer.Verdict, answer.Target.With, answer.FirstSafeOn)
	if result.Error != nil {
		return false, fmt.Errorf("insert check: %w", result.Error)
	}
	return result.RowsAffected == 1, nil
}

func deleteCheck(tx *gorm.DB, id string) error {
	result := tx.Exec("DELETE FROM purchase_checks WHERE id = ?", id)
	if result.Error != nil {
		return fmt.Errorf("delete check: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return response.ErrNotFound
	}
	return nil
}

type monthPrediction struct {
	PredictedEnd int64
	MadeAt       time.Time
}

// snapshot is the first prediction made in a month, or nil.
func snapshot(tx *gorm.DB, month time.Time) (*monthPrediction, error) {
	var rows []monthPrediction
	if err := tx.Raw("SELECT predicted_end, made_at FROM forecast_snapshots WHERE month = ?", month).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("load prediction: %w", err)
	}
	if len(rows) == 0 {
		return nil, nil
	}
	return &rows[0], nil
}

func insertSnapshot(tx *gorm.DB, userID string, month time.Time, predicted int64, at time.Time) error {
	err := tx.Exec("INSERT INTO forecast_snapshots (user_id, month, predicted_end, made_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, month) DO NOTHING",
		userID, month, predicted, at).Error
	if err != nil {
		return fmt.Errorf("keep prediction: %w", err)
	}
	return nil
}
