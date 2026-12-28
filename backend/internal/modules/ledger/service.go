package ledger

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/database"
)

type (
	// PostedHook adds work that belongs to an entry, inside its database transaction.
	PostedHook func(ctx context.Context, tx *gorm.DB, userID string, posted Posted) error
	// VoidedHook takes that work back.
	VoidedHook func(ctx context.Context, tx *gorm.DB, userID, transactionID, reversalID string) error
	// CorrectingHook runs before the old entry is cancelled. What it returns links the
	// new entry to whatever the old one belonged to; nil means nothing.
	CorrectingHook func(ctx context.Context, tx *gorm.DB, userID, originalID string, corrected Entry) (CorrectedFunc, error)
	CorrectedFunc  func(newID string) error
	// FinishedHook may still refuse a cancellation or a correction once all of it is done.
	FinishedHook func(ctx context.Context, tx *gorm.DB) error
	// SetAsideFunc returns the money reserved in each account.
	SetAsideFunc func(ctx context.Context, tx *gorm.DB) (map[string]int64, error)
)

type Service struct {
	db           *gorm.DB
	now          func() time.Time
	onPosted     []PostedHook
	onVoided     []VoidedHook
	onCorrecting []CorrectingHook
	onFinished   []FinishedHook
	setAside     SetAsideFunc
}

func NewService(db *gorm.DB) *Service {
	return &Service{db: db, now: time.Now, setAside: func(context.Context, *gorm.DB) (map[string]int64, error) { return nil, nil }}
}

// The next five must be called before the server starts.

func (s *Service) OnPosted(hook PostedHook) { s.onPosted = append(s.onPosted, hook) }

func (s *Service) OnVoided(hook VoidedHook) { s.onVoided = append(s.onVoided, hook) }

func (s *Service) OnCorrecting(hook CorrectingHook) { s.onCorrecting = append(s.onCorrecting, hook) }

func (s *Service) OnFinished(hook FinishedHook) { s.onFinished = append(s.onFinished, hook) }

func (s *Service) finish(ctx context.Context, tx *gorm.DB) error {
	for _, hook := range s.onFinished {
		if err := hook(ctx, tx); err != nil {
			return err
		}
	}
	return nil
}

func (s *Service) UseSetAside(setAside SetAsideFunc) { s.setAside = setAside }

// UseClock replaces the time in tests.
func (s *Service) UseClock(now func() time.Time) { s.now = now }

func (s *Service) read(ctx context.Context, userID string, fn func(tx *gorm.DB) error) error {
	return database.InUserTx(ctx, s.db, userID, false, fn)
}

func (s *Service) write(ctx context.Context, userID string, fn func(tx *gorm.DB) error) error {
	return database.InUserTx(ctx, s.db, userID, true, fn)
}

// Export gives the person all their ledger rows.
func (s *Service) Export(ctx context.Context, tx *gorm.DB) (any, error) {
	file := map[string][]map[string]any{}
	for name, query := range map[string]string{
		"accounts":     "SELECT id, name, kind, provider, number_end, position, archived_at, created_at FROM accounts ORDER BY position, created_at",
		"categories":   "SELECT id, name, direction, is_daily, archived_at FROM categories ORDER BY direction, name",
		"transactions": "SELECT " + transactionColumns + " FROM transactions t ORDER BY t.occurred_at, t.created_at, t.id",
		"lines":        "SELECT transaction_id, account_id, category_id, investment_id, debt_id, is_equity, amount FROM transaction_lines ORDER BY id",
		"references":   "SELECT transaction_id, account_id, reference FROM transaction_references ORDER BY reference",
		"checks":       "SELECT account_id, actual, checked_at, source FROM account_checks ORDER BY checked_at",
	} {
		rows := []map[string]any{}
		if err := tx.WithContext(ctx).Raw(query).Scan(&rows).Error; err != nil {
			return nil, fmt.Errorf("export %s: %w", name, err)
		}
		file[name] = rows
	}
	return file, nil
}
