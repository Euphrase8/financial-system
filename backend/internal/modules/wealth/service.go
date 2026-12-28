package wealth

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/planning"
	"financial-system/backend/internal/platform/calendar"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

type Service struct {
	db     *gorm.DB
	ledger *ledger.Service
	plans  *planning.Service
	now    func() time.Time
}

// NewService also connects money set aside to the ledger. Call it before the server starts.
func NewService(db *gorm.DB, money *ledger.Service, plans *planning.Service) *Service {
	s := &Service{db: db, ledger: money, plans: plans, now: time.Now}
	money.UseSetAside(s.SetAside)
	money.OnPosted(s.allocate)
	money.OnVoided(s.takeBack)
	money.OnCorrecting(s.keepDistribution)
	money.OnFinished(s.refuseUsed)
	return s
}

// UseClock replaces the time in tests.
func (s *Service) UseClock(now func() time.Time) { s.now = now }

func (s *Service) read(ctx context.Context, userID string, fn func(tx *gorm.DB) error) error {
	return database.InUserTx(ctx, s.db, userID, false, fn)
}

func (s *Service) write(ctx context.Context, userID string, fn func(tx *gorm.DB) error) error {
	return database.InUserTx(ctx, s.db, userID, true, fn)
}

func (s *Service) today(ctx context.Context, tx *gorm.DB) (time.Time, error) {
	settings, err := identity.LoadSettings(ctx, tx)
	if err != nil {
		return time.Time{}, err
	}
	location, err := settings.Location()
	if err != nil {
		return time.Time{}, fmt.Errorf("load time zone: %w", err)
	}
	return calendar.Today(s.now(), location), nil
}

// SetAside is the money reserved in each account.
func (s *Service) SetAside(ctx context.Context, tx *gorm.DB) (map[string]int64, error) {
	all, err := held(tx.WithContext(ctx))
	if err != nil {
		return nil, err
	}
	accounts := map[string]int64{}
	for _, row := range all {
		accounts[row.AccountID] += row.Amount
	}
	return accounts, nil
}

// Overview lists goals and investments inside the transaction of another module.
func (s *Service) Overview(ctx context.Context, tx *gorm.DB) (goals []GoalResponse, investments []InvestmentResponse, err error) {
	tx = tx.WithContext(ctx)
	if goals, err = s.goalViews(ctx, tx, ""); err != nil {
		return nil, nil, err
	}
	investments, err = s.investmentViews(ctx, tx, "")
	return goals, investments, err
}

// SetAsideAt is all money that was reserved at a moment.
func (s *Service) SetAsideAt(ctx context.Context, tx *gorm.DB, at time.Time) (total int64, err error) {
	err = tx.WithContext(ctx).Raw("SELECT coalesce(sum(amount), 0)::bigint FROM allocations WHERE occurred_at <= ?", at).Scan(&total).Error
	if err != nil {
		return 0, fmt.Errorf("sum set aside: %w", err)
	}
	return total, nil
}

func (s *Service) accounts(ctx context.Context, tx *gorm.DB) (map[string]ledger.AccountResponse, error) {
	list, err := s.ledger.Accounts(ctx, tx, nil)
	if err != nil {
		return nil, err
	}
	accounts := make(map[string]ledger.AccountResponse, len(list))
	for _, one := range list {
		accounts[one.ID] = one
	}
	return accounts, nil
}

// move changes what is set aside by hand. Sending the same client_id again changes nothing.
func (s *Service) move(ctx context.Context, tx *gorm.DB, userID string, target Pot, archived bool, req MoveRequest) error {
	fields := request.Fields{}
	fields.ClientID(req.ClientID)
	note := fields.Text("note", req.Note, 0, 200)
	if req.Amount == 0 || req.Amount > request.MaxAmount || req.Amount < -request.MaxAmount {
		fields.Add("amount", "Type the amount")
	}
	if !request.IsID(req.AccountID) {
		fields.Add("account_id", "Choose an account")
	}
	if err := fields.Err(); err != nil {
		return err
	}
	earlier, err := rows[allocation](tx, "SELECT "+allocationColumns+" FROM allocations WHERE client_id = ?", req.ClientID)
	if err != nil {
		return err
	}
	if len(earlier) > 0 {
		if earlier[0].key() != target.key() {
			return response.Invalid(map[string]string{"client_id": "This client_id is already used"})
		}
		return nil
	}
	accounts, err := s.accounts(ctx, tx)
	if err != nil {
		return err
	}
	account, found := accounts[req.AccountID]
	switch {
	case !found:
		return response.ErrNotFound
	case archived:
		return response.Conflict("This is archived. Restore it first.")
	case account.ArchivedAt != nil:
		return response.Invalid(map[string]string{"account_id": account.Name + " is archived"})
	case req.Amount > account.Free:
		return response.Invalid(map[string]string{"amount": fmt.Sprintf("Only %s is free in %s", shillings(max(0, account.Free)), account.Name)})
	}
	if req.Amount < 0 {
		all, err := held(tx)
		if err != nil {
			return err
		}
		if has := heldIn(all, target.key(), account.ID); -req.Amount > has {
			return response.Invalid(map[string]string{"amount": fmt.Sprintf("Only %s is set aside in %s", shillings(has), account.Name)})
		}
	}
	return insertAllocation(tx, userID, allocation{
		Pot: target, AccountID: account.ID, Amount: req.Amount, OccurredAt: s.now(), Note: note, ClientID: &req.ClientID,
	})
}

// moves is the history of what was set aside, newest first.
func (s *Service) moves(ctx context.Context, tx *gorm.DB, target Pot) ([]Move, error) {
	list, err := rows[allocation](tx, "SELECT "+allocationColumns+" FROM allocations WHERE goal_id = ? OR investment_id = ? ORDER BY occurred_at DESC, id DESC LIMIT 500",
		target.GoalID, target.InvestmentID)
	if err != nil {
		return nil, err
	}
	accounts, err := s.accounts(ctx, tx)
	if err != nil {
		return nil, err
	}
	ids := []string{}
	for _, one := range list {
		if one.TransactionID != nil {
			ids = append(ids, *one.TransactionID)
		}
	}
	views, err := s.ledger.Views(ctx, tx, ids)
	if err != nil {
		return nil, err
	}
	moves := make([]Move, len(list))
	for i, one := range list {
		moves[i] = Move{Amount: one.Amount, OccurredAt: one.OccurredAt, Note: one.Note, Account: ledger.Named{ID: one.AccountID, Name: accounts[one.AccountID].Name}}
		if one.TransactionID != nil {
			view := views[*one.TransactionID]
			moves[i].Transaction = &view
		}
	}
	return moves, nil
}

// holdings lists what each account holds for one goal or investment.
func holdings(all []heldRow, accounts map[string]ledger.AccountResponse, key string) (list []Held, total int64) {
	list = []Held{}
	for _, row := range all {
		if row.key() == key {
			list = append(list, Held{AccountID: row.AccountID, Name: accounts[row.AccountID].Name, Amount: row.Amount})
			total += row.Amount
		}
	}
	return list, total
}

// archive returns the change for archived_at, or refuses while money is still in it.
func archive(changes map[string]any, archived *bool, at *time.Time, now time.Time, refuse string) error {
	if archived == nil || *archived == (at != nil) {
		return nil
	}
	changes["archived_at"] = nil
	if *archived {
		if refuse != "" {
			return response.Conflict(refuse)
		}
		changes["archived_at"] = now
	}
	return nil
}

// Export gives the person all their wealth rows.
func (s *Service) Export(ctx context.Context, tx *gorm.DB) (any, error) {
	file := map[string][]map[string]any{}
	for name, query := range map[string]string{
		"goals":              "SELECT " + goalColumns + " FROM goals ORDER BY created_at, id",
		"investments":        "SELECT " + investmentColumns + " FROM investments ORDER BY created_at, id",
		"valuations":         "SELECT investment_id, valued_on, value FROM investment_valuations ORDER BY valued_on, investment_id",
		"debts":              "SELECT " + debtColumns + " FROM debts ORDER BY created_at, id",
		"set_aside":          "SELECT " + allocationColumns + " FROM allocations ORDER BY id",
		"distribution_rules": "SELECT applies_to, position, goal_id, investment_id, mode, value FROM distribution_rules ORDER BY applies_to, position",
	} {
		list := []map[string]any{}
		if err := tx.WithContext(ctx).Raw(query).Scan(&list).Error; err != nil {
			return nil, fmt.Errorf("export %s: %w", name, err)
		}
		file[name] = list
	}
	return file, nil
}
