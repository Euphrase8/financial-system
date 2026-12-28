package ledger

import (
	"context"
	"fmt"
	"slices"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/once"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

// Accounts lists every account in the person's own order. With a moment, balances
// are those of that moment.
func (s *Service) Accounts(ctx context.Context, tx *gorm.DB, at *time.Time) ([]AccountResponse, error) {
	if at != nil {
		return s.accountsAt(ctx, tx, at)
	}
	accounts, err := once.Load(tx.WithContext(ctx), "accounts", func() ([]AccountResponse, error) { return s.accountsAt(ctx, tx, nil) })
	return slices.Clone(accounts), err
}

func (s *Service) accountsAt(ctx context.Context, tx *gorm.DB, at *time.Time) ([]AccountResponse, error) {
	setAside, err := s.setAside(ctx, tx)
	if err != nil {
		return nil, err
	}
	var rows []struct {
		Account
		Balance      int64
		CheckID      *string
		CheckActual  int64
		CheckBalance int64
		CheckedAt    time.Time
	}
	// Without a moment, every line counts and the transactions are not needed.
	balances, args := "SELECT account_id, sum(amount) AS balance FROM transaction_lines WHERE account_id IS NOT NULL GROUP BY account_id", []any{}
	if at != nil {
		balances = `SELECT l.account_id, sum(l.amount) AS balance FROM transaction_lines l JOIN transactions t ON t.user_id = l.user_id AND t.id = l.transaction_id
			WHERE l.account_id IS NOT NULL AND t.occurred_at <= ? GROUP BY l.account_id`
		args = append(args, *at)
	}
	err = tx.WithContext(ctx).Raw(`
		SELECT a.id, a.name, a.kind, a.provider, a.number_end, a.position, a.archived_at, a.created_at, coalesce(b.balance, 0)::bigint AS balance,
		       c.id AS check_id, coalesce(c.actual, 0) AS check_actual, coalesce(k.balance, 0)::bigint AS check_balance,
		       coalesce(c.checked_at, now()) AS checked_at
		FROM accounts a
		LEFT JOIN (
			`+balances+`
		) b ON b.account_id = a.id
		LEFT JOIN LATERAL (
			SELECT id, actual, checked_at FROM account_checks WHERE account_id = a.id ORDER BY checked_at DESC, created_at DESC LIMIT 1
		) c ON true
		LEFT JOIN LATERAL (
			SELECT sum(l.amount) AS balance FROM transaction_lines l JOIN transactions t ON t.user_id = l.user_id AND t.id = l.transaction_id
			WHERE l.account_id = a.id AND t.occurred_at <= c.checked_at
		) k ON c.id IS NOT NULL
		ORDER BY a.position, a.created_at, a.id`, args...).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("list accounts: %w", err)
	}
	accounts := make([]AccountResponse, len(rows))
	for i, row := range rows {
		end := ""
		if row.NumberEnd != nil {
			end = *row.NumberEnd
		}
		aside := setAside[row.ID]
		accounts[i] = AccountResponse{
			ID: row.ID, Name: row.Name, Kind: row.Kind, Provider: row.Provider, NumberEnd: end, Position: row.Position, ArchivedAt: row.ArchivedAt,
			Balance: row.Balance, SetAside: aside, Free: row.Balance - aside,
		}
		if row.CheckID != nil {
			accounts[i].LastCheck = &CheckResponse{
				ID: *row.CheckID, Actual: row.CheckActual, Balance: row.CheckBalance,
				Difference: row.CheckActual - row.CheckBalance, CheckedAt: row.CheckedAt,
			}
		}
	}
	return accounts, nil
}

func (s *Service) ListAccounts(ctx context.Context, userID string, at *time.Time) (accounts []AccountResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		accounts, err = s.Accounts(ctx, tx, at)
		return err
	})
	return accounts, err
}

func (s *Service) accountView(ctx context.Context, tx *gorm.DB, id string) (AccountResponse, error) {
	accounts, err := s.Accounts(ctx, tx, nil)
	if err != nil {
		return AccountResponse{}, err
	}
	for _, account := range accounts {
		if account.ID == id {
			return account, nil
		}
	}
	return AccountResponse{}, response.ErrNotFound
}

// CreateAccount uses the device's client_id as the ID of the account, so sending it
// twice creates one account and one opening balance.
func (s *Service) CreateAccount(ctx context.Context, userID string, req CreateAccountRequest) (view AccountResponse, created bool, err error) {
	if err := req.validate(); err != nil {
		return view, false, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		result := tx.Exec(`INSERT INTO accounts (id, user_id, name, kind, provider, number_end, position)
			VALUES (?, ?, ?, ?, ?, nullif(?, ''), (SELECT coalesce(max(position), 0) + 1 FROM accounts)) ON CONFLICT (id) DO NOTHING`,
			req.ClientID, userID, req.Name, req.Kind, req.Provider, req.NumberEnd)
		if database.IsDuplicate(result.Error) {
			return fieldConflict("name", "You already have an account with this name")
		}
		if result.Error != nil {
			return fmt.Errorf("insert account: %w", result.Error)
		}
		if created = result.RowsAffected == 1; created && req.OpeningBalance > 0 {
			if err := s.open(ctx, tx, userID, req); err != nil {
				return err
			}
		}
		view, err = s.accountView(ctx, tx, req.ClientID)
		return err
	})
	return view, created, err
}

// open records the first balance at the start of the day, so everything else that
// happened that day comes after it.
func (s *Service) open(ctx context.Context, tx *gorm.DB, userID string, req CreateAccountRequest) error {
	location, err := userLocation(tx)
	if err != nil {
		return err
	}
	day := s.now().In(location)
	if chosen, ok := request.Day(req.OpeningOn); ok {
		day = chosen
	}
	start := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, location)
	if start.After(s.now()) {
		return response.Invalid(map[string]string{"opening_on": "The day cannot be in the future"})
	}
	_, _, err = s.Post(ctx, tx, userID, Entry{
		ClientID: req.ClientID, Kind: Opening, Amount: req.OpeningBalance, AccountID: req.ClientID, OccurredAt: start,
	})
	return err
}

func (s *Service) UpdateAccount(ctx context.Context, userID, id string, req UpdateAccountRequest) (view AccountResponse, err error) {
	fields, changes := request.Fields{}, map[string]any{}
	if req.Name != nil {
		changes["name"] = fields.Text("name", *req.Name, 1, 60)
	}
	if req.NumberEnd != nil {
		checkNumberEnd(fields, *req.NumberEnd)
		changes["number_end"] = *req.NumberEnd
		if *req.NumberEnd == "" {
			changes["number_end"] = nil
		}
	}
	if req.Position != nil {
		if *req.Position < 0 || *req.Position > 1000 {
			fields.Add("position", "Choose a position from 0 to 1000")
		}
		changes["position"] = *req.Position
	}
	if err := fields.Err(); err != nil {
		return view, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		account, err := s.accountView(ctx, tx, id)
		if err != nil {
			return err
		}
		if req.Archived != nil && *req.Archived != (account.ArchivedAt != nil) {
			if *req.Archived && (account.Balance != 0 || account.SetAside != 0) {
				return response.Conflict("Only an empty account can be archived. Move the money first.")
			}
			changes["archived_at"] = nil
			if *req.Archived {
				changes["archived_at"] = s.now()
			}
		}
		if len(changes) > 0 {
			err := tx.Table("accounts").Where("id = ?", id).Updates(changes).Error
			if database.IsDuplicate(err) {
				return fieldConflict("name", "You already have an account with this name")
			}
			if err != nil {
				return fmt.Errorf("update account: %w", err)
			}
		}
		view, err = s.accountView(ctx, tx, id)
		return err
	})
	return view, err
}

// Check stores the balance that the bank or phone really shows.
func (s *Service) Check(ctx context.Context, userID, accountID string, req CheckRequest) (check CheckResponse, created bool, err error) {
	fields := request.Fields{}
	fields.ClientID(req.ClientID)
	if req.Actual > request.MaxAmount || req.Actual < -request.MaxAmount {
		fields.Add("actual", "This amount is too large")
	}
	at := s.now()
	if req.CheckedAt != nil {
		at = *req.CheckedAt
	}
	if at.Before(firstMoment) || at.After(s.now().Add(time.Hour)) {
		fields.Add("checked_at", "Choose a moment that has passed")
	}
	if err := fields.Err(); err != nil {
		return check, false, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		if _, err := findAccount(tx, accountID); err != nil {
			return err
		}
		result := tx.Exec("INSERT INTO account_checks (id, user_id, account_id, actual, checked_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
			req.ClientID, userID, accountID, req.Actual, at)
		if result.Error != nil {
			return fmt.Errorf("insert check: %w", result.Error)
		}
		created = result.RowsAffected == 1
		check, err = findCheck(tx, "account_id = ? AND id = ?", accountID, req.ClientID)
		return err
	})
	return check, created, err
}

func findCheck(tx *gorm.DB, condition string, args ...any) (CheckResponse, error) {
	row, err := one(tx, func(row struct {
		ID, AccountID string
		Actual        int64
		CheckedAt     time.Time
	}) string {
		return row.ID
	}, "SELECT id, account_id, actual, checked_at FROM account_checks WHERE "+condition+" ORDER BY checked_at DESC, created_at DESC LIMIT 1", args...)
	if err != nil {
		return CheckResponse{}, err
	}
	balance, err := balanceAt(tx, row.AccountID, row.CheckedAt)
	if err != nil {
		return CheckResponse{}, err
	}
	return CheckResponse{ID: row.ID, Actual: row.Actual, Balance: balance, Difference: row.Actual - balance, CheckedAt: row.CheckedAt}, nil
}

// Adjust records what the latest check could not explain, at the moment of the check.
func (s *Service) Adjust(ctx context.Context, userID, accountID string, req ClientRequest) (view TransactionResponse, created bool, err error) {
	fields := request.Fields{}
	fields.ClientID(req.ClientID)
	if err := fields.Err(); err != nil {
		return view, false, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		earlier, err := findByClientID(tx, req.ClientID)
		if err != nil {
			return err
		}
		if earlier.ID != "" {
			view, err = viewOne(tx, earlier.ID)
			return err
		}
		check, err := findCheck(tx, "account_id = ?", accountID)
		if err != nil {
			return err
		}
		if check.Difference == 0 {
			return response.Conflict("This account already matches. There is nothing to record.")
		}
		entry := Entry{ClientID: req.ClientID, Kind: FoundMoney, Amount: check.Difference, AccountID: accountID, OccurredAt: check.CheckedAt, Source: "system"}
		if check.Difference < 0 {
			entry.Kind, entry.Amount = MissingMoney, -check.Difference
		}
		posted, isNew, err := s.Post(ctx, tx, userID, entry)
		if err != nil {
			return err
		}
		created = isNew
		view, err = viewOne(tx, posted.ID)
		return err
	})
	return view, created, err
}
