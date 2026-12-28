package ledger

import (
	"context"
	"fmt"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

type startingCategory struct {
	name, direction string
	daily           bool
	systemKey       string
}

var startingCategories = []startingCategory{
	{"Food", "out", true, ""}, {"Transport", "out", true, ""}, {"Airtime and data", "out", true, ""},
	{"Shopping", "out", true, ""}, {"Entertainment", "out", true, ""}, {"Other", "out", true, ""},
	{"Rent", "out", false, ""}, {"Electricity", "out", false, ""}, {"Water", "out", false, ""}, {"Internet", "out", false, ""},
	{"Health", "out", false, ""}, {"Education", "out", false, ""}, {"Family support", "out", false, ""}, {"Giving", "out", false, ""},
	{"Fees", "out", false, "fees"}, {"Unexplained", "out", false, "unexplained"},
	{"Salary", "in", false, ""}, {"Side work", "in", false, ""}, {"Business", "in", false, ""}, {"Gift", "in", false, ""},
	{"Refund", "in", false, ""}, {"Interest", "in", false, ""}, {"Other income", "in", false, ""}, {"Unexplained", "in", false, "unexplained"},
}

// AddStartingCategories runs once for each new person.
func (s *Service) AddStartingCategories(ctx context.Context, tx *gorm.DB, userID string) error {
	for _, category := range startingCategories {
		err := tx.WithContext(ctx).Exec("INSERT INTO categories (user_id, name, direction, is_daily, system_key) VALUES (?, ?, ?, ?, nullif(?, ''))",
			userID, category.name, category.direction, category.daily, category.systemKey).Error
		if err != nil {
			return fmt.Errorf("add category %s: %w", category.name, err)
		}
	}
	return nil
}

// ListCategories puts the ones used most in the last 90 days first.
func (s *Service) ListCategories(ctx context.Context, userID string) (list []CategoryResponse, err error) {
	var rows []Category
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		return tx.Raw(`SELECT c.id, c.name, c.direction, c.is_daily, c.system_key, c.archived_at FROM categories c
			LEFT JOIN (
				SELECT l.category_id, count(*) AS uses FROM transaction_lines l JOIN transactions t ON t.user_id = l.user_id AND t.id = l.transaction_id
				WHERE l.category_id IS NOT NULL AND t.occurred_at > now() - interval '90 days' AND t.voided_at IS NULL AND t.type <> 'reversal'
				GROUP BY l.category_id
			) u ON u.category_id = c.id
			ORDER BY c.system_key IS NOT NULL, coalesce(u.uses, 0) DESC, c.is_daily DESC, c.name, c.id`).Scan(&rows).Error
	})
	if err != nil {
		return nil, fmt.Errorf("list categories: %w", err)
	}
	list = make([]CategoryResponse, len(rows))
	for i, row := range rows {
		list[i] = toCategoryResponse(row)
	}
	return list, nil
}

func (s *Service) CreateCategory(ctx context.Context, userID string, req CreateCategoryRequest) (view CategoryResponse, created bool, err error) {
	fields := request.Fields{}
	fields.ClientID(req.ClientID)
	req.Name = fields.Text("name", req.Name, 1, 60)
	if req.Direction != "in" && req.Direction != "out" {
		fields.Add("direction", "Choose in or out")
	} else if req.Direction == "in" && req.IsDaily {
		fields.Add("is_daily", "Only spending counts toward the daily limit")
	}
	if err := fields.Err(); err != nil {
		return view, false, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		result := tx.Exec("INSERT INTO categories (id, user_id, name, direction, is_daily) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
			req.ClientID, userID, req.Name, req.Direction, req.IsDaily)
		if err := categoryError(result.Error); err != nil {
			return err
		}
		created = result.RowsAffected == 1
		category, err := findCategory(tx, req.ClientID)
		view = toCategoryResponse(category)
		return err
	})
	return view, created, err
}

func categoryError(err error) error {
	if database.IsDuplicate(err) {
		return fieldConflict("name", "You already have a category with this name")
	}
	if err != nil {
		return fmt.Errorf("save category: %w", err)
	}
	return nil
}

func (s *Service) UpdateCategory(ctx context.Context, userID, id string, req UpdateCategoryRequest) (view CategoryResponse, err error) {
	fields, changes := request.Fields{}, map[string]any{}
	if req.Name != nil {
		changes["name"] = fields.Text("name", *req.Name, 1, 60)
	}
	if err := fields.Err(); err != nil {
		return view, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		category, err := findCategory(tx, id)
		if err != nil {
			return err
		}
		if category.SystemKey != nil {
			return response.Conflict("The system uses this category, so it cannot be changed")
		}
		if req.IsDaily != nil {
			if *req.IsDaily && category.Direction == "in" {
				return response.Invalid(map[string]string{"is_daily": "Only spending counts toward the daily limit"})
			}
			changes["is_daily"] = *req.IsDaily
		}
		if req.Archived != nil && *req.Archived != (category.ArchivedAt != nil) {
			changes["archived_at"] = nil
			if *req.Archived {
				changes["archived_at"] = s.now()
			}
		}
		if len(changes) > 0 {
			if err := categoryError(tx.Table("categories").Where("id = ?", id).Updates(changes).Error); err != nil {
				return err
			}
		}
		category, err = findCategory(tx, id)
		view = toCategoryResponse(category)
		return err
	})
	return view, err
}
