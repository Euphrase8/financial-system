package wealth

import (
	"context"
	"fmt"
	"slices"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/request"
)

func ruleViews(tx *gorm.DB) (RulesResponse, error) {
	var lists [2][]StepResponse
	for i, appliesTo := range []string{"salary", "income"} {
		steps, err := openSteps(tx, appliesTo)
		if err != nil {
			return RulesResponse{}, err
		}
		lists[i] = []StepResponse{}
		for _, one := range steps {
			lists[i] = append(lists[i], StepResponse{GoalID: one.GoalID, InvestmentID: one.InvestmentID, Name: one.Name, Mode: one.Mode, Value: one.Value})
		}
	}
	return RulesResponse{Salary: lists[0], Income: lists[1]}, nil
}

func (s *Service) Rules(ctx context.Context, userID string) (rules RulesResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		rules, err = ruleViews(tx)
		return err
	})
	return rules, err
}

// SetRules replaces all steps for one kind of income.
func (s *Service) SetRules(ctx context.Context, userID string, req RulesRequest) (rules RulesResponse, err error) {
	steps, err := req.steps()
	if err != nil {
		return rules, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		if err := tx.Exec("DELETE FROM distribution_rules WHERE applies_to = ?", req.AppliesTo).Error; err != nil {
			return fmt.Errorf("clear rule: %w", err)
		}
		for i, one := range steps {
			share := ledger.Share{}
			if one.GoalID != nil {
				share.GoalID = *one.GoalID
			} else {
				share.InvestmentID = *one.InvestmentID
			}
			if _, err := openPot(tx, share); err != nil {
				return err
			}
			err := tx.Exec("INSERT INTO distribution_rules (user_id, applies_to, position, goal_id, investment_id, mode, value) VALUES (?, ?, ?, ?, ?, ?, ?)",
				userID, one.AppliesTo, i+1, one.GoalID, one.InvestmentID, one.Mode, one.Value).Error
			if err != nil {
				return fmt.Errorf("insert step: %w", err)
			}
		}
		rules, err = ruleViews(tx)
		return err
	})
	return rules, err
}

// Preview shows what an income of this amount would set aside. Steps that get nothing are left out.
func (s *Service) Preview(ctx context.Context, userID string, req PreviewRequest) (shares []ShareResponse, err error) {
	fields := request.Fields{}
	checkAppliesTo(fields, req.AppliesTo)
	fields.Amount("amount", req.Amount)
	if err := fields.Err(); err != nil {
		return nil, err
	}
	shares = []ShareResponse{}
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		steps, err := openSteps(tx, req.AppliesTo)
		if err != nil {
			return err
		}
		for i, amount := range distribute(req.Amount, plain(steps)) {
			if amount > 0 {
				shares = append(shares, ShareResponse{GoalID: steps[i].GoalID, InvestmentID: steps[i].InvestmentID, Name: steps[i].Name, Amount: amount})
			}
		}
		return nil
	})
	return shares, err
}

// Event is money that will stop being free. The amount is below zero.
type Event struct {
	On     time.Time
	Title  string
	Amount int64
}

// Events lists what expected income will set aside, and what the person owes on its due
// date, after one day up to and including another. Money that others owe is not counted.
func (s *Service) Events(ctx context.Context, tx *gorm.DB, after, until time.Time) ([]Event, error) {
	tx = tx.WithContext(ctx)
	planned, err := s.plans.Events(ctx, tx, after, until)
	if err != nil {
		return nil, err
	}
	rules := map[string][]namedStep{}
	for _, appliesTo := range []string{"salary", "income"} {
		if rules[appliesTo], err = openSteps(tx, appliesTo); err != nil {
			return nil, err
		}
	}
	events := []Event{}
	for _, one := range planned {
		if one.Amount < 0 || !one.Confirmed {
			continue
		}
		steps := rules[one.Kind]
		for i, share := range distribute(one.Amount, plain(steps)) {
			if share > 0 {
				events = append(events, Event{On: one.On, Title: steps[i].Name, Amount: -share})
			}
		}
	}
	owed, err := s.Owed(ctx, tx, after, until)
	if err != nil {
		return nil, err
	}
	events = append(events, owed...)
	slices.SortStableFunc(events, func(a, b Event) int { return a.On.Compare(b.On) })
	return events, nil
}

// Owed lists what the person still has to repay, due after one day up to and including another.
func (s *Service) Owed(ctx context.Context, tx *gorm.DB, after, until time.Time) ([]Event, error) {
	debts, err := s.debtViews(ctx, tx.WithContext(ctx), "")
	if err != nil {
		return nil, err
	}
	events := []Event{}
	for _, one := range debts {
		if one.Direction != borrowed || one.DueOn == nil || one.Outstanding <= 0 {
			continue
		}
		if due, _ := request.Day(*one.DueOn); due.After(after) && !due.After(until) {
			events = append(events, Event{On: due, Title: one.Person, Amount: -one.Outstanding})
		}
	}
	return events, nil
}
