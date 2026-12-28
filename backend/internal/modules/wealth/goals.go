package wealth

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/request"
)

func (s *Service) Goals(ctx context.Context, userID string) (list []GoalResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		list, err = s.goalViews(ctx, tx, "")
		return err
	})
	return list, err
}

// goalViews shows every goal, or only the one with this ID.
func (s *Service) goalViews(ctx context.Context, tx *gorm.DB, id string) ([]GoalResponse, error) {
	goals, err := rows[goal](tx, "SELECT "+goalColumns+" FROM goals WHERE ? IN ('', id::text) ORDER BY created_at, id", id)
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
	finish, err := s.finishDays(ctx, tx, goals, all)
	if err != nil {
		return nil, err
	}
	list := make([]GoalResponse, len(goals))
	for i, one := range goals {
		list[i] = GoalResponse{ID: one.ID, Name: one.Name, Target: one.Target, TargetOn: dayText(one.TargetOn), ArchivedAt: one.ArchivedAt, FinishOn: dayText(finish[one.ID])}
		list[i].Accounts, list[i].Held = holdings(all, accounts, one.ID)
	}
	return list, nil
}

// finishDays follows the salary rule until each target is reached. A goal that gets
// nothing from the rule, or needs more than 30 years, has no day.
func (s *Service) finishDays(ctx context.Context, tx *gorm.DB, goals []goal, all []heldRow) (map[string]*time.Time, error) {
	missing := map[string]int64{}
	for _, one := range goals {
		if one.Target == nil || one.ArchivedAt != nil {
			continue
		}
		left := *one.Target
		for _, row := range all {
			if row.key() == one.ID {
				left -= row.Amount
			}
		}
		if left > 0 {
			missing[one.ID] = left
		}
	}
	finish := map[string]*time.Time{}
	named, err := openSteps(tx, "salary")
	if err != nil || len(missing) == 0 || len(named) == 0 {
		return finish, err
	}
	today, err := s.today(ctx, tx)
	if err != nil {
		return nil, err
	}
	events, err := s.plans.Events(ctx, tx, today.AddDate(0, 0, -1), today.AddDate(30, 0, 0))
	if err != nil {
		return nil, err
	}
	steps := plain(named)
	for _, event := range events {
		if event.Kind != "salary" {
			continue
		}
		for i, share := range distribute(event.Amount, steps) {
			key := steps[i].key()
			if missing[key] <= 0 {
				continue
			}
			if missing[key] -= share; missing[key] <= 0 {
				day := event.On
				finish[key] = &day
			}
		}
	}
	return finish, nil
}

func (s *Service) goalView(ctx context.Context, tx *gorm.DB, id string) (view GoalResponse, err error) {
	if _, err := findGoal(tx, id); err != nil {
		return view, err
	}
	list, err := s.goalViews(ctx, tx, id)
	if err != nil {
		return view, err
	}
	view = list[0]
	view.Moves, err = s.moves(ctx, tx, goalPot(id))
	return view, err
}

func (s *Service) Goal(ctx context.Context, userID, id string) (view GoalResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		view, err = s.goalView(ctx, tx, id)
		return err
	})
	return view, err
}

func (s *Service) CreateGoal(ctx context.Context, userID string, req CreateGoalRequest) (view GoalResponse, created bool, err error) {
	fields := request.Fields{}
	fields.ClientID(req.ClientID)
	name := fields.Text("name", req.Name, 1, 100)
	target, on := optionalTarget(fields, req.Target), optionalDay(fields, "target_on", req.TargetOn)
	if err := fields.Err(); err != nil {
		return view, false, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		result := tx.Exec("INSERT INTO goals (id, user_id, name, target, target_on) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING", req.ClientID, userID, name, target, on)
		if result.Error != nil {
			return fmt.Errorf("insert goal: %w", result.Error)
		}
		created = result.RowsAffected == 1
		view, err = s.goalView(ctx, tx, req.ClientID)
		return err
	})
	return view, created, err
}

func (s *Service) UpdateGoal(ctx context.Context, userID, id string, req UpdateGoalRequest) (view GoalResponse, err error) {
	fields, changes := request.Fields{}, map[string]any{}
	if req.Name != nil {
		changes["name"] = fields.Text("name", *req.Name, 1, 100)
	}
	if req.Target != nil {
		changes["target"] = optionalTarget(fields, *req.Target)
	}
	if req.TargetOn != nil {
		changes["target_on"] = dayOrNil(optionalDay(fields, "target_on", *req.TargetOn))
	}
	if err := fields.Err(); err != nil {
		return view, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		now, err := s.goalView(ctx, tx, id)
		if err != nil {
			return err
		}
		refuse := ""
		if now.Held != 0 {
			refuse = "Release the " + shillings(now.Held) + " in this goal first"
		}
		if err := archive(changes, req.Archived, now.ArchivedAt, s.now(), refuse); err != nil {
			return err
		}
		if err := update(tx, "goals", id, changes); err != nil {
			return err
		}
		view, err = s.goalView(ctx, tx, id)
		return err
	})
	return view, err
}

func (s *Service) MoveGoal(ctx context.Context, userID, id string, req MoveRequest) (view GoalResponse, err error) {
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		found, err := findGoal(tx, id)
		if err != nil {
			return err
		}
		if err := s.move(ctx, tx, userID, goalPot(id), found.ArchivedAt != nil, req); err != nil {
			return err
		}
		view, err = s.goalView(ctx, tx, id)
		return err
	})
	return view, err
}
