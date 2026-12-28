package wealth

import (
	"context"
	"fmt"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

func (s *Service) Debts(ctx context.Context, userID string) (list []DebtResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		list, err = s.debtViews(ctx, tx, "")
		return err
	})
	return list, err
}

func (s *Service) debtViews(ctx context.Context, tx *gorm.DB, id string) ([]DebtResponse, error) {
	debts, err := rows[debt](tx, "SELECT "+debtColumns+" FROM debts WHERE ? IN ('', id::text) ORDER BY due_on NULLS LAST, created_at, id", id)
	if err != nil {
		return nil, err
	}
	sums, err := s.ledger.DebtSums(ctx, tx)
	if err != nil {
		return nil, err
	}
	list := make([]DebtResponse, len(debts))
	for i, one := range debts {
		amount, repaid := one.amounts(sums[one.ID])
		list[i] = DebtResponse{
			ID: one.ID, Person: one.Person, Direction: one.Direction, DueOn: dayText(one.DueOn), Note: one.Note, ArchivedAt: one.ArchivedAt,
			Amount: amount, Repaid: repaid, Outstanding: amount - repaid,
		}
	}
	return list, nil
}

func (s *Service) debtView(ctx context.Context, tx *gorm.DB, id string) (DebtResponse, error) {
	list, err := s.debtViews(ctx, tx, id)
	if err != nil {
		return DebtResponse{}, err
	}
	if len(list) == 0 {
		return DebtResponse{}, response.ErrNotFound
	}
	return list[0], nil
}

// CreateDebt records the person and the money that moved. Both carry the same client_id.
func (s *Service) CreateDebt(ctx context.Context, userID string, req CreateDebtRequest) (view DebtResponse, created bool, err error) {
	fields := request.Fields{}
	fields.ClientID(req.ClientID)
	person, note := fields.Text("person", req.Person, 1, 100), fields.Text("note", req.Note, 0, 500)
	due := optionalDay(fields, "due_on", req.DueOn)
	kind, known := map[string]map[bool]ledger.Kind{
		lent:     {false: ledger.Lend, true: ledger.LentBefore},
		borrowed: {false: ledger.Borrow, true: ledger.BorrowedBefore},
	}[req.Direction][req.Before]
	if !known {
		fields.Add("direction", "Choose lent or borrowed")
	}
	req.check(fields)
	if err := fields.Err(); err != nil {
		return view, false, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		result := tx.Exec("INSERT INTO debts (id, user_id, person, direction, due_on, note) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
			req.ClientID, userID, person, req.Direction, due, note)
		if result.Error != nil {
			return fmt.Errorf("insert debt: %w", result.Error)
		}
		if created = result.RowsAffected == 1; created {
			entry := req.entry(req.ClientID, note, kind)
			entry.DebtID, entry.Payee = req.ClientID, person
			_, isNew, err := s.ledger.Post(ctx, tx, userID, entry)
			if err != nil {
				return err
			}
			if !isNew {
				return response.Invalid(map[string]string{"client_id": "This client_id is already used"})
			}
		}
		view, err = s.debtView(ctx, tx, req.ClientID)
		return err
	})
	return view, created, err
}

func (s *Service) UpdateDebt(ctx context.Context, userID, id string, req UpdateDebtRequest) (view DebtResponse, err error) {
	fields, changes := request.Fields{}, map[string]any{}
	if req.Person != nil {
		changes["person"] = fields.Text("person", *req.Person, 1, 100)
	}
	if req.DueOn != nil {
		changes["due_on"] = dayOrNil(optionalDay(fields, "due_on", *req.DueOn))
	}
	if req.Note != nil {
		changes["note"] = fields.Text("note", *req.Note, 0, 500)
	}
	if err := fields.Err(); err != nil {
		return view, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		now, err := s.debtView(ctx, tx, id)
		if err != nil {
			return err
		}
		refuse := ""
		if now.Outstanding != 0 {
			refuse = "There is still " + shillings(now.Outstanding) + " to repay"
		}
		if err := archive(changes, req.Archived, now.ArchivedAt, s.now(), refuse); err != nil {
			return err
		}
		if err := update(tx, "debts", id, changes); err != nil {
			return err
		}
		view, err = s.debtView(ctx, tx, id)
		return err
	})
	return view, err
}

func (s *Service) Repay(ctx context.Context, userID, id string, req PaymentRequest) (view DebtResponse, err error) {
	if req.Before {
		return view, response.Invalid(map[string]string{"before": "A repayment needs an account"})
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		found, err := s.debtView(ctx, tx, id)
		if err != nil {
			return err
		}
		kind := ledger.RepaidToMe
		if found.Direction == borrowed {
			kind = ledger.RepaidByMe
		}
		entry := req.entry(req.ClientID, req.Note, kind)
		entry.DebtID, entry.Payee = id, found.Person
		_, isNew, err := s.ledger.Post(ctx, tx, userID, entry)
		if err != nil {
			return err
		}
		if isNew && req.Amount > found.Outstanding {
			return response.Invalid(map[string]string{"amount": "Only " + shillings(found.Outstanding) + " is left to repay"})
		}
		view, err = s.debtView(ctx, tx, id)
		return err
	})
	return view, err
}
