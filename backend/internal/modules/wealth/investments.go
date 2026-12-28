package wealth

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

func (s *Service) Investments(ctx context.Context, userID string) (list []InvestmentResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		list, err = s.investmentViews(ctx, tx, "")
		return err
	})
	return list, err
}

func (s *Service) investmentViews(ctx context.Context, tx *gorm.DB, id string) ([]InvestmentResponse, error) {
	found, err := rows[investment](tx, "SELECT "+investmentColumns+" FROM investments WHERE ? IN ('', id::text) ORDER BY created_at, id", id)
	if err != nil {
		return nil, err
	}
	all, err := held(tx)
	if err != nil {
		return nil, err
	}
	accounts, err := s.accounts(ctx, tx)
	if err != nil {
		return nil, err
	}
	sums, err := s.ledger.InvestmentSums(ctx, tx)
	if err != nil {
		return nil, err
	}
	latest, err := latestValuations(tx)
	if err != nil {
		return nil, err
	}
	list := make([]InvestmentResponse, len(found))
	for i, one := range found {
		sum := sums[one.ID]
		view := InvestmentResponse{
			ID: one.ID, Title: one.Title, Kind: one.Kind, Target: one.Target, Note: one.Note, ArchivedAt: one.ArchivedAt,
			PaidIn: sum.In, MoneyBack: sum.Out, Value: max(0, sum.In-sum.Out),
		}
		view.Accounts, view.SetAside = holdings(all, accounts, one.ID)
		if value, known := latest[one.ID]; known {
			view.Value, view.ValuedOn = value.Value, dayText(&value.ValuedOn)
		}
		if one.Target != nil {
			left := max(0, *one.Target-sum.In)
			view.Left = &left
		}
		list[i] = view
	}
	return list, nil
}

func (s *Service) investmentView(ctx context.Context, tx *gorm.DB, id string) (view InvestmentResponse, err error) {
	if _, err := findInvestment(tx, id); err != nil {
		return view, err
	}
	list, err := s.investmentViews(ctx, tx, id)
	if err != nil {
		return view, err
	}
	view = list[0]
	values, err := rows[valuation](tx, "SELECT investment_id, valued_on, value FROM investment_valuations WHERE investment_id = ? ORDER BY valued_on DESC", id)
	if err != nil {
		return view, err
	}
	for _, one := range values {
		view.Valuations = append(view.Valuations, ValuationPoint{one.ValuedOn.Format(time.DateOnly), one.Value})
	}
	view.Moves, err = s.moves(ctx, tx, investmentPot(id))
	return view, err
}

func (s *Service) Investment(ctx context.Context, userID, id string) (view InvestmentResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		view, err = s.investmentView(ctx, tx, id)
		return err
	})
	return view, err
}

func (s *Service) CreateInvestment(ctx context.Context, userID string, req CreateInvestmentRequest) (view InvestmentResponse, created bool, err error) {
	fields := request.Fields{}
	fields.ClientID(req.ClientID)
	title, note := fields.Text("title", req.Title, 1, 100), fields.Text("note", req.Note, 0, 1000)
	checkKind(fields, req.Kind)
	target := optionalTarget(fields, req.Target)
	if err := fields.Err(); err != nil {
		return view, false, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		result := tx.Exec("INSERT INTO investments (id, user_id, title, kind, target, note) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
			req.ClientID, userID, title, req.Kind, target, note)
		if result.Error != nil {
			return fmt.Errorf("insert investment: %w", result.Error)
		}
		created = result.RowsAffected == 1
		view, err = s.investmentView(ctx, tx, req.ClientID)
		return err
	})
	return view, created, err
}

func (s *Service) UpdateInvestment(ctx context.Context, userID, id string, req UpdateInvestmentRequest) (view InvestmentResponse, err error) {
	fields, changes := request.Fields{}, map[string]any{}
	if req.Title != nil {
		changes["title"] = fields.Text("title", *req.Title, 1, 100)
	}
	if req.Kind != nil {
		checkKind(fields, *req.Kind)
		changes["kind"] = *req.Kind
	}
	if req.Target != nil {
		changes["target"] = optionalTarget(fields, *req.Target)
	}
	if req.Note != nil {
		changes["note"] = fields.Text("note", *req.Note, 0, 1000)
	}
	if err := fields.Err(); err != nil {
		return view, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		now, err := s.investmentView(ctx, tx, id)
		if err != nil {
			return err
		}
		refuse := ""
		if now.SetAside != 0 {
			refuse = "Release the " + shillings(now.SetAside) + " set aside for it first"
		}
		if err := archive(changes, req.Archived, now.ArchivedAt, s.now(), refuse); err != nil {
			return err
		}
		if err := update(tx, "investments", id, changes); err != nil {
			return err
		}
		view, err = s.investmentView(ctx, tx, id)
		return err
	})
	return view, err
}

// changeInvestment runs one change of an investment that is not archived, and shows the result.
func (s *Service) changeInvestment(ctx context.Context, userID, id string, change func(tx *gorm.DB, found investment) error) (view InvestmentResponse, err error) {
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		found, err := findInvestment(tx, id)
		if err != nil {
			return err
		}
		if found.ArchivedAt != nil {
			return response.Conflict(found.Title + " is archived. Restore it first.")
		}
		if err := change(tx, found); err != nil {
			return err
		}
		view, err = s.investmentView(ctx, tx, id)
		return err
	})
	return view, err
}

// Pay records money that went into the investment.
func (s *Service) Pay(ctx context.Context, userID, id string, req PaymentRequest) (InvestmentResponse, error) {
	kind := ledger.InvestmentPaid
	if req.Before {
		kind = ledger.InvestmentBefore
	}
	return s.payment(ctx, userID, id, req, kind)
}

// Return records money that came back from the investment.
func (s *Service) Return(ctx context.Context, userID, id string, req PaymentRequest) (InvestmentResponse, error) {
	if req.Before {
		return InvestmentResponse{}, response.Invalid(map[string]string{"before": "Money that came back needs an account"})
	}
	return s.payment(ctx, userID, id, req, ledger.InvestmentReturn)
}

func (s *Service) payment(ctx context.Context, userID, id string, req PaymentRequest, kind ledger.Kind) (InvestmentResponse, error) {
	fields := request.Fields{}
	req.check(fields)
	if err := fields.Err(); err != nil {
		return InvestmentResponse{}, err
	}
	return s.changeInvestment(ctx, userID, id, func(tx *gorm.DB, found investment) error {
		entry := req.entry(req.ClientID, req.Note, kind)
		entry.InvestmentID, entry.Payee = id, found.Title
		_, _, err := s.ledger.Post(ctx, tx, userID, entry)
		return err
	})
}

// Value stores what the investment is worth on a day. The same day again replaces it.
func (s *Service) Value(ctx context.Context, userID, id string, req ValuationRequest) (InvestmentResponse, error) {
	fields := request.Fields{}
	fields.NotNegative("value", req.Value)
	day, ok := request.Day(req.ValuedOn)
	if !ok {
		fields.Add("valued_on", "Choose a valid day")
	} else if day.After(s.now().AddDate(0, 0, 1)) {
		fields.Add("valued_on", "The day cannot be in the future")
	}
	if err := fields.Err(); err != nil {
		return InvestmentResponse{}, err
	}
	return s.changeInvestment(ctx, userID, id, func(tx *gorm.DB, _ investment) error {
		err := tx.Exec(`INSERT INTO investment_valuations (user_id, investment_id, valued_on, value) VALUES (?, ?, ?, ?)
			ON CONFLICT (user_id, investment_id, valued_on) DO UPDATE SET value = excluded.value`, userID, id, day, req.Value).Error
		if err != nil {
			return fmt.Errorf("store valuation: %w", err)
		}
		return nil
	})
}

func (s *Service) MoveInvestment(ctx context.Context, userID, id string, req MoveRequest) (InvestmentResponse, error) {
	return s.changeInvestment(ctx, userID, id, func(tx *gorm.DB, _ investment) error {
		return s.move(ctx, tx, userID, investmentPot(id), false, req)
	})
}
